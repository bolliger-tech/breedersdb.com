------------------------------------------------------------------------------------------------------------------------
-- Generalise the label ID generator
--
-- generate_plant_label(id) hard-coded the plant group prefix G. generate_label_id(prefix, id) takes the prefix, so
-- other entities can get generated label IDs too (see docs/adr/0003-label-ids-generated-from-id-with-entity-prefix.md).
-- Plant group label IDs stay exactly the same.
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
