------------------------------------------------------------------------------------------------------------------------
-- Accept only the digits 0-9 and a number above 0 in the label IDs of plants (#517)
--
-- [[:digit:]] also matches non-ASCII digits, which can't be cast to int. This migration fails if an existing plant breaks
-- the new rule.
------------------------------------------------------------------------------------------------------------------------

alter table plants
    drop constraint plants_label_id_check,
    add constraint plants_label_id_check check ( label_id ~ '^#?(?!0{8})[0-9]{8}$' );

create or replace function plants_next_free_label_id(input_label_id citext) returns setof plants as
$$
declare
    plant_cursor no scroll cursor for select *
                                      from plants
                                      where label_id ~ '^[0-9]+$'
                                        and label_id::int >= input_label_id::int
                                      order by label_id;
    plant              plants%ROWTYPE;
    new_plant          plants%ROWTYPE;
    previous           int;
    first              boolean := true;
    input_label_id_int int;
begin
    if (input_label_id !~ '^[0-9]+$') then
        raise exception 'input_label_id must be a string of digits (was: %)', input_label_id;
    end if;

    input_label_id_int := input_label_id::int;
    previous := input_label_id_int - 1;

    open plant_cursor;
    loop
        fetch plant_cursor into plant;
        if not found or (first and plant.label_id::int > input_label_id_int) or
           (plant.label_id::int - previous > 1) then
            new_plant.label_id := to_char(previous + 1, 'FM00000000');
            return query select * from unnest(array [new_plant]);
            return; -- return query does not end the function
        end if;

        previous := plant.label_id::int;
        first := false;
    end loop;
end;
$$ language plpgsql stable;
