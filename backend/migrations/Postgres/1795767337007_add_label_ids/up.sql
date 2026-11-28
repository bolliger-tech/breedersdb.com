------------------------------------------------------------------------------------------------------------------------
-- Add generated label IDs to lots, cultivars, crossings, mother plants, pollen and plant rows
--
-- generate_plant_label(id) hard-coded the plant group prefix G. generate_label_id(prefix, id) takes the prefix, so
-- other entities can get generated label IDs too (see docs/adr/0003-label-ids-generated-from-id-with-entity-prefix.md).
-- Plant group label IDs stay exactly the same. The other entities get a label_id like plant_groups.label_id, each
-- with its own prefix.
------------------------------------------------------------------------------------------------------------------------

-- to_char is not immutable and thus not allowed in generated columns.
-- However, it is immutable in this case, that's why we extracted it into
-- its own immutable function. See https://stackoverflow.com/a/5974303
create function generate_label_id(prefix text, id int)
    returns text
as
$body$
select (prefix || to_char(id, 'FM00000000'));
$body$
    language sql immutable;

alter table plant_groups
    alter column label_id set expression as (generate_label_id('G', id));

drop function generate_plant_label(int);

alter table lots
    add column label_id citext generated always as (generate_label_id('L', id)) stored unique check ( label_id ~ '^L[[:digit:]]{8}$' );

comment on column lots.label_id is 'Generated.';

create index on lots (label_id);
create index on lots using gin (label_id gin_trgm_ops);

alter table cultivars
    add column label_id citext generated always as (generate_label_id('C', id)) stored unique check ( label_id ~ '^C[[:digit:]]{8}$' );

comment on column cultivars.label_id is 'Generated.';

create index on cultivars (label_id);
create index on cultivars using gin (label_id gin_trgm_ops);

alter table crossings
    add column label_id citext generated always as (generate_label_id('X', id)) stored unique check ( label_id ~ '^X[[:digit:]]{8}$' );

comment on column crossings.label_id is 'Generated.';

create index on crossings (label_id);
create index on crossings using gin (label_id gin_trgm_ops);

alter table mother_plants
    add column label_id citext generated always as (generate_label_id('M', id)) stored unique check ( label_id ~ '^M[[:digit:]]{8}$' );

comment on column mother_plants.label_id is 'Generated.';

create index on mother_plants (label_id);
create index on mother_plants using gin (label_id gin_trgm_ops);

alter table pollen
    add column label_id citext generated always as (generate_label_id('P', id)) stored unique check ( label_id ~ '^P[[:digit:]]{8}$' );

comment on column pollen.label_id is 'Generated.';

create index on pollen (label_id);
create index on pollen using gin (label_id gin_trgm_ops);

alter table plant_rows
    add column label_id citext generated always as (generate_label_id('R', id)) stored unique check ( label_id ~ '^R[[:digit:]]{8}$' );

comment on column plant_rows.label_id is 'Generated.';

create index on plant_rows (label_id);
create index on plant_rows using gin (label_id gin_trgm_ops);
