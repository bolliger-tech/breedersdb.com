------------------------------------------------------------------------------------------------------------------------
-- Add a generated label ID to mother plants
--
-- Like plant_groups.label_id, but with the prefix M
-- (see docs/adr/0003-label-ids-generated-from-id-with-entity-prefix.md).
------------------------------------------------------------------------------------------------------------------------

alter table mother_plants
    add column label_id citext generated always as (generate_label_id('M', id)) stored unique check ( label_id ~ '^M[[:digit:]]{8}$' );

comment on column mother_plants.label_id is 'Generated.';

create index on mother_plants (label_id);
create index on mother_plants using gin (label_id gin_trgm_ops);
