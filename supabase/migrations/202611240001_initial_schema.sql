-- ShopNear: run with `supabase db push` or in a fresh Supabase SQL editor.
-- All authorization below is enforced in PostgreSQL, including direct API requests.
begin;

create extension if not exists pg_trgm with schema extensions;
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated, service_role;

create type public.app_role as enum ('user', 'shop_owner', 'admin');
create type public.shop_status as enum ('OPEN', 'CLOSED');
create type public.shop_approval as enum ('PENDING', 'APPROVED', 'REJECTED');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '' check (char_length(full_name) <= 120),
  email text not null default '',
  mobile_number text not null default '' check (mobile_number = '' or mobile_number ~ '^\+?[0-9 ()-]{7,20}$'),
  role public.app_role not null default 'user',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 2 and 60),
  created_at timestamptz not null default now(),
  constraint categories_name_key unique (name)
);
create unique index categories_name_casefold_idx on public.categories (lower(btrim(name)));

create table public.shops (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  owner_name text not null check (char_length(btrim(owner_name)) between 2 and 120),
  shop_name text not null check (char_length(btrim(shop_name)) between 2 and 140),
  category_id uuid not null references public.categories(id) on delete restrict,
  description text not null default '' check (char_length(description) <= 3000),
  mobile_number text not null check (mobile_number ~ '^\+?[0-9 ()-]{7,20}$'),
  shop_image_url text,
  shop_image_path text,
  state text not null check (char_length(btrim(state)) between 2 and 80),
  district text not null check (char_length(btrim(district)) between 2 and 80),
  taluk text not null check (char_length(btrim(taluk)) between 2 and 80),
  village text not null check (char_length(btrim(village)) between 2 and 120),
  full_address text not null check (char_length(btrim(full_address)) between 5 and 600),
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  opening_time time not null,
  closing_time time not null,
  status public.shop_status not null default 'CLOSED',
  status_updated_at timestamptz not null default now(),
  approval_status public.shop_approval not null default 'PENDING',
  rejection_reason text check (char_length(rejection_reason) <= 1000),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint shops_image_https check (shop_image_url is null or shop_image_url ~ '^https://' or shop_image_url ~ '^http://(localhost|127\.0\.0\.1)(:[0-9]+)?/'),
  constraint shops_image_path_owned check (shop_image_path is null or split_part(shop_image_path, '/', 1) = owner_id::text),
  constraint shops_no_public_rejection_note check (approval_status <> 'APPROVED' or rejection_reason is null)
);

create index shops_owner_idx on public.shops(owner_id);
create index shops_category_idx on public.shops(category_id);
create index shops_approval_idx on public.shops(approval_status, created_at desc);
create index shops_public_status_idx on public.shops(status, status_updated_at desc) where approval_status = 'APPROVED' and is_active;
create index shops_location_idx on public.shops(state, district, taluk, village) where approval_status = 'APPROVED' and is_active;
create index shops_name_search_idx on public.shops using gin(shop_name extensions.gin_trgm_ops);
create index shops_village_search_idx on public.shops using gin(village extensions.gin_trgm_ops);
create index shops_phone_search_idx on public.shops using gin(mobile_number extensions.gin_trgm_ops);

-- The role is read from the protected table, never from user-editable Auth metadata.
create function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = (select auth.uid()) and role = 'admin');
$$;
create function private.is_shop_owner() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = (select auth.uid()) and role in ('shop_owner', 'admin'));
$$;
-- SQL editor/service jobs are trusted, but anonymous API requests are not.
create function private.is_database_operator() returns boolean
language sql stable set search_path = '' as $$
  select coalesce(current_setting('role', true), 'none') in ('postgres', 'service_role', 'supabase_auth_admin')
    or (coalesce(current_setting('role', true), 'none') = 'none'
        and session_user in ('postgres', 'supabase_admin', 'supabase_auth_admin'));
$$;
revoke all on function private.is_admin(), private.is_shop_owner(), private.is_database_operator() from public;
grant execute on function private.is_admin(), private.is_shop_owner() to anon, authenticated, service_role;

create function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  supplied_mobile text := btrim(coalesce(new.raw_user_meta_data ->> 'mobile_number', ''));
begin
  -- Metadata is untrusted. Preserve a valid registration phone without allowing
  -- malformed input to abort account creation before email confirmation.
  if char_length(supplied_mobile) > 21
     or supplied_mobile !~ '^\+?[0-9 ()-]{7,20}$'
     or regexp_replace(supplied_mobile, '[^0-9]', '', 'g') !~ '^[0-9]{7,15}$' then
    supplied_mobile := '';
  end if;
  insert into public.profiles (id, full_name, email, mobile_number, role)
  values (new.id, left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 120), coalesce(new.email, ''), supplied_mobile, 'shop_owner');
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users for each row execute function private.handle_new_user();

create function private.guard_profile_update() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.id is distinct from old.id then
    raise exception 'Profile identity cannot be changed.' using errcode = '42501';
  end if;
  if not (private.is_admin() or private.is_database_operator()) then
    if new.role is distinct from old.role or new.email is distinct from old.email then
      raise exception 'Only administrators can change roles; update email through Supabase Auth.' using errcode = '42501';
    end if;
  end if;
  new.created_at := old.created_at;
  new.updated_at := clock_timestamp();
  return new;
end;
$$;
create trigger guard_profile_update before update on public.profiles for each row execute function private.guard_profile_update();

create function private.sync_auth_email() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set email = coalesce(new.email, '') where id = new.id;
  return new;
end;
$$;
create trigger on_auth_email_updated after update of email on auth.users for each row
  when (old.email is distinct from new.email) execute function private.sync_auth_email();

create function private.guard_shop_write() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  can_moderate boolean := private.is_admin() or private.is_database_operator();
  content_changed boolean;
begin
  if tg_op = 'INSERT' then
    if not can_moderate and (
      new.owner_id is distinct from auth.uid() or not private.is_shop_owner()
      or new.approval_status <> 'PENDING' or not new.is_active or new.rejection_reason is not null
    ) then
      raise exception 'A new shop must belong to you and await approval.' using errcode = '42501';
    end if;
    new.created_at := clock_timestamp();
    new.status_updated_at := new.created_at;
  else
    if new.id is distinct from old.id or new.owner_id is distinct from old.owner_id then
      raise exception 'Shop identity and ownership cannot be changed.' using errcode = '42501';
    end if;
    if not can_moderate then
      if new.approval_status is distinct from old.approval_status
         or new.is_active is distinct from old.is_active
         or new.rejection_reason is distinct from old.rejection_reason then
        raise exception 'Only administrators can approve, reject, or disable shops.' using errcode = '42501';
      end if;
      content_changed := (to_jsonb(new) - array['status','status_updated_at','updated_at','created_at'])
                         is distinct from
                         (to_jsonb(old) - array['status','status_updated_at','updated_at','created_at']);
      if content_changed then
        -- Changes to public content must pass review again, including new images.
        new.approval_status := 'PENDING';
        new.rejection_reason := null;
      end if;
    end if;
    new.created_at := old.created_at;
    new.status_updated_at := case when new.status is distinct from old.status
      then clock_timestamp() else old.status_updated_at end;
  end if;
  if new.approval_status = 'APPROVED' then new.rejection_reason := null; end if;
  new.updated_at := clock_timestamp();
  return new;
end;
$$;
create trigger guard_shop_write before insert or update on public.shops for each row execute function private.guard_shop_write();

alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.shops enable row level security;

revoke all on public.profiles, public.categories, public.shops from anon, authenticated;
grant select on public.categories, public.shops to anon;
grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.categories, public.shops to authenticated;
grant all on public.profiles, public.categories, public.shops to service_role;

create policy profiles_read_self_or_admin on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select private.is_admin()));
create policy profiles_update_self_or_admin on public.profiles for update to authenticated
  using (id = (select auth.uid()) or (select private.is_admin()))
  with check (id = (select auth.uid()) or (select private.is_admin()));

create policy categories_read_all on public.categories for select to anon, authenticated using (true);
create policy categories_insert_admin on public.categories for insert to authenticated with check ((select private.is_admin()));
create policy categories_update_admin on public.categories for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy categories_delete_admin on public.categories for delete to authenticated using ((select private.is_admin()));

create policy shops_public_read on public.shops for select to anon, authenticated
  using (approval_status = 'APPROVED' and is_active);
create policy shops_owner_admin_read on public.shops for select to authenticated
  using (owner_id = (select auth.uid()) or (select private.is_admin()));
create policy shops_owner_admin_insert on public.shops for insert to authenticated
  with check ((owner_id = (select auth.uid()) and (select private.is_shop_owner())
               and approval_status = 'PENDING' and is_active and rejection_reason is null)
              or (select private.is_admin()));
create policy shops_owner_admin_update on public.shops for update to authenticated
  using ((owner_id = (select auth.uid()) and (select private.is_shop_owner())) or (select private.is_admin()))
  with check ((owner_id = (select auth.uid()) and (select private.is_shop_owner())) or (select private.is_admin()));
create policy shops_admin_delete on public.shops for delete to authenticated using ((select private.is_admin()));

insert into public.categories(id, name) values
  ('10000000-0000-0000-0000-000000000001', 'Grocery'),
  ('10000000-0000-0000-0000-000000000002', 'Medical'),
  ('10000000-0000-0000-0000-000000000003', 'Bakery'),
  ('10000000-0000-0000-0000-000000000004', 'Restaurant'),
  ('10000000-0000-0000-0000-000000000005', 'Electronics'),
  ('10000000-0000-0000-0000-000000000006', 'Clothing'),
  ('10000000-0000-0000-0000-000000000007', 'Hardware'),
  ('10000000-0000-0000-0000-000000000008', 'Mobile Shop'),
  ('10000000-0000-0000-0000-000000000009', 'Stationery'),
  ('10000000-0000-0000-0000-000000000010', 'Other');

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('shop-images', 'shop-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = excluded.public,
  file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- An approved photograph cannot be silently replaced in place. Upload a new path,
-- then save the new path on the shop so moderation runs again.
create function private.image_is_approved(image_path text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.shops where shop_image_path = image_path and approval_status = 'APPROVED' and is_active);
$$;
revoke all on function private.image_is_approved(text) from public;
grant execute on function private.image_is_approved(text) to authenticated, service_role;

-- Public image URLs are intentionally readable, but listing and mutations are scoped.
create policy shop_images_read_own on storage.objects for select to authenticated
  using (bucket_id = 'shop-images' and ((storage.foldername(name))[1] = (select auth.uid()::text) or (select private.is_admin())));
create policy shop_images_insert_own on storage.objects for insert to authenticated
  with check (bucket_id = 'shop-images' and (select private.is_shop_owner())
    and (((storage.foldername(name))[1] = (select auth.uid()::text) and not private.image_is_approved(name)) or (select private.is_admin())));
create policy shop_images_update_own on storage.objects for update to authenticated
  using (bucket_id = 'shop-images' and ((storage.foldername(name))[1] = (select auth.uid()::text) or (select private.is_admin())))
  with check (bucket_id = 'shop-images' and (((storage.foldername(name))[1] = (select auth.uid()::text) and not private.image_is_approved(name)) or (select private.is_admin())));
create policy shop_images_delete_own on storage.objects for delete to authenticated
  using (bucket_id = 'shop-images' and ((storage.foldername(name))[1] = (select auth.uid()::text) or (select private.is_admin())));

-- Postgres Changes delivers authorized row changes. Public invalidations also cover
-- a previously visible row becoming hidden (RLS cannot deliver its new private row).
create function private.broadcast_shop_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  was_public boolean := false;
  now_public boolean := false;
  changed_id uuid;
begin
  if tg_op <> 'INSERT' then
    was_public := old.approval_status = 'APPROVED' and old.is_active;
    changed_id := old.id;
  end if;
  if tg_op <> 'DELETE' then
    now_public := new.approval_status = 'APPROVED' and new.is_active;
    changed_id := new.id;
  end if;
  if was_public or now_public then
    perform realtime.send(jsonb_build_object('shop_id', changed_id), 'shops_changed', 'shops:public', false);
  end if;
  return null;
end;
$$;
create trigger broadcast_shop_change after insert or update or delete on public.shops
  for each row execute function private.broadcast_shop_change();

do $$
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'shops') then
    alter publication supabase_realtime add table public.shops;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'categories') then
    alter publication supabase_realtime add table public.categories;
  end if;
end;
$$;

-- Trigger functions are not callable as RPCs; remove their default PUBLIC grants.
revoke all on function private.handle_new_user(), private.guard_profile_update(),
  private.sync_auth_email(), private.guard_shop_write(), private.broadcast_shop_change() from public;

comment on column public.shops.status_updated_at is 'Server-owned timestamp; changes only when status changes.';
comment on column public.profiles.role is 'Protected by trigger; ignore client-supplied Auth metadata roles.';
comment on table public.shops is 'Public rows are APPROVED and active. Owner content edits re-enter review.';
commit;
