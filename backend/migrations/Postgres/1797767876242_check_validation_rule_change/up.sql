------------------------------------------------------------------------------------------------------------------------
-- Refuse a change of the validation rule that existing values don't match (#377)
--
-- The validation rule of an INTEGER, RATING or FLOAT attribute must hold for all its values, also after it changes.
-- Not attributable values have no data and are not checked.
-- See docs/adr/0006-attribute-validation-rule-enforced-for-existing-values.md
------------------------------------------------------------------------------------------------------------------------

-- Number of values of the given attribute that don't match the given validation rule. The rule can only be changed to
-- a rule for which this is 0. Exposed as the computed field attributes.values_not_matching_validation_rule_count, so
-- clients can check before they save.
create function attributes_values_not_matching_validation_rule_count(attributes_row attributes,
                                                                     validation_rule jsonb) returns integer as
$$
select count(*)::integer
from attribution_values
where attribute_id = attributes_row.id
  and not not_attributable
  and not value_matches_validation_rule(validation_rule, coalesce(integer_value, float_value::numeric));
$$ language sql stable;


create function check_validation_rule_change() returns trigger as
$$
declare
    _values_not_matching int;
begin
    if new.validation_rule is not distinct from old.validation_rule or
       new.data_type not in ('INTEGER', 'RATING', 'FLOAT') then
        return new;
    end if;

    -- The update holds the lock on this attribute row since before the before-row triggers ran. Writes of values take a
    -- share lock on it (see sanitize_and_validate_attribution_value), so they either committed before this count or
    -- wait and then check against the new rule. This relies on read committed (Hasura's default): the count takes a new
    -- snapshot after the lock wait.
    _values_not_matching := attributes_values_not_matching_validation_rule_count(new, new.validation_rule);

    if _values_not_matching > 0 then
        raise exception 'The validation rule can''t be changed, because % values of the attribute don''t match it. Change or delete these values first.', _values_not_matching;
    end if;

    return new;
end;
$$ language plpgsql;

-- fires after check_validation_rule (alphabetical order), so the new rule is well-formed here
create trigger check_validation_rule_change
    before update of validation_rule
    on attributes
    for each row
execute function check_validation_rule_change();


-- Redefined to read the attribute with a share lock, so a value can't be written against a rule that a concurrent
-- transaction is changing (check_validation_rule_change); otherwise unchanged from 1797760853922_check_float_step.
create or replace function sanitize_and_validate_attribution_value() returns trigger as
$$
declare
    _data_type       text;
    _validation_rule jsonb;
    _value_count     int;
    _value_columns   constant text := 'integer_value, float_value, text_value, boolean_value, date_value or attribute_enum_option_id';
begin
    -- sanitize text values
    if new.text_value is not null then
        new.text_value := trim(new.text_value);
    end if;
    if new.text_value = '' then
        new.text_value := null;
    end if;

    -- ENUM values reference an attribute_enum_option instead of a typed value column (the composite FK guarantees the
    -- option belongs to this attribute), so it counts as one of the mutually exclusive value columns here.
    _value_count := num_nonnulls(new.integer_value, new.float_value, new.text_value, new.boolean_value, new.date_value,
                                 new.attribute_enum_option_id);

    -- a not attributable value has no data, so there is no value to check against the attribute
    if new.not_attributable then
        if _value_count <> 0 then
            raise exception 'A not attributable value must not populate any of: %.', _value_columns;
        end if;
        return new;
    end if;

    select data_type, validation_rule
    into _data_type, _validation_rule
    from attributes
    where id = new.attribute_id
    for share;

    -- check that exactly one value is set
    if _value_count <> 1 then
        raise exception 'An attribution value must populate exactly one column of: %.', _value_columns;
    end if;

    -- check that the value type matches the attribute type
    if _data_type in ('INTEGER', 'RATING') and new.integer_value is null or
       _data_type = 'FLOAT' and new.float_value is null or
       _data_type = 'BOOLEAN' and new.boolean_value is null or
       _data_type = 'DATE' and new.date_value is null or
       _data_type in ('TEXT', 'PHOTO', 'ATTACHMENT') and new.text_value is null or
       _data_type = 'ENUM' and new.attribute_enum_option_id is null then
        raise exception 'The value type does not match the attribute type.';
    end if;

    -- validate the value
    if _data_type in ('INTEGER', 'RATING', 'FLOAT') and
       not value_matches_validation_rule(_validation_rule, coalesce(new.integer_value, new.float_value::numeric)) then
        raise exception 'The value does not match the validation rule.';
    end if;

    if _data_type = 'PHOTO' and
        -- the legacy photos have a 32 character filename, the new ones have 64
       new.text_value !~ '^(\w{32}|\w{64})\.(jpe?g|avif)$' then
        raise exception 'The photo''s filename must match /^\w{64}\.(jpe?g|avif)$/.';
    end if;

    -- cast to text: text_value is citext, whose regex match would ignore case
    if _data_type = 'ATTACHMENT' and
       new.text_value::text !~ '^[0-9a-f]{64}(\.[a-z0-9]{1,10})?$' then
        raise exception 'The attachment''s filename must match /^[0-9a-f]{64}(\.[a-z0-9]{1,10})?$/.';
    end if;

    return new;
end;
$$ language plpgsql;
