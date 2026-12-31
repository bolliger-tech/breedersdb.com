------------------------------------------------------------------------------------------------------------------------
-- Refuse invalid email addresses of users (#511)
--
-- ⚠️ The pattern and the maximum length are also used in cloud-function/src/lib/validation.ts and in
-- frontend/src/utils/validationUtils.ts. This migration fails if an existing user breaks the new rule.
------------------------------------------------------------------------------------------------------------------------

alter table users
    add constraint users_email_check check (
        length(email) <= 254
            and email ~ '^[a-zA-Z0-9_+&-]+(?:\.[a-zA-Z0-9_+&-]+)*@(?:[a-zA-Z0-9-]+\.)+[a-zA-Z]{2,63}$'
        );

------------------------------------------------------------------------------------------------------------------------
-- Trim the names of personal access tokens and refuse infinite expiry dates (#513)
--
-- The clients can't parse an infinite date and would take the token as one that never expires. This migration fails if
-- an existing token has such a date.
------------------------------------------------------------------------------------------------------------------------

-- Not on every update: the use of a token updates last_verify. This must not fail for an existing token whose name is
-- blank or, once trimmed, the same as that of another token.
create trigger trim_user_tokens
    before insert or update of name
    on user_tokens
    for each row
execute function trim_strings('name');

alter table user_tokens
    add constraint user_tokens_expires_check check ( isfinite(expires) );
