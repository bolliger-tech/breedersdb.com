------------------------------------------------------------------------------------------------------------------------
-- Refuse a FLOAT step of 0 or less (#433)
--
-- value_matches_validation_rule divides by the step, so a step of 0 caused a division by zero in the value, default
-- value and validation rule change checks.
------------------------------------------------------------------------------------------------------------------------

-- Redefined to refuse a FLOAT step of 0 or less; otherwise unchanged from 1793959704835_add_attachment_attribute_type.
create or replace function check_validation_rule() returns trigger as
$$
begin
    if new.data_type in ('INTEGER', 'FLOAT', 'RATING') and
       (new.validation_rule is null or
        not new.validation_rule ? 'min' or
        not new.validation_rule ? 'max' or
        not new.validation_rule ? 'step') then
        raise exception 'For INTEGER, RATING and FLOAT the validation rule must contain min, max and step keys with number values.';
    end if;
    if new.data_type in ('INTEGER', 'RATING') and
       (new.validation_rule ->> 'min' !~ '^-?\d+$' or
        new.validation_rule ->> 'max' !~ '^-?\d+$' or
        new.validation_rule ->> 'step' !~ '^-?\d+$') then
        raise exception 'For INTEGER and RATING the validation rule must contain min, max and step keys with integer values.';
    end if;
    case new.data_type
        when 'INTEGER' then if (new.validation_rule ->> 'min')::bigint < -2147483648 or
                               (new.validation_rule ->> 'min')::bigint > 2147483647 then
            raise exception 'The minimum value must be between -2147483648 and 2147483647.';
                            end if;
                            if (new.validation_rule ->> 'max')::bigint < -2147483648 or
                               (new.validation_rule ->> 'max')::bigint > 2147483647 then
                                raise exception 'The maximum value must be between -2147483648 and 2147483647.';
                            end if;
                            if (new.validation_rule ->> 'step')::bigint < 1 or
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
        when 'FLOAT' then if new.validation_rule ->> 'min' !~ '^-?\d+(\.\d+)?$' or
                             new.validation_rule ->> 'max' !~ '^-?\d+(\.\d+)?$' or
                             new.validation_rule ->> 'step' !~ '^-?\d+(\.\d+)?$' then
            raise exception 'For FLOAT the validation rule must contain min, max and step keys with number values.';
        end if;
                          if (new.validation_rule ->> 'step')::numeric <= 0 then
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
