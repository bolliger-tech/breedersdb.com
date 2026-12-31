------------------------------------------------------------------------------------------------------------------------
-- Forbid attributions without attribution values (#524)
--
-- If a transaction removes the last value of an attribution, the attribution is deleted. If it inserts an attribution
-- without a value, it is refused. Both are checked at the end of the transaction, because values are inserted after
-- their attribution, and an edit deletes all values before it inserts the new ones.
------------------------------------------------------------------------------------------------------------------------

-- The trigger on attributions is created first: a save locks attributions before attribution_values too, so it can't
-- deadlock with this migration.
create function check_attribution_has_values() returns trigger as
$$
begin
    if exists (select from attribution_values where attribution_id = new.id) then
        return null;
    end if;

    -- Deferred triggers run in the order of their events. So if the transaction also replaced the only value of this
    -- attribution, delete_attribution_without_values has not run yet. This update adds a new event at the end of the
    -- queue, so the check runs again after it.
    if tg_op = 'INSERT' then
        update attributions set created = created where id = new.id;
        return null;
    end if;

    if exists (select from attributions where id = new.id) then
        raise exception 'An attribution needs at least one value. Insert the attribution and its attribution_values in the same request.';
    end if;

    return null;
end;
$$ language plpgsql;

create constraint trigger check_attribution_has_values
    after insert or update of created
    on attributions
    deferrable initially deferred
    for each row
execute function check_attribution_has_values();


create function delete_attribution_without_values() returns trigger as
$$
begin
    -- Two transactions that each delete one of the last two values don't see the delete of the other one. With the lock,
    -- the second one waits for the first one, and its next statement sees the result.
    perform from attributions where id = old.attribution_id for update;

    delete
    from attributions
    where id = old.attribution_id
      and not exists (select from attribution_values where attribution_id = old.attribution_id);

    return null;
end;
$$ language plpgsql;

create constraint trigger delete_attribution_without_values
    after delete or update of attribution_id
    on attribution_values
    deferrable initially deferred
    for each row
execute function delete_attribution_without_values();


-- after the triggers are created, because their locks keep other transactions from adding such attributions meanwhile
delete
from attributions
where not exists (select from attribution_values where attribution_id = attributions.id);
