------------------------------------------------------------------------------------------------------------------------
-- Check the step of FLOAT values (#378)
--
-- The database checks every INTEGER, RATING and FLOAT value against the validation rule of its attribute, now also the
-- step of FLOAT values. Existing FLOAT values that don't match their step are rounded once.
-- See docs/adr/0006-attribute-validation-rule-enforced-for-existing-values.md
------------------------------------------------------------------------------------------------------------------------

-- The value check for INTEGER, RATING and FLOAT values and default values. Computed in numeric, so binary float errors
-- don't count: pass FLOAT values as float_value::numeric.
create function value_matches_validation_rule(validation_rule jsonb, value numeric) returns boolean as
$$
select value >= (validation_rule ->> 'min')::numeric
   and value <= (validation_rule ->> 'max')::numeric
   and mod(value - (validation_rule ->> 'min')::numeric, (validation_rule ->> 'step')::numeric) = 0;
$$ language sql immutable;


-- One-time data fix, before the check: round the FLOAT values that don't match their step to the nearest step from min,
-- halves away from zero. The cached_attributions trigger copies the rounded values. Selected by the step alone, not by
-- value_matches_validation_rule: rounding can't fix a value outside min and max.
update attribution_values
set float_value = round((float_value::numeric - (attributes.validation_rule ->> 'min')::numeric) /
                        (attributes.validation_rule ->> 'step')::numeric) *
                  (attributes.validation_rule ->> 'step')::numeric + (attributes.validation_rule ->> 'min')::numeric
from attributes
where attributes.id = attribution_values.attribute_id
  and attributes.data_type = 'FLOAT'
  and not attribution_values.not_attributable
  and mod(attribution_values.float_value::numeric - (attributes.validation_rule ->> 'min')::numeric,
          (attributes.validation_rule ->> 'step')::numeric) <> 0;


-- Redefined to check the step of FLOAT values (value_matches_validation_rule); otherwise unchanged from
-- 1796976935618_add_not_attributable.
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
    where id = new.attribute_id;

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


-- Redefined to check the step of FLOAT default values (value_matches_validation_rule); otherwise unchanged from
-- 1793959704835_add_attachment_attribute_type.
create or replace function check_default_value() returns trigger as
$$
begin
    -- the default value can always be NULL
    if new.default_value is null then
        return new;
    end if;

    -- the default value must be NULL for data type PHOTO, ENUM and ATTACHMENT
    if new.data_type = 'PHOTO' and new.default_value is not null then
        raise exception 'The default value must be NULL for PHOTO.';
    end if;

    if new.data_type = 'ENUM' and new.default_value is not null then
        raise exception 'The default value must be NULL for ENUM; flag the default option via attribute_enum_options.is_default instead.';
    end if;

    if new.data_type = 'ATTACHMENT' and new.default_value is not null then
        raise exception 'The default value must be NULL for ATTACHMENT.';
    end if;

    -- the default value must be of the same data type as the attribute
    if new.data_type in ('INTEGER', 'RATING') and new.default_value::text !~ '^-?\d+$' then
        raise exception 'The default value must be an integer.';
    end if;

    if new.data_type = 'FLOAT' and new.default_value::text !~ '^-?\d+(\.\d+)?$' then
        raise exception 'The default value must be a number.';
    end if;

    if new.data_type in ('INTEGER', 'RATING', 'FLOAT') and
       not value_matches_validation_rule(new.validation_rule, new.default_value::text::numeric) then
        raise exception 'The default value does not match the validation rule.';
    end if;

    if new.data_type = 'DATE' and not isfinite(new.default_value::text::date) then
        raise exception 'The default value must be a date.';
    end if;

    if new.data_type = 'BOOLEAN' and jsonb_typeof(new.default_value) != 'boolean' then
        raise exception 'The default value must be a boolean.';
    end if;

    -- no special validation for TEXT

    return new;
end;
$$ language plpgsql;
