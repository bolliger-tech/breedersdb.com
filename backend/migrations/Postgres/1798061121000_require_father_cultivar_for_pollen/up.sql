-- The pollen of a mother plant must be of its crossing's father cultivar, so a mother plant can only have pollen if the
-- father cultivar is known. The checks skipped null: a mother plant accepted pollen of any cultivar if its crossing had
-- no father cultivar, and the father cultivar could be removed while a mother plant of the crossing had pollen.

------------------------------------------------------------------------------------------------------------------------
-- 1. stop if there is pollen without a father cultivar
------------------------------------------------------------------------------------------------------------------------

-- Such mother plants could not be updated anymore, and the frontend would lock the empty father cultivar of their
-- crossing. Only a breeder knows the right father cultivar.

do
$$
declare
    crossing_names text;
begin
    select string_agg(name, ', ' order by name)
    into crossing_names
    from crossings
    where father_cultivar_id is null
      and exists (select 1
                  from mother_plants
                  where mother_plants.crossing_id = crossings.id
                    and mother_plants.pollen_id is not null);
    if crossing_names is not null then
        raise exception 'Crossings without a father cultivar have mother plants with pollen. Set their father cultivar or remove the pollen first: %', crossing_names;
    end if;
end;
$$;

------------------------------------------------------------------------------------------------------------------------
-- 2. require a father cultivar to set the pollen of a mother plant
------------------------------------------------------------------------------------------------------------------------

create or replace function check_crossing_pollen_cultivar() returns trigger as
$$
declare
    crossing_father_cultivar_id int;
    pollen_cultivar_id          int;
begin
    if new.pollen_id is not null then
        select father_cultivar_id into crossing_father_cultivar_id from crossings where id = new.crossing_id for share;
        -- Lock the pollen, so that its cultivar can not be changed concurrently.
        select cultivar_id into pollen_cultivar_id from pollen where id = new.pollen_id for share;
        if crossing_father_cultivar_id is null then
            raise exception 'The crossing of a mother plant with pollen must have a father cultivar.';
        elsif pollen_cultivar_id != crossing_father_cultivar_id then
            raise exception 'The cultivar of the pollen must match the father cultivar of the crossing.';
        end if;
    end if;
    return new;
end;
$$ language plpgsql;

------------------------------------------------------------------------------------------------------------------------
-- 3. keep the father cultivar while a mother plant has pollen
------------------------------------------------------------------------------------------------------------------------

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
