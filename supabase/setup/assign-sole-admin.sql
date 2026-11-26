-- Run ONLY in your project's Supabase SQL Editor after signing up and confirming
-- your own account. Replace the one email placeholder below. Never put this SQL,
-- a database password, or a service-role key into frontend execution.
-- This transaction also safely transfers sole-admin access to a new account.
begin;
do $$
declare
  target_email text := 'REPLACE_WITH_YOUR_CONFIRMED_EMAIL';
  target_id uuid;
  confirmed_at timestamptz;
  matching_users integer;
begin
  if target_email = 'REPLACE_WITH_YOUR_CONFIRMED_EMAIL' or btrim(target_email) = '' then
    raise exception 'Replace the email placeholder with your confirmed administrator account email.';
  end if;
  -- Validate everything before revoking any existing administrator's access.
  select count(*) into matching_users from auth.users
    where lower(email) = lower(btrim(target_email));
  if matching_users <> 1 then
    raise exception 'Expected exactly one Auth account with the supplied email. Register and confirm that account first.';
  end if;
  select id, email_confirmed_at into target_id, confirmed_at from auth.users
    where lower(email) = lower(btrim(target_email));
  if confirmed_at is null then
    raise exception 'Confirm the administrator email before granting access.';
  end if;
  lock table public.profiles in share row exclusive mode;
  if not exists (select 1 from public.profiles where id = target_id) then
    raise exception 'This account has no application profile. Apply the migrations before registering the account.';
  end if;
  update public.profiles set role = 'shop_owner'
    where role = 'admin' and id <> target_id;
  update public.profiles set role = 'admin' where id = target_id;
  if (select count(*) from public.profiles where role = 'admin') <> 1 then
    raise exception 'Administrator assignment did not produce exactly one administrator.';
  end if;
end;
$$;

-- Verify this is YOUR account before leaving the editor.
select id, email, role from public.profiles where role = 'admin';
commit;
