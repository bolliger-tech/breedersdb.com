------------------------------------------------------------------------------------------------------------------------
-- Add a generated label ID to cultivars
--
-- Like plant_groups.label_id, but with the prefix C
-- (see docs/adr/0003-label-ids-generated-from-id-with-entity-prefix.md).
------------------------------------------------------------------------------------------------------------------------

alter table cultivars
    add column label_id citext generated always as (generate_label_id('C', id)) stored unique check ( label_id ~ '^C[[:digit:]]{8}$' );

comment on column cultivars.label_id is 'Generated.';

create index on cultivars (label_id);
create index on cultivars using gin (label_id gin_trgm_ops);
