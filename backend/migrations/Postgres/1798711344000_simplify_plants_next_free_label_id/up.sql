------------------------------------------------------------------------------------------------------------------------
-- Simplify plants_next_free_label_id without a change in behavior
------------------------------------------------------------------------------------------------------------------------

create or replace function plants_next_free_label_id(input_label_id citext) returns setof plants as
$$
declare
    plant         plants;
    new_plant     plants;
    next_label_id int;
begin
    if input_label_id !~ '^[0-9]+$' then
        raise exception 'input_label_id must be a string of digits (was: %)', input_label_id;
    end if;

    next_label_id := input_label_id::int;
    for plant in
        select *
        from plants
        where label_id ~ '^[0-9]+$'
          and label_id::int >= next_label_id
        order by label_id
    loop
        exit when plant.label_id::int > next_label_id;
        next_label_id := next_label_id + 1;
    end loop;

    new_plant.label_id := to_char(next_label_id, 'FM00000000');
    return next new_plant;
end;
$$ language plpgsql stable;
