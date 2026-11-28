------------------------------------------------------------------------------------------------------------------------
-- Add a generated label ID to pollen
--
-- Like plant_groups.label_id, but with the prefix P
-- (see docs/adr/0003-label-ids-generated-from-id-with-entity-prefix.md).
------------------------------------------------------------------------------------------------------------------------

alter table pollen
    add column label_id citext generated always as (generate_label_id('P', id)) stored unique check ( label_id ~ '^P[[:digit:]]{8}$' );

comment on column pollen.label_id is 'Generated.';

create index on pollen (label_id);
create index on pollen using gin (label_id gin_trgm_ops);
