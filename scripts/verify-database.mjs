// Runs the real migration and SQL authorization assertions in PostgreSQL/WASM.
// Minimal Supabase service tables/functions stand in for hosted Auth/Storage/Realtime.
// This does not test those HTTP services, email delivery, or websocket transport.
import { readFile, readdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';

const db = new PGlite({ extensions: { pg_trgm } });
try {
  await db.exec(`
    create role anon; create role authenticated; create role service_role bypassrls; create role supabase_auth_admin;
    create schema extensions; create schema auth; create schema storage; create schema realtime;
    grant usage on schema public, extensions, auth, storage, realtime to anon, authenticated, service_role;
    create table auth.users(id uuid primary key, email text, raw_user_meta_data jsonb default '{}', email_confirmed_at timestamptz);
    create function auth.uid() returns uuid language sql stable as $$
      select (nullif(current_setting('request.jwt.claims',true),'')::jsonb ->> 'sub')::uuid
    $$;
    create table storage.buckets(id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects(id uuid primary key default gen_random_uuid(), bucket_id text, name text, owner_id text);
    alter table storage.objects enable row level security;
    grant select, insert, update, delete on storage.objects to authenticated;
    create function storage.foldername(path text) returns text[] language sql immutable as $$
      select string_to_array(regexp_replace(path, '/[^/]*$', ''), '/')
    $$;
    create table realtime.test_messages(payload jsonb, event text, topic text, private boolean);
    create function realtime.send(payload jsonb, event text, topic text, private boolean) returns void language sql as $$
      insert into realtime.test_messages values(payload,event,topic,private)
    $$;
  `);
  const migrationsDirectory = new URL('../supabase/migrations/', import.meta.url);
  for (const filename of (await readdir(migrationsDirectory)).filter(name => name.endsWith('.sql')).sort()) {
    await db.exec(await readFile(new URL(filename, migrationsDirectory), 'utf8'));
    console.log(`PASS: Migration ${filename} executed in PostgreSQL.`);
  }
  // A tiny assertion adapter runs the same SQL cases without requiring the pgTAP extension.
  await db.exec(`
    create function extensions.plan(expected integer) returns text language sql as $$ select '1..' || expected $$;
    create function extensions.is(actual anyelement, expected anyelement, description text) returns text language plpgsql as $$
    begin
      if actual is distinct from expected then raise exception 'FAIL: % (actual %, expected %)', description, actual, expected; end if;
      return 'PASS: ' || description;
    end $$;
    create function extensions.ok(actual boolean, description text) returns text language plpgsql as $$
    begin
      if actual is distinct from true then raise exception 'FAIL: %', description; end if;
      return 'PASS: ' || description;
    end $$;
    create function extensions.throws_ok(statement text, expected_code text, expected_message text, description text) returns text language plpgsql as $$
    declare rejected boolean := false;
    begin
      begin execute statement;
      exception when others then
        rejected := true;
        if expected_code is not null and sqlstate <> expected_code then raise exception 'FAIL: % (unexpected SQLSTATE %, %)', description, sqlstate, sqlerrm; end if;
      end;
      if not rejected then raise exception 'FAIL: % (operation unexpectedly succeeded)', description; end if;
      return 'PASS: ' || description;
    end $$;
    create function extensions.lives_ok(statement text, description text) returns text language plpgsql as $$
    begin
      execute statement;
      return 'PASS: ' || description;
    exception when others then raise exception 'FAIL: % (%, %)', description, sqlstate, sqlerrm;
    end $$;
    create function extensions.finish() returns text language sql as $$ select 'SQL assertions completed.' $$;
  `);
  const sql = (await readFile(new URL('../supabase/tests/authorization.test.sql', import.meta.url), 'utf8')).replace('create extension if not exists pgtap with schema extensions;', '');
  const results = await db.exec(sql);
  const assertions = results.flatMap(result => result.rows.flatMap(row => Object.values(row))).filter(value => typeof value === 'string' && value.startsWith('PASS:'));
  const planned = Number(sql.match(/select plan\((\d+)\)/)?.[1]);
  if (assertions.length !== planned) throw new Error(`Expected ${planned} assertions; received ${assertions.length}.`);
  for (const assertion of assertions) console.log(assertion);
  console.log(`PASS: ${assertions.length} PostgreSQL authorization assertions. Hosted services still need integration testing.`);
  await db.exec(`
    insert into auth.users(id,email,email_confirmed_at) values
      ('40000000-0000-0000-0000-000000000001','chosen@example.test',now()),
      ('40000000-0000-0000-0000-000000000002','previous@example.test',now()),
      ('40000000-0000-0000-0000-000000000003','unconfirmed@example.test',null);
    update public.profiles set role='admin' where email='previous@example.test';
  `);
  const setup = await readFile(new URL('../supabase/setup/assign-sole-admin.sql', import.meta.url), 'utf8');
  const assign = email => db.exec(setup.replace("target_email text := 'REPLACE_WITH_YOUR_CONFIRMED_EMAIL'", `target_email text := '${email}'`));
  const currentAdmin = async () => (await db.query("select email from public.profiles where role='admin'")).rows.map(row => row.email);
  for (const [label, action] of [
    ['unchanged placeholder', () => db.exec(setup)],
    ['missing account', () => assign('missing@example.test')],
    ['unconfirmed account', () => assign('unconfirmed@example.test')],
  ]) {
    await assert.rejects(action);
    await db.exec('rollback;');
    assert.deepEqual(await currentAdmin(), ['previous@example.test']);
    console.log(`PASS: Admin setup rejects ${label} without revoking the existing admin.`);
  }
  await assign('chosen@example.test');
  assert.deepEqual(await currentAdmin(), ['chosen@example.test']);
  assert.equal((await db.query("select role from public.profiles where email='previous@example.test'")).rows[0].role, 'shop_owner');
  console.log('PASS: Admin setup assigns the confirmed account and revokes the previous admin atomically.');
  await assign('chosen@example.test');
  assert.deepEqual(await currentAdmin(), ['chosen@example.test']);
  console.log('PASS: Repeating the same admin setup preserves one administrator.');
} finally {
  await db.close();
}
