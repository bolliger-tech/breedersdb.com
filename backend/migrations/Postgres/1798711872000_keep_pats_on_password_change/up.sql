------------------------------------------------------------------------------------------------------------------------
-- Scripts and tools that use a personal access token must not lose access if its owner changes the password (#537)
------------------------------------------------------------------------------------------------------------------------

create or replace function user_tokens_delete_on_password_change() returns trigger as
$$
begin
    delete from user_tokens where user_id = new.id and type = 'cookie';
    return new;
end;
$$ language plpgsql;
