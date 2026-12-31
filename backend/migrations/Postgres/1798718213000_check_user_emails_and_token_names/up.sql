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
