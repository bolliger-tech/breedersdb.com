------------------------------------------------------------------------------------------------------------------------
-- Refuse invalid default values of TEXT and DATE attributes and too long legend entries, save blank ones as null (#523)
--
-- Existing rows are not checked.
------------------------------------------------------------------------------------------------------------------------

-- the characters are the ones that trim_strings() removes
create function is_blank(value text) returns boolean as
$$
select trim(both e' \t\n\r' from value) = '';
$$ language sql immutable;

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

    if new.data_type = 'DATE' and new.default_value::text !~ '^"[0-9]{4}-[0-9]{2}-[0-9]{2}"$' then
        raise exception 'The default value must be a date in the format YYYY-MM-DD.';
    end if;

    if new.data_type = 'DATE' and not is_date_in_range(new.default_value::text::date) then
        raise exception 'The default value must be a date between 1900-01-01 and 2100-12-31.';
    end if;

    if new.data_type = 'BOOLEAN' and jsonb_typeof(new.default_value) != 'boolean' then
        raise exception 'The default value must be a boolean.';
    end if;

    if new.data_type = 'TEXT' then
        if jsonb_typeof(new.default_value) != 'string' then
            raise exception 'The default value must be a string.';
        end if;
        if is_blank(new.default_value #>> '{}') then
            new.default_value := null;
        -- the limit of attribution_values.text_value
        elsif char_length(new.default_value #>> '{}') > 2047 then
            raise exception 'The default value must not be longer than 2047 characters.';
        end if;
    end if;

    return new;
end;
$$ language plpgsql;

create or replace function check_legend() returns trigger as
$$
declare
    rating_steps int;
begin
    -- the legend can always be NULL
    if new.legend is null then
        return new;
    end if;

    -- the legend must be NULL for data types other than RATING
    if new.data_type != 'RATING' and new.legend is not null then
        raise exception 'The legend must be NULL for data types other than RATING.';
    end if;

    -- the legend must be an array with the same number of items as the rating scale
    if new.data_type = 'RATING' and new.legend is not null then
        if not jsonb_typeof(new.legend) = 'array' then
            raise exception 'The legend must be an array.';
        end if;
        select (new.validation_rule ->> 'max')::int - (new.validation_rule ->> 'min')::int + 1 into rating_steps;
        if jsonb_array_length(new.legend) != rating_steps then
            raise exception 'The legend must have % items.', rating_steps;
        end if;
        for i in 0..(jsonb_array_length(new.legend) - 1)
            loop
                if not jsonb_typeof(new.legend -> i) = 'string' then
                    raise exception 'The legend must contain only strings.';
                end if;
                if char_length(new.legend ->> i) > 80 then
                    raise exception 'The entries of the legend must not be longer than 80 characters.';
                end if;
            end loop;
        if not exists (select from jsonb_array_elements_text(new.legend) as entry where not is_blank(entry)) then
            new.legend := null;
        end if;
    end if;
    return new;
end;
$$ language plpgsql;
