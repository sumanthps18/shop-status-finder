-- Run against an isolated local project with `supabase test db`.
-- All fixtures and assertions are rolled back.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(45);

insert into auth.users(id, email, raw_user_meta_data) values
 ('20000000-0000-0000-0000-000000000001', 'owner-a@example.test', '{"full_name":"Owner A","role":"admin","mobile_number":" +91 98765 43210 "}'),
 ('20000000-0000-0000-0000-000000000002', 'owner-b@example.test', '{"full_name":"Owner B","mobile_number":"<script>invalid</script>"}'),
 ('20000000-0000-0000-0000-000000000003', 'admin@example.test', '{"full_name":"Admin"}'),
 ('20000000-0000-0000-0000-000000000004', 'viewer@example.test', '{"full_name":"Viewer","mobile_number":"123456789012345678901234567890"}');
update public.profiles set role = 'admin' where id = '20000000-0000-0000-0000-000000000003';
update public.profiles set role = 'user' where id = '20000000-0000-0000-0000-000000000004';
select is((select role::text from public.profiles where id = '20000000-0000-0000-0000-000000000001'), 'shop_owner', 'Signup ignores admin role in user metadata');
select is((select mobile_number from public.profiles where id = '20000000-0000-0000-0000-000000000001'), '+91 98765 43210', 'Signup preserves valid metadata phone before email confirmation');
select is((select mobile_number from public.profiles where id = '20000000-0000-0000-0000-000000000002'), '', 'Malformed phone metadata cannot break account creation');
select is((select mobile_number from public.profiles where id = '20000000-0000-0000-0000-000000000004'), '', 'Oversized phone metadata is discarded safely');

insert into public.shops (id, owner_id, owner_name, shop_name, category_id, mobile_number, state, district, taluk, village, full_address, latitude, longitude, opening_time, closing_time, approval_status) values
 ('30000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001','Owner A','Approved shop','10000000-0000-0000-0000-000000000001','9876543210','Karnataka','Mysuru','Mysuru','Gokulam','123 Main Road',12.32,76.62,'09:00','21:00','APPROVED'),
 ('30000000-0000-0000-0000-000000000002','20000000-0000-0000-0000-000000000001','Owner A','Pending shop','10000000-0000-0000-0000-000000000001','9876543210','Karnataka','Mysuru','Mysuru','Gokulam','123 Main Road',12.32,76.62,'09:00','21:00','PENDING'),
 ('30000000-0000-0000-0000-000000000003','20000000-0000-0000-0000-000000000002','Owner B','Other owner shop','10000000-0000-0000-0000-000000000001','9876543211','Karnataka','Mysuru','Mysuru','Gokulam','456 Main Road',12.32,76.62,'09:00','21:00','APPROVED');
update public.shops set is_active = false where id = '30000000-0000-0000-0000-000000000003';

set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select is((select count(*)::integer from public.shops where id::text like '30000000-%'), 1, 'Anonymous can see only active approved shops');
select throws_ok($$update public.shops set status = 'OPEN' where id = '30000000-0000-0000-0000-000000000001'$$, '42501', null, 'Anonymous cannot write shops');
select throws_ok($$select * from public.profiles$$, '42501', null, 'Anonymous cannot read owner profiles or emails');
select is((select count(*)::integer from public.categories), 10, 'Anonymous can read category options');

reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"20000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
select is((select count(*)::integer from public.shops where owner_id = '20000000-0000-0000-0000-000000000001'), 2, 'Owner sees multiple own shops including pending');
select is((select count(*)::integer from public.profiles), 1, 'Owner only sees own profile');
select throws_ok($$update public.profiles set role = 'admin' where id = '20000000-0000-0000-0000-000000000001'$$, '42501', null, 'Owner cannot promote own role');
select throws_ok($$update public.profiles set email = 'forged@example.test' where id = '20000000-0000-0000-0000-000000000001'$$, '42501', null, 'Owner cannot spoof profile email');
select throws_ok($$update public.shops set approval_status = 'APPROVED' where id = '30000000-0000-0000-0000-000000000002'$$, '42501', null, 'Owner cannot approve own shop');
select throws_ok($$update public.shops set is_active = false where id = '30000000-0000-0000-0000-000000000001'$$, '42501', null, 'Owner cannot set moderation activation');
select throws_ok($$update public.shops set owner_id = '20000000-0000-0000-0000-000000000002' where id = '30000000-0000-0000-0000-000000000001'$$, '42501', null, 'Owner cannot transfer shop ownership');
with changed as (update public.shops set status = 'OPEN' where id = '30000000-0000-0000-0000-000000000003' returning id)
select is((select count(*)::integer from changed), 0, 'Cross-owner update changes no rows');
with changed as (delete from public.shops where id = '30000000-0000-0000-0000-000000000001' returning id)
select is((select count(*)::integer from changed), 0, 'Owner cannot bypass admin removal');
select lives_ok($$update public.shops set status = 'OPEN', status_updated_at = '2001-01-01' where id = '30000000-0000-0000-0000-000000000001'$$, 'Owner can update own status');
select is((select approval_status::text from public.shops where id = '30000000-0000-0000-0000-000000000001'), 'APPROVED', 'Status-only change keeps approval');
select ok((select status_updated_at > now() - interval '1 minute' from public.shops where id = '30000000-0000-0000-0000-000000000001'), 'Database replaces forged status timestamp');
select lives_ok($$update public.shops set shop_name = 'Renamed shop' where id = '30000000-0000-0000-0000-000000000001'$$, 'Owner can edit shop content');
select is((select approval_status::text from public.shops where id = '30000000-0000-0000-0000-000000000001'), 'PENDING', 'Content edit requires fresh moderation');
select throws_ok($$insert into public.categories(name) values ('Forbidden category')$$, '42501', null, 'Owner cannot create categories');
select lives_ok($$insert into storage.objects(bucket_id, name, owner_id) values ('shop-images', '20000000-0000-0000-0000-000000000001/test.webp', '20000000-0000-0000-0000-000000000001')$$, 'Owner may upload image metadata to own folder');
select throws_ok($$insert into storage.objects(bucket_id, name, owner_id) values ('shop-images', '20000000-0000-0000-0000-000000000002/forged.webp', '20000000-0000-0000-0000-000000000001')$$, '42501', null, 'Owner cannot upload into another owner folder');
select is((select count(*)::integer from storage.objects where bucket_id = 'shop-images'), 1, 'Owner can list own image');
select throws_ok($$insert into public.shops(owner_id,owner_name,shop_name,category_id,mobile_number,state,district,taluk,village,full_address,latitude,longitude,opening_time,closing_time,approval_status) values ('20000000-0000-0000-0000-000000000001','Owner A','Bypass','10000000-0000-0000-0000-000000000001','9876543210','Karnataka','Mysuru','Mysuru','Gokulam','123 Main Road',12.32,76.62,'09:00','21:00','APPROVED')$$, '42501', null, 'Owner cannot create an already-approved shop');

reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"20000000-0000-0000-0000-000000000002","role":"authenticated"}', true);
select is((select count(*)::integer from storage.objects where bucket_id = 'shop-images'), 0, 'Other owner cannot list private object metadata');
with changed as (update storage.objects set name = '20000000-0000-0000-0000-000000000002/stolen.webp' where bucket_id = 'shop-images' and name = '20000000-0000-0000-0000-000000000001/test.webp' returning id)
select is((select count(*)::integer from changed), 0, 'Other owner cannot move or replace image object');

reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"20000000-0000-0000-0000-000000000004","role":"authenticated"}', true);
select throws_ok($$insert into public.shops(owner_id,owner_name,shop_name,category_id,mobile_number,state,district,taluk,village,full_address,latitude,longitude,opening_time,closing_time) values ('20000000-0000-0000-0000-000000000004','Viewer','Bypass','10000000-0000-0000-0000-000000000001','9876543210','Karnataka','Mysuru','Mysuru','Gokulam','123 Main Road',12.32,76.62,'09:00','21:00')$$, '42501', null, 'Normal user role cannot create shops');

reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"20000000-0000-0000-0000-000000000003","role":"authenticated"}', true);
select is((select count(*)::integer from public.profiles where id::text like '20000000-%'), 4, 'Admin can list owner registrations');
select is((select count(*)::integer from public.shops where id::text like '30000000-%'), 3, 'Admin can read all moderation states');
select throws_ok($$update public.profiles set role = 'admin' where id = '20000000-0000-0000-0000-000000000001'$$, '42501', null, 'Authenticated admin cannot promote another account');
select throws_ok($$update public.profiles set role = 'shop_owner' where id = '20000000-0000-0000-0000-000000000003'$$, '42501', null, 'Authenticated admin cannot transfer access by changing own role');
select throws_ok($$update public.profiles set email = 'spoofed@example.test' where id = '20000000-0000-0000-0000-000000000003'$$, '42501', null, 'Authenticated admin cannot spoof the profile email');
select lives_ok($$update public.profiles set full_name = 'Administrator Updated' where id = '20000000-0000-0000-0000-000000000003'$$, 'Administrator can still edit normal profile information');
select throws_ok($$select private.is_database_operator()$$, '42501', null, 'Authenticated clients cannot invoke the privileged operator helper');
select lives_ok($$update public.shops set approval_status = 'APPROVED' where id = '30000000-0000-0000-0000-000000000001'$$, 'Admin can approve shops');
select lives_ok($$update public.shops set approval_status = 'REJECTED', rejection_reason = 'Please correct address' where id = '30000000-0000-0000-0000-000000000002'$$, 'Admin can reject with reason');
select lives_ok($$update public.shops set is_active = false where id = '30000000-0000-0000-0000-000000000001'$$, 'Admin can disable shops');
select lives_ok($$insert into public.categories(name) values ('Test category')$$, 'Admin can manage categories');
with changed as (delete from public.shops where id = '30000000-0000-0000-0000-000000000003' returning id)
select is((select count(*)::integer from changed), 1, 'Admin can remove shops');

reset role;
select throws_ok($$update public.profiles set role = 'admin' where id = '20000000-0000-0000-0000-000000000001'$$, '23505', null, 'Unique index prevents a second admin even in trusted SQL');
select is((select count(*)::integer from public.profiles where role = 'admin'), 1, 'There is exactly one administrator after failed escalation attempts');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"20000000-0000-0000-0000-000000000004","role":"authenticated","user_metadata":{"role":"admin"}}', true);
select is(private.is_admin(), false, 'Forged user metadata cannot grant administrator access');
reset role;
select * from finish();
rollback;
