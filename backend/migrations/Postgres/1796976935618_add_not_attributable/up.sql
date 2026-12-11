------------------------------------------------------------------------------------------------------------------------
-- Not attributable attribution values
--
-- A not attributable value records that an attribute could not be recorded for the attributed entity. It is a normal
-- attribution value with the not_attributable flag and no value column set. The optional reason is the text_note.
-- See docs/adr/0005-not-attributable-is-a-flagged-value-without-data.md
------------------------------------------------------------------------------------------------------------------------

alter table attribution_values
    add column not_attributable boolean not null default false;

create index on attribution_values (not_attributable);


-- Redefined to allow not attributable values; otherwise unchanged from 1793959704835_add_attachment_attribute_type.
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
    if _data_type in ('INTEGER', 'RATING') and
       (new.integer_value < (_validation_rule ->> 'min')::int or
        new.integer_value > (_validation_rule ->> 'max')::int or
        (new.integer_value - (_validation_rule ->> 'min')::int) % (_validation_rule ->> 'step')::int <> 0) then
        raise exception 'The value does not match the validation rule.';
    end if;

    if _data_type = 'FLOAT' and
       (new.float_value < (_validation_rule ->> 'min')::float or
        new.float_value > (_validation_rule ->> 'max')::float) then
        -- don't check step for floats as there is no fmod in postgres
        -- and the step may be changed after a value is inserted anyhow.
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

drop trigger sanitize_and_validate_attribution_value on attribution_values;
create trigger sanitize_and_validate_attribution_value
    before insert or update of integer_value, float_value, text_value, boolean_value, date_value,
        attribute_enum_option_id, not_attributable, attribute_id
    on attribution_values
    for each row
execute function sanitize_and_validate_attribution_value();


------------------------------------------------------------------------------------------------------------------------
-- Carries the not attributable flag into cached_attributions, so that Analyze and the export can read it.

alter table cached_attributions
    add column not_attributable boolean not null default false;

create index on cached_attributions (not_attributable);


-- Redefined to select not_attributable (last, matching the column order) and to keep lot attributions
-- (left join on get_combined_ids, as in 1763908483541_fix_cached_attributions_missing_lots; #400);
-- otherwise unchanged from 1779484170685_add_enum_attribute_type.
create or replace function refresh_cached_attributions() returns setof cached_attributions as
$$
begin
    truncate table cached_attributions;
    insert into cached_attributions
    select attribution_values.id,
        attribution_values.integer_value,
        attribution_values.float_value,
        coalesce(enum_option.label, attribution_values.text_value) as text_value,
        attribution_values.boolean_value,
        attribution_values.date_value,
        attribution_values.text_note,
        attribution_values.photo_note,
        attribution_values.exceptional_attribution,
        attributes.name as attribute_name,
        attributes.id as attribute_id,
        attributes.data_type,
        attributes.attribute_type,
        attributions.id as attribution_id,
        attributions.plant_id,
        attributions.plant_group_id,
        attributions.cultivar_id,
        attributions.lot_id,
        attributions.attribution_form_id,
        combined_ids.combined_plant_group_id,
        combined_ids.combined_cultivar_id,
        attribution_values.created,
        attribution_values.modified,
        attributions.author,
        attributions.date_attributed,
        attributions.geo_location,
        attributions.geo_location_accuracy,
        attribution_values.not_attributable
    from attribution_values
        inner join attributions on attributions.id = attribution_values.attribution_id
        inner join attributes on attribution_values.attribute_id = attributes.id
        left join attribute_enum_options enum_option
            on enum_option.id = attribution_values.attribute_enum_option_id
        left join lateral get_combined_ids(
            attributions.plant_id,
            attributions.plant_group_id,
            attributions.cultivar_id
        ) as combined_ids on true;

    return query select * from cached_attributions;
end;
$$ language plpgsql volatile;


-- Redefined to write not_attributable; otherwise unchanged from 1793956931523_add_attribute_cardinality.
create or replace function update_cached_attributions_from_attribution_values() returns trigger as $$
declare
    attribution_rec record;
    attribute_rec record;
    combined_ids record;
    _text_value citext;
begin
    if tg_op = 'DELETE' then
        delete from cached_attributions where id = old.id;
        return old;
    end if;

    -- A later row of the same statement may have replaced (deleted) this value before this
    -- after-insert trigger runs at the end of the statement (UNIQUE_REPLACE). Don't cache a value that is gone.
    if tg_op = 'INSERT' and not exists (select from attribution_values where id = new.id) then
        return new;
    end if;

    -- Get attribution data
    select
        plant_id,
        plant_group_id,
        cultivar_id,
        lot_id,
        attribution_form_id,
        author,
        date_attributed,
        geo_location,
        geo_location_accuracy
    into attribution_rec
    from attributions
    where id = new.attribution_id;

    -- Get attribute data
    select
        name,
        data_type,
        attribute_type
    into attribute_rec
    from attributes
    where id = new.attribute_id;

    -- For ENUM attributes the displayed/filterable value is the option label.
    if attribute_rec.data_type = 'ENUM' then
        select label into _text_value from attribute_enum_options where id = new.attribute_enum_option_id;
    else
        _text_value := new.text_value;
    end if;

    -- Get combined IDs
    select *
    from get_combined_ids(attribution_rec.plant_id, attribution_rec.plant_group_id, attribution_rec.cultivar_id)
    into combined_ids;

    if tg_op = 'INSERT' then
        insert into cached_attributions (
            id,
            integer_value,
            float_value,
            text_value,
            boolean_value,
            date_value,
            text_note,
            photo_note,
            exceptional_attribution,
            attribute_name,
            attribute_id,
            data_type,
            attribute_type,
            attribution_id,
            plant_id,
            plant_group_id,
            cultivar_id,
            lot_id,
            attribution_form_id,
            combined_plant_group_id,
            combined_cultivar_id,
            created,
            modified,
            author,
            date_attributed,
            geo_location,
            geo_location_accuracy,
            not_attributable
        ) values (
            new.id,
            new.integer_value,
            new.float_value,
            _text_value,
            new.boolean_value,
            new.date_value,
            new.text_note,
            new.photo_note,
            new.exceptional_attribution,
            attribute_rec.name,
            new.attribute_id,
            attribute_rec.data_type,
            attribute_rec.attribute_type,
            new.attribution_id,
            attribution_rec.plant_id,
            attribution_rec.plant_group_id,
            attribution_rec.cultivar_id,
            attribution_rec.lot_id,
            attribution_rec.attribution_form_id,
            combined_ids.combined_plant_group_id,
            combined_ids.combined_cultivar_id,
            new.created,
            new.modified,
            attribution_rec.author,
            attribution_rec.date_attributed,
            attribution_rec.geo_location,
            attribution_rec.geo_location_accuracy,
            new.not_attributable
        );
    elsif tg_op = 'UPDATE' then
        update cached_attributions set
            integer_value = new.integer_value,
            float_value = new.float_value,
            text_value = _text_value,
            boolean_value = new.boolean_value,
            date_value = new.date_value,
            text_note = new.text_note,
            photo_note = new.photo_note,
            exceptional_attribution = new.exceptional_attribution,
            attribute_name = attribute_rec.name,
            attribute_id = new.attribute_id,
            data_type = attribute_rec.data_type,
            attribute_type = attribute_rec.attribute_type,
            attribution_id = new.attribution_id,
            plant_id = attribution_rec.plant_id,
            plant_group_id = attribution_rec.plant_group_id,
            cultivar_id = attribution_rec.cultivar_id,
            lot_id = attribution_rec.lot_id,
            attribution_form_id = attribution_rec.attribution_form_id,
            combined_plant_group_id = combined_ids.combined_plant_group_id,
            combined_cultivar_id = combined_ids.combined_cultivar_id,
            created = new.created,
            modified = new.modified,
            author = attribution_rec.author,
            date_attributed = attribution_rec.date_attributed,
            geo_location = attribution_rec.geo_location,
            geo_location_accuracy = attribution_rec.geo_location_accuracy,
            not_attributable = new.not_attributable
        where id = new.id;
    end if;

    return new;
end;
$$ language plpgsql;


-- Puts back the lot attributions that the full refresh in 1779484170685_add_enum_attribute_type dropped (#400).
select refresh_cached_attributions();
