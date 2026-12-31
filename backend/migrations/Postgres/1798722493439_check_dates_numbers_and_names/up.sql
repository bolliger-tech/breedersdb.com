------------------------------------------------------------------------------------------------------------------------
-- Refuse dates, numbers and names that the forms refuse
--
-- This migration fails if an existing row breaks a new rule. Existing default values of attributes are not checked.
------------------------------------------------------------------------------------------------------------------------


------------------------------------------------------------------------------------------------------------------------
-- Accept only dates from 1900-01-01 to 2100-12-31 (#514)
--
-- The forms have a narrower range that moves with the current date. It is not enforced here, because an old record could
-- become impossible to save.
------------------------------------------------------------------------------------------------------------------------

create function is_date_in_range(value date) returns boolean as
$$
select value between '1900-01-01' and '2100-12-31';
$$ language sql immutable;

alter table lots
    add constraint lots_date_sowed_check check ( is_date_in_range(date_sowed) ),
    add constraint lots_date_planted_check check ( is_date_in_range(date_planted) );

alter table plants
    add constraint plants_date_grafted_check check ( is_date_in_range(date_grafted) ),
    add constraint plants_date_planted_check check ( is_date_in_range(date_planted) ),
    add constraint plants_date_labeled_check check ( is_date_in_range(date_labeled) ),
    add constraint plants_date_eliminated_check check ( is_date_in_range(date_eliminated) );

alter table plant_rows
    add constraint plant_rows_date_created_check check ( is_date_in_range(date_created) ),
    add constraint plant_rows_date_disabled_check check ( is_date_in_range(date_disabled) );

alter table mother_plants
    add constraint mother_plants_date_impregnated_check check ( is_date_in_range(date_impregnated) ),
    add constraint mother_plants_date_fruits_harvested_check check ( is_date_in_range(date_fruits_harvested) );

alter table pollen
    add constraint pollen_date_harvested_check check ( is_date_in_range(date_harvested) );

alter table attributions
    add constraint attributions_date_attributed_check check ( is_date_in_range(date_attributed) );

alter table attribution_values
    add constraint attribution_values_date_value_check check ( is_date_in_range(date_value) );

-- Redefined to check the range of DATE default values (is_date_in_range); otherwise unchanged from
-- 1797760853922_check_float_step.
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

    if new.data_type = 'DATE' and not is_date_in_range(new.default_value::text::date) then
        raise exception 'The default value must be a date between 1900-01-01 and 2100-12-31.';
    end if;

    if new.data_type = 'BOOLEAN' and jsonb_typeof(new.default_value) != 'boolean' then
        raise exception 'The default value must be a boolean.';
    end if;

    -- no special validation for TEXT

    return new;
end;
$$ language plpgsql;


------------------------------------------------------------------------------------------------------------------------
-- Refuse negative counts, and distances that are negative or not finite (#515)
------------------------------------------------------------------------------------------------------------------------

alter table lots
    add constraint lots_numb_seeds_sowed_check check ( numb_seeds_sowed >= 0 ),
    add constraint lots_numb_seedlings_grown_check check ( numb_seedlings_grown >= 0 ),
    add constraint lots_numb_seedlings_planted_check check ( numb_seedlings_planted >= 0 );

alter table mother_plants
    add constraint mother_plants_numb_flowers_check check ( numb_flowers >= 0 ),
    add constraint mother_plants_numb_fruits_check check ( numb_fruits >= 0 ),
    add constraint mother_plants_numb_seeds_check check ( numb_seeds >= 0 );

-- NaN sorts above Infinity, so the upper limit refuses both
alter table plants
    add constraint plants_distance_plant_row_start_check check (
        distance_plant_row_start >= 0 and distance_plant_row_start < 'Infinity'
        );


------------------------------------------------------------------------------------------------------------------------
-- Accept only the letters of all alphabets, the digits 0-9, dash and underscore in names (#516)
--
-- \w, \d and [[:digit:]] also match non-ASCII digits.
------------------------------------------------------------------------------------------------------------------------

alter table crossings
    drop constraint crossings_name_check,
    add constraint crossings_name_check check ( name ~ '^[-_[:alpha:]0-9]{1,8}$' );

-- cast to text: name_segment is citext, whose regex match would ignore case
alter table lots
    drop constraint lots_name_segment_check,
    add constraint lots_name_segment_check check ( name_segment::text ~ '^([0-9]{2}[A-Z]|000)$' );

alter table cultivars
    drop constraint cultivars_name_segment_check,
    add constraint cultivars_name_segment_check check (
        case
            when is_variety then name_segment ~ '^[-_[:alpha:]0-9]{1,25}$'
            else name_segment ~ '^[0-9]{3}$'
            end
        ),
    drop constraint cultivars_acronym_check,
    add constraint cultivars_acronym_check check ( acronym ~ '^[-_[:alpha:]0-9]{1,8}$' );

alter table plant_groups
    drop constraint plant_groups_name_segment_check,
    add constraint plant_groups_name_segment_check check ( name_segment ~ '^[-_[:alpha:]0-9]{1,25}$' );
