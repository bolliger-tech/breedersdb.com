-- The pollen of a mother plant must be of its crossing's father cultivar. The check on crossings skipped null, so the
-- father cultivar could be removed while a mother plant of the crossing had pollen.
--
-- "is distinct from" treats null as a value that differs from the cultivar of every pollen.

create or replace function check_father_cultivar_consistency() returns trigger as
$$
begin
    if new.father_cultivar_id is distinct from old.father_cultivar_id
        -- If the father cultivar gets deleted, the foreign key sets father_cultivar_id to null. Don't check then:
        -- as long as a mother plant's pollen has this cultivar, the foreign key of the pollen rejects the deletion,
        -- and the frontend relies on that error.
        and (new.father_cultivar_id is not null or exists (select 1 from cultivars where id = old.father_cultivar_id))
        and exists (select 1
                    from mother_plants
                             join pollen on mother_plants.pollen_id = pollen.id
                    where mother_plants.crossing_id = new.id
                      and pollen.cultivar_id is distinct from new.father_cultivar_id) then
        raise exception 'Failed to change father cultivar: Mother plants for this crossing exist, but their pollen has a different cultivar.';
    end if;
    return new;
end ;
$$ language plpgsql;
