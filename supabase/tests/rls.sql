-- supabase/tests/rls.sql
-- pgTAP test RLS 4 akun (bagian 11.4 plan).
-- Jalankan: npx supabase test db
--   Admin A, Admin B, Staff C, Outsider D (tanpa membership).
-- Verifikasi juga ada di scripts/test-rls.ts (npx tsx scripts/test-rls.ts).

begin;

select no_plan();

-- ---------------------------------------------------------------------------
-- Helper set JWT claims (auth.uid())
-- ---------------------------------------------------------------------------
create or replace function pg_temp.set_claims(p_uid uuid)
returns void
language plpgsql
as $$
begin
  perform set_config('request.jwt.claims',
    json_build_object('sub', p_uid::text, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', p_uid::text, true);
end;
$$;

-- ---------------------------------------------------------------------------
-- Data uji (superuser; RLS dilewati). Kita reset role per pemeriksaan.
-- ---------------------------------------------------------------------------
insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at)
values
  ('11111111-1111-1111-1111-111111111111', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'admina@tirta.local', 'x', now(), now(), now()),
  ('22222222-2222-2222-2222-222222222222', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'adminb@tirta.local', 'x', now(), now(), now()),
  ('33333333-3333-3333-3333-333333333333', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'staffc@tirta.local', 'x', now(), now(), now()),
  ('44444444-4444-4444-4444-444444444444', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'outsiderd@tirta.local', 'x', now(), now(), now());

insert into public.profiles (id, username, display_name, must_change_password)
values
  ('11111111-1111-1111-1111-111111111111', 'admina', 'Admin A', false),
  ('22222222-2222-2222-2222-222222222222', 'adminb', 'Admin B', false),
  ('33333333-3333-3333-3333-333333333333', 'staffc', 'Staff C', false),
  ('44444444-4444-4444-4444-444444444444', 'outsiderd', 'Outsider D', false);

insert into public.workspaces (id, name)
values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'RLS Test');

insert into public.workspace_members (workspace_id, user_id, role, active)
values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111', 'admin', true),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '22222222-2222-2222-2222-222222222222', 'admin', true),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '33333333-3333-3333-3333-333333333333', 'staff', true);

select public.seed_workspace('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa');

-- spot untuk tiket
create temp table _spot as
  select id from public.spots where workspace_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa' and number = 7;
create temp table _cat_in as
  select id from public.categories where workspace_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa' and code = 'other_income';
create temp table _sys_cat as
  select id from public.categories where workspace_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa' and code = 'ticket_income';

-- ---------------------------------------------------------------------------
-- Admin A
-- ---------------------------------------------------------------------------
set local role authenticated;
select pg_temp.set_claims('11111111-1111-1111-1111-111111111111');

select is(
  (select count(*)::int from public.spots where workspace_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'),
  100, 'A bisa melihat data workspace (100 spots)');
select is(
  (select count(*)::int from public.workspaces where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'),
  1, 'A bisa melihat workspace');
select ok(public.is_admin('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'), 'A is_admin = true');
select ok(public.is_member('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'), 'A is_member = true');
select is(public.current_workspace_id(), 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'::uuid, 'A current_workspace_id');

-- ---------------------------------------------------------------------------
-- Admin B
-- ---------------------------------------------------------------------------
select pg_temp.set_claims('22222222-2222-2222-2222-222222222222');
select is(
  (select count(*)::int from public.spots where workspace_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'),
  100, 'B bisa melihat data workspace');
select ok(public.is_admin('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'), 'B is_admin = true');

-- ---------------------------------------------------------------------------
-- Staff C
-- ---------------------------------------------------------------------------
select pg_temp.set_claims('33333333-3333-3333-3333-333333333333');

select ok(public.is_member('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'), 'C is_member = true');
select is(public.is_admin('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'), false, 'C is_admin = false');
select is(
  (select count(*)::int from public.spots where workspace_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'),
  100, 'C bisa melihat data');

-- C bisa insert tiket
create temp table _ticket as
  select * from public.create_ticket((select id from _spot), 'C', '');
select ok((select count(*) = 1 from _ticket), 'C bisa insert tiket');

-- C bisa checkout
create temp table _quote as select public.quote_ticket((select id from _ticket)) as q;
create temp table _done as
  select public.complete_ticket((select id from _ticket), (select (q->>'total')::bigint from _quote)) as r;
select ok((select count(*) = 1 from _done), 'C bisa checkout');

create temp table _tx as select (r->>'transaction_id')::uuid as id from _done;

-- C tidak bisa void/refund
select throws_ok(
  format('select public.cancel_ticket(%L, %L)', (select id from _ticket), 'refund please'),
  null, null, 'C tidak bisa void/refund tiket');

-- C tidak bisa ubah tarif (RLS UPDATE no-op; pastikan nilai tidak berubah)
select lives_ok(
  format('update public.settings set hourly_rate = 99999 where workspace_id = %L', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'),
  'C update tarif tidak error tapi no-op');
select is(
  (select hourly_rate::text from public.settings where workspace_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'),
  '25000', 'C tidak bisa mengubah tarif; tarif tidak berubah');

-- C bisa insert transaksi manual
select lives_ok(
  format(
    'insert into public.transactions (workspace_id,type,amount,category_id,date,note,created_by,updated_by) values (%L,''in'',10000,%L,current_date,''x'',%L,%L)',
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', (select id from _cat_in), '33333333-3333-3333-3333-333333333333', '33333333-3333-3333-3333-333333333333'),
  'C bisa insert transaksi manual');

-- C tidak bisa insert transaksi dengan created_by orang lain
select throws_ok(
  format(
    'insert into public.transactions (workspace_id,type,amount,category_id,date,note,created_by,updated_by) values (%L,''in'',10000,%L,current_date,''x'',%L,%L)',
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', (select id from _cat_in), '11111111-1111-1111-1111-111111111111', '11111111-1111-1111-1111-111111111111'),
  null, null, 'C tidak bisa insert transaksi dengan created_by orang lain');

-- C tidak bisa insert kategori sistem lewat transaksi manual
select throws_ok(
  format(
    'insert into public.transactions (workspace_id,type,amount,category_id,date,note,created_by,updated_by) values (%L,''in'',10000,%L,current_date,''x'',%L,%L)',
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', (select id from _sys_cat), '33333333-3333-3333-3333-333333333333', '33333333-3333-3333-3333-333333333333'),
  null, null, 'C tidak bisa insert kategori sistem lewat transaksi manual');

-- C tidak bisa update transaksi (RLS no-op; pastikan tidak berubah)
select lives_ok(
  format('update public.transactions set note = ''hacked'' where id = %L', (select id from _tx)),
  'C update transaksi no-op');
-- cek sederhana: tidak ada catatan 'hacked'
select is((select count(*)::int from public.transactions where note = 'hacked'), 0, 'C tidak bisa update transaksi');

-- C tidak bisa update transaksi manual admin-only (RLS no-op)
select lives_ok('update public.transactions set amount = 1 where ticket_id is null', 'C update manual no-op');

-- Semua user tidak bisa delete transaksi (RLS no-op; masih ada)
select lives_ok(
  format('delete from public.transactions where id = %L', (select id from _tx)),
  'C delete transaksi no-op');
select is(
  (select count(*)::int from public.transactions where id = (select id from _tx)),
  1, 'C tidak bisa delete transaksi');

-- C tidak bisa mengakses pengguna / kelola user
select throws_ok(
  format('insert into public.workspace_members (workspace_id,user_id,role) values (%L,%L,''admin'')',
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '33333333-3333-3333-3333-333333333333'),
  null, null, 'C tidak bisa mengakses halaman pengguna / kelola user');

-- ---------------------------------------------------------------------------
-- Outsider D
-- ---------------------------------------------------------------------------
select pg_temp.set_claims('44444444-4444-4444-4444-444444444444');

select is(public.is_member('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'), false, 'D is_member = false');
select is(public.is_admin('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'), false, 'D is_admin = false');

select is((select count(*)::int from public.workspaces), 0, 'D tidak bisa melihat workspaces');
select is((select count(*)::int from public.profiles), 0, 'D tidak bisa melihat profiles');
select is((select count(*)::int from public.workspace_members), 0, 'D tidak bisa melihat workspace_members');
select is((select count(*)::int from public.settings), 0, 'D tidak bisa melihat settings');
select is((select count(*)::int from public.categories), 0, 'D tidak bisa melihat categories');
select is((select count(*)::int from public.spots), 0, 'D tidak bisa melihat spots');
select is((select count(*)::int from public.tickets), 0, 'D tidak bisa melihat tickets');
select is((select count(*)::int from public.transactions), 0, 'D tidak bisa melihat transactions');
select is((select count(*)::int from public.transaction_audit), 0, 'D tidak bisa melihat transaction_audit');

-- D tidak bisa insert transaksi
select throws_ok(
  format(
    'insert into public.transactions (workspace_id,type,amount,category_id,date,created_by,updated_by) values (%L,''in'',1000,%L,current_date,%L,%L)',
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', (select id from _cat_in), '44444444-4444-4444-4444-444444444444', '44444444-4444-4444-4444-444444444444'),
  null, null, 'D tidak bisa insert transaksi');

-- Semua user tidak bisa delete transaksi (D juga; RLS no-op)
select lives_ok(
  format('delete from public.transactions where id = %L', (select id from _tx)),
  'D delete transaksi no-op');
select is(
  (select count(*)::int from public.transactions where id = (select id from _tx)),
  1, 'D tidak bisa delete transaksi');

select * from finish();
rollback;
