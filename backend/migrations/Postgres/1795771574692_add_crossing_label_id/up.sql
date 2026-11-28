------------------------------------------------------------------------------------------------------------------------
-- Add a generated label ID to crossings
--
-- Like plant_groups.label_id, but with the prefix X
-- (see docs/adr/0003-label-ids-generated-from-id-with-entity-prefix.md).
------------------------------------------------------------------------------------------------------------------------

alter table crossings
    add column label_id citext generated always as (generate_label_id('X', id)) stored unique check ( label_id ~ '^X[[:digit:]]{8}$' );

comment on column crossings.label_id is 'Generated.';

create index on crossings (label_id);
create index on crossings using gin (label_id gin_trgm_ops);
