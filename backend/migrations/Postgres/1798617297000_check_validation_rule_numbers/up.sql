------------------------------------------------------------------------------------------------------------------------
-- Refuse a validation rule whose min, max and step are not numbers (#521)
--
-- A comparison with null is null, so a rule with null values raised no error and accepted every value. FLOAT now has
-- the same limits for min and max as INTEGER. Existing rules are not checked.
------------------------------------------------------------------------------------------------------------------------

-- Redefined to require JSON numbers and to limit min and max of FLOAT; otherwise unchanged from
-- 1797772409781_check_float_step_positive.
create or replace function check_validation_rule() returns trigger as
$$
begin
    -- -> returns null for a missing key and if the rule is not an object, so this also refuses arrays and scalars
    if new.data_type in ('INTEGER', 'FLOAT', 'RATING') and
       (jsonb_typeof(new.validation_rule -> 'min') is distinct from 'number' or
        jsonb_typeof(new.validation_rule -> 'max') is distinct from 'number' or
        jsonb_typeof(new.validation_rule -> 'step') is distinct from 'number') then
        raise exception 'For INTEGER, RATING and FLOAT the validation rule must contain min, max and step keys with number values.';
    end if;
    if new.data_type in ('INTEGER', 'RATING') and
       (new.validation_rule ->> 'min' !~ '^-?\d+$' or
        new.validation_rule ->> 'max' !~ '^-?\d+$' or
        new.validation_rule ->> 'step' !~ '^-?\d+$') then
        raise exception 'For INTEGER and RATING the validation rule must contain min, max and step keys with integer values.';
    end if;
    if new.data_type in ('INTEGER', 'FLOAT') then
        if (new.validation_rule ->> 'min')::numeric not between -2147483648 and 2147483647 then
            raise exception 'The minimum value must be between -2147483648 and 2147483647.';
        end if;
        if (new.validation_rule ->> 'max')::numeric not between -2147483648 and 2147483647 then
            raise exception 'The maximum value must be between -2147483648 and 2147483647.';
        end if;
    end if;
    case new.data_type
        when 'INTEGER' then if (new.validation_rule ->> 'step')::bigint < 1 or
                               (new.validation_rule ->> 'step')::bigint > 2147483647 then
            raise exception 'The step value must be between 1 and 2147483647.';
                            end if;
        when 'RATING' then if (new.validation_rule ->> 'min')::bigint < 0 or
                              (new.validation_rule ->> 'min')::bigint > 9 then
            raise exception 'The minimum value must be between 0 and 9.';
                           end if;
                           if (new.validation_rule ->> 'max')::bigint < 0 or
                              (new.validation_rule ->> 'max')::bigint > 9 then
                               raise exception 'The maximum value must be between 0 and 9.';
                           end if;
                           if (new.validation_rule ->> 'step')::bigint != 1 then
                               raise exception 'The step value must be 1.';
                           end if;
        when 'FLOAT' then if (new.validation_rule ->> 'step')::numeric <= 0 then
            raise exception 'The step value must be greater than 0.';
                          end if;
        else if new.validation_rule is not null then
            raise exception 'The validation rule must be NULL for TEXT, BOOLEAN, DATE, PHOTO, ENUM and ATTACHMENT.';
        end if;
        end case;
    if new.data_type in ('INTEGER', 'FLOAT', 'RATING') and
       (new.validation_rule ->> 'min')::float > (new.validation_rule ->> 'max')::float then
        raise exception 'The minimum value must be less than or equal to the maximum value.';
    end if;
    return new;
end;
$$ language plpgsql;
