create function generate_plant_label(id int)
    returns text
as
$body$
select ('G' || to_char($1, 'FM00000000'));
$body$
    language sql immutable;

alter table plant_groups
    alter column label_id set expression as (generate_plant_label(id));

drop function generate_label_id(text, int);
