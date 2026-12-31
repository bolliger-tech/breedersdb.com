------------------------------------------------------------------------------------------------------------------------
-- Enforce the rules for varieties (#519)
--
-- This migration fails if an existing row breaks a rule.
------------------------------------------------------------------------------------------------------------------------


------------------------------------------------------------------------------------------------------------------------
-- Check the existing rows, because the triggers don't
------------------------------------------------------------------------------------------------------------------------

do
$$
declare
    names text;
begin
    select string_agg(lots.display_name, ', ' order by lots.display_name)
    into names
    from lots
             join crossings on lots.crossing_id = crossings.id
    where lots.is_variety != crossings.is_variety;
    if names is not null then
        raise exception 'The is_variety of a lot must be the one of its crossing. Lots that break this rule: %', names;
    end if;

    select string_agg(cultivars.display_name, ', ' order by cultivars.display_name)
    into names
    from cultivars
             join lots on cultivars.lot_id = lots.id
    where cultivars.is_variety != lots.is_variety;
    if names is not null then
        raise exception 'The is_variety of a cultivar must be the one of its lot. Cultivars that break this rule: %', names;
    end if;

    select string_agg(mother_plants.name, ', ' order by mother_plants.name)
    into names
    from mother_plants
             join crossings on mother_plants.crossing_id = crossings.id
    where crossings.is_variety;
    if names is not null then
        raise exception 'A mother plant cannot use a variety crossing. Mother plants that break this rule: %', names;
    end if;
end;
$$;


------------------------------------------------------------------------------------------------------------------------
-- A variety needs a name_override, and only a variety can have a breeder
------------------------------------------------------------------------------------------------------------------------

alter table cultivars
    add constraint cultivars_variety_name_override_check check ( not is_variety or name_override is not null ),
    add constraint cultivars_variety_breeder_check check ( is_variety or breeder is null );


------------------------------------------------------------------------------------------------------------------------
-- A lot can't move between a breeding crossing and a variety crossing
--
-- So the is_variety of a lot changes only with the one of its crossing, and update_is_variety passes it on.
------------------------------------------------------------------------------------------------------------------------

create or replace function lots_set_is_variety() returns trigger as
$$
begin
    new.is_variety := (select c.is_variety from crossings c where c.id = new.crossing_id);
    if tg_op = 'UPDATE' and new.crossing_id != old.crossing_id and new.is_variety != old.is_variety then
        raise exception 'A lot cannot be moved between a breeding crossing and a variety crossing.';
    end if;
    return new;
end;
$$ language plpgsql;


------------------------------------------------------------------------------------------------------------------------
-- A mother plant can't use a variety crossing
------------------------------------------------------------------------------------------------------------------------

create function check_mother_plant_crossing() returns trigger as
$$
begin
    if (select is_variety from crossings where id = new.crossing_id) then
        raise exception 'A mother plant cannot use a variety crossing.';
    end if;
    return new;
end;
$$ language plpgsql;

create trigger check_mother_plant_crossing
    before insert or update of crossing_id
    on mother_plants
    for each row
execute function check_mother_plant_crossing();
