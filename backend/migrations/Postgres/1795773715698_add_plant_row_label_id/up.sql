------------------------------------------------------------------------------------------------------------------------
-- Add a generated label ID to plant rows
--
-- Like plant_groups.label_id, but with the prefix R
-- (see docs/adr/0003-label-ids-generated-from-id-with-entity-prefix.md).
------------------------------------------------------------------------------------------------------------------------

alter table plant_rows
    add column label_id citext generated always as (generate_label_id('R', id)) stored unique check ( label_id ~ '^R[[:digit:]]{8}$' );

comment on column plant_rows.label_id is 'Generated.';

create index on plant_rows (label_id);
create index on plant_rows using gin (label_id gin_trgm_ops);
