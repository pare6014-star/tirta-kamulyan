-- 0004_rls.sql
-- RLS default deny pada semua tabel. Policy sesuai matriks (bagian 11.2).
-- Tidak ada policy DELETE. Tidak ada policy INSERT/UPDATE di tempat yang hanya service role / RPC.

-- ---------------------------------------------------------------------------
-- Aktifkan RLS
-- ---------------------------------------------------------------------------
alter table public.workspaces enable row level security;
alter table public.profiles enable row level security;
alter table public.workspace_members enable row level security;
alter table public.settings enable row level security;
alter table public.categories enable row level security;
alter table public.spots enable row level security;
alter table public.tickets enable row level security;
alter table public.transactions enable row level security;
alter table public.transaction_audit enable row level security;

-- ---------------------------------------------------------------------------
-- Grant dasar (RLS tetap menyaring baris). service role melewati RLS.
-- ---------------------------------------------------------------------------
grant usage on schema public to anon, authenticated;

grant select on public.workspaces to authenticated;
grant select on public.profiles to authenticated;
grant select on public.workspace_members to authenticated;
grant select on public.settings to authenticated;
grant select on public.categories to authenticated;
grant select on public.spots to authenticated;
grant select on public.tickets to authenticated;
grant select on public.transactions to authenticated;
grant select on public.transaction_audit to authenticated;

grant insert on public.transactions to authenticated;
grant update on public.transactions to authenticated;

grant insert on public.categories to authenticated;
grant update on public.categories to authenticated;

grant update on public.settings to authenticated;

-- profiles: hanya display_name yang boleh diubah langsung (sisanya via service role / RPC).
revoke update on public.profiles from authenticated;
grant update (display_name) on public.profiles to authenticated;

-- Tidak ada akses tulis langsung ke tickets/spots/workspace_members/workspaces/settings insert.
revoke insert, update, delete on public.tickets from authenticated;
revoke insert, update, delete on public.spots from authenticated;
revoke insert, update, delete on public.workspace_members from authenticated;
revoke insert, update, delete on public.workspaces from authenticated;

-- Audit: revoke akses langsung ke tabel audit; hanya trigger yang menulis.
revoke insert, update, delete on public.transaction_audit from authenticated;
revoke insert, update, delete on public.transaction_audit from anon;

-- Tidak ada hard delete.
revoke delete on public.transactions from authenticated;
revoke delete on public.transactions from anon;
revoke delete on public.categories from authenticated;
revoke delete on public.categories from anon;
revoke delete on public.profiles from authenticated;
revoke delete on public.profiles from anon;

-- ---------------------------------------------------------------------------
-- workspaces : select member; insert/update/delete service role
-- ---------------------------------------------------------------------------
create policy workspaces_select_member
  on public.workspaces
  for select
  to authenticated
  using (public.is_member(id));

-- ---------------------------------------------------------------------------
-- profiles : select member satu workspace; update display name sendiri
-- ---------------------------------------------------------------------------
create policy profiles_select_shared
  on public.profiles
  for select
  to authenticated
  using (public.shares_workspace(id));

create policy profiles_update_own_display_name
  on public.profiles
  for update
  to authenticated
  using (id = auth.uid() and public.shares_workspace(id))
  with check (id = auth.uid() and public.shares_workspace(id));

-- ---------------------------------------------------------------------------
-- workspace_members : select member; insert/update/delete service role
-- ---------------------------------------------------------------------------
create policy workspace_members_select_member
  on public.workspace_members
  for select
  to authenticated
  using (public.is_member(workspace_id));

-- ---------------------------------------------------------------------------
-- settings : select member; update admin; insert service role
-- ---------------------------------------------------------------------------
create policy settings_select_member
  on public.settings
  for select
  to authenticated
  using (public.is_member(workspace_id));

create policy settings_update_admin
  on public.settings
  for update
  to authenticated
  using (public.is_admin(workspace_id))
  with check (public.is_admin(workspace_id));

-- ---------------------------------------------------------------------------
-- categories : select member; insert/update admin; no delete
-- ---------------------------------------------------------------------------
create policy categories_select_member
  on public.categories
  for select
  to authenticated
  using (public.is_member(workspace_id));

create policy categories_insert_admin
  on public.categories
  for insert
  to authenticated
  with check (public.is_admin(workspace_id) and not is_system);

create policy categories_update_admin
  on public.categories
  for update
  to authenticated
  using (public.is_admin(workspace_id))
  with check (public.is_admin(workspace_id));

-- ---------------------------------------------------------------------------
-- spots : select member; insert service role; update admin via RPC set_spot_active
-- ---------------------------------------------------------------------------
create policy spots_select_member
  on public.spots
  for select
  to authenticated
  using (public.is_member(workspace_id));

-- ---------------------------------------------------------------------------
-- tickets : select member; insert/update RPC saja; no delete
-- ---------------------------------------------------------------------------
create policy tickets_select_member
  on public.tickets
  for select
  to authenticated
  using (public.is_member(workspace_id));

-- ---------------------------------------------------------------------------
-- transactions : select member; insert member manual saja; update admin manual saja
-- ---------------------------------------------------------------------------
create policy transactions_select_member
  on public.transactions
  for select
  to authenticated
  using (public.is_member(workspace_id));

create policy transactions_insert_manual
  on public.transactions
  for insert
  to authenticated
  with check (
    public.is_member(workspace_id)
    and ticket_id is null
    and created_by = auth.uid()
    and not exists (
      select 1
      from public.categories c
      where c.id = category_id
        and c.is_system
    )
  );

create policy transactions_update_admin_manual
  on public.transactions
  for update
  to authenticated
  using (public.is_admin(workspace_id) and ticket_id is null)
  with check (public.is_admin(workspace_id) and ticket_id is null);

-- ---------------------------------------------------------------------------
-- transaction_audit : select member; insert trigger saja; no update/delete
-- ---------------------------------------------------------------------------
create policy transaction_audit_select_member
  on public.transaction_audit
  for select
  to authenticated
  using (public.is_member(workspace_id));
