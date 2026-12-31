------------------------------------------------------------------------------------------------------------------------
-- An ENUM attribute has at least one option, any other attribute has none (#522)
--
-- Deferred to the end of the transaction, because options are inserted after their attribute, and a change of the
-- data_type comes with a change of the options. Existing rows are not checked: leftover options have no effect, and
-- only a user can choose the missing ones.
------------------------------------------------------------------------------------------------------------------------

create function check_attribute_has_matching_enum_options() returns trigger as
$$
declare
    _attribute_id int;
    _data_type    text;
    _has_options  boolean;
begin
    if tg_table_name = 'attributes' then
        _attribute_id := new.id;
    else
        _attribute_id := old.attribute_id;
    end if;

    -- new may be outdated at the end of the transaction, so read the current state
    select data_type,
           exists (select from attribute_enum_options where attribute_id = attributes.id)
    into _data_type, _has_options
    from attributes
    where id = _attribute_id;

    -- both are null if the attribute was deleted in the same transaction, so nothing is raised
    if _data_type = 'ENUM' and not _has_options then
        raise exception 'An attribute with data_type ENUM must have at least one enum option.';
    end if;
    if _data_type <> 'ENUM' and _has_options then
        raise exception 'Only an attribute with data_type ENUM can have enum options.';
    end if;
    return null;
end;
$$ language plpgsql;

create constraint trigger check_attribute_has_matching_enum_options
    after insert or update of data_type
    on attributes
    deferrable initially deferred
    for each row
execute function check_attribute_has_matching_enum_options();

-- only checks the attribute that loses the option: check_enum_option_attribute refuses to insert an option into, or to
-- move it to, an attribute that is not ENUM
create constraint trigger check_attribute_has_matching_enum_options
    after delete or update of attribute_id
    on attribute_enum_options
    deferrable initially deferred
    for each row
execute function check_attribute_has_matching_enum_options();
