-- Forward-only hardening: run after 202611240001_initial_schema.sql.
begin;

-- Never silently choose an administrator on an existing deployment.
do $$
begin
  if (select count(*) from public.profiles where role = 'admin') > 1 then
    raise exception 'Multiple administrators exist. Assign the intended sole administrator using supabase/setup/assign-sole-admin.sql, then rerun this migration.';
  end if;
end;
$$;

-- The constant indexed value allows zero or one admin, including concurrent writes.
create unique index profiles_one_administrator_idx
  on public.profiles ((true)) where role = 'admin';

create or replace function private.guard_profile_update() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.id is distinct from old.id then
    raise exception 'Profile identity cannot be changed.' using errcode = '42501';
  end if;
  -- Even an authenticated administrator cannot delegate or transfer privileges
  -- through PostgREST. Only trusted SQL/Auth maintenance may change these fields.
  if (new.role is distinct from old.role or new.email is distinct from old.email)
     and not private.is_database_operator() then
    raise exception 'Roles are managed only through trusted database setup; update email through Supabase Auth.' using errcode = '42501';
  end if;
  new.created_at := old.created_at;
  new.updated_at := clock_timestamp();
  return new;
end;
$$;
revoke all on function private.guard_profile_update() from public;

-- The client listens only for its own profile. Existing profile RLS still applies.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'profiles'
  ) then
    alter publication supabase_realtime add table public.profiles;
  end if;
end;
$$;

comment on index public.profiles_one_administrator_idx is 'At most one authorized application administrator. Provision only through trusted SQL.';
comment on column public.profiles.role is 'Client-immutable role. Exactly one intended admin is provisioned through SQL; signup always creates shop_owner.';
commit;
