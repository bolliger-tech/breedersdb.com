-- Carries the not attributable flag into cached_attributions, so that Analyze and the export can read it.

alter table cached_attributions
    add column not_attributable boolean not null default false;

create index on cached_attributions (not_attributable);


-- Redefined to select not_attributable (last, matching the column order); otherwise unchanged from
-- 1779484170685_add_enum_attribute_type.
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
        inner join lateral get_combined_ids(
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
