create or replace function user_tokens_delete_on_password_change() returns trigger as
$$
begin
    delete from user_tokens where user_id = new.id;
    return new;
end;
$$ language plpgsql;
