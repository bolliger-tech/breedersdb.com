------------------------------------------------------------------------------------------------------------------------
-- Accept only real photo file names, and refuse photo notes on values of PHOTO attributes (#525)
--
-- Existing values are not changed. If a photo note breaks the new pattern, this migration fails.
------------------------------------------------------------------------------------------------------------------------

alter table attribution_values
    drop constraint attribution_values_photo_note_check,
    add constraint attribution_values_photo_note_check check (photo_note ~ '^[0-9a-f]{64}\.(jpe?g|avif)$');


create or replace function sanitize_and_validate_attribution_value() returns trigger as
$$
declare
    _data_type       text;
    _validation_rule jsonb;
    _value_count     int;
    _value_columns   constant text := 'integer_value, float_value, text_value, boolean_value, date_value or attribute_enum_option_id';
    -- the legacy photos have a 32 character filename, the new ones have 64
    _photo_pattern   constant text := '^([0-9a-f]{32}|[0-9a-f]{64})\.(jpe?g|avif)$';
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

    -- The share lock keeps a concurrent transaction from changing the validation rule (check_validation_rule_change).
    select data_type, validation_rule
    into _data_type, _validation_rule
    from attributes
    where id = new.attribute_id
    for share;

    if _data_type = 'PHOTO' and new.photo_note is not null then
        raise exception 'A value of a PHOTO attribute must not have a photo note.';
    end if;

    -- a not attributable value has no data, so there is no value to check against the attribute
    if new.not_attributable then
        if _value_count <> 0 then
            raise exception 'A not attributable value must not populate any of: %.', _value_columns;
        end if;
        return new;
    end if;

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

    -- The casts to text are needed because text_value is citext, whose regex match would ignore case.
    if _data_type = 'PHOTO' and new.text_value::text !~ _photo_pattern then
        raise exception 'The photo''s filename must match /%/.', _photo_pattern;
    end if;

    if _data_type = 'ATTACHMENT' and
       new.text_value::text !~ '^[0-9a-f]{64}(\.[a-z0-9]{1,10})?$' then
        raise exception 'The attachment''s filename must match /^[0-9a-f]{64}(\.[a-z0-9]{1,10})?$/.';
    end if;

    return new;
end;
$$ language plpgsql;

drop trigger sanitize_and_validate_attribution_value on attribution_values;
create trigger sanitize_and_validate_attribution_value
    before insert or update of integer_value, float_value, text_value, boolean_value, date_value,
        attribute_enum_option_id, not_attributable, attribute_id, photo_note
    on attribution_values
    for each row
execute function sanitize_and_validate_attribution_value();
