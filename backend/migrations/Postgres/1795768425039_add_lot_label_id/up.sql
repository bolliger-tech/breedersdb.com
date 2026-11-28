------------------------------------------------------------------------------------------------------------------------
-- Add a generated label ID to lots
--
-- Like plant_groups.label_id, but with the prefix L
-- (see docs/adr/0003-label-ids-generated-from-id-with-entity-prefix.md).
------------------------------------------------------------------------------------------------------------------------

alter table lots
    add column label_id citext generated always as (generate_label_id('L', id)) stored unique check ( label_id ~ '^L[[:digit:]]{8}$' );

comment on column lots.label_id is 'Generated.';

create index on lots (label_id);
create index on lots using gin (label_id gin_trgm_ops);
