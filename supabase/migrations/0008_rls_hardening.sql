-- Tirta Kamulyan - hardening hasil review

-- Transaksi manual: kategori non-sistem + type cocok + workspace sama + tidak terarsip.
drop policy if exists transactions_update_admin_manual on public.transactions;
create policy transactions_update_admin_manual on public.transactions
  for update to authenticated
  using (public.is_admin(workspace_id) and ticket_id is null)
  with check (
    public.is_admin(workspace_id)
    and ticket_id is null
    and exists (
      select 1
      from public.categories c
      where c.id = public.transactions.category_id
        and c.workspace_id = public.transactions.workspace_id
        and c.archived_at is null
        and c.is_system = false
        and c.type = public.transactions.type
    )
  );

drop policy if exists transactions_insert_manual on public.transactions;
create policy transactions_insert_manual on public.transactions
  for insert to authenticated
  with check (
    public.is_member(workspace_id)
    and ticket_id is null
    and created_by = auth.uid()
    and exists (
      select 1
      from public.categories c
      where c.id = public.transactions.category_id
        and c.workspace_id = public.transactions.workspace_id
        and c.archived_at is null
        and c.is_system = false
        and c.type = public.transactions.type
    )
  );

-- Kategori biasa tidak bisa menjadi sistem.
create or replace function public.protect_system_category()
returns trigger
language plpgsql
as $$
begin
  if old.is_system then
    raise exception 'SYSTEM_CATEGORY_IMMUTABLE';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  if new.is_system is distinct from old.is_system then
    raise exception 'SYSTEM_CATEGORY_IMMUTABLE';
  end if;
  return new;
end;
$$;

drop trigger if exists categories_protect_system on public.categories;
create trigger categories_protect_system
  before update or delete on public.categories
  for each row execute function public.protect_system_category();

-- Cegah policy RLS langsung menghapus kategori.
drop policy if exists categories_delete_admin on public.categories;

-- Type transaksi harus cocok dengan type kategori.
create or replace function public.check_transaction_category_type()
returns trigger
language plpgsql
as $$
begin
  if not exists (
    select 1 from public.categories c
    where c.id = new.category_id
      and c.workspace_id = new.workspace_id
      and c.type = new.type
  ) then
    raise exception 'CATEGORY_TYPE_MISMATCH';
  end if;
  return new;
end;
$$;

drop trigger if exists transactions_check_category_type on public.transactions;
create trigger transactions_check_category_type
  before insert or update of category_id, type on public.transactions
  for each row execute function public.check_transaction_category_type();

-- seed_workspace tidak boleh dipanggil anon/null auth kecuali service role.
create or replace function public.seed_workspace(p_workspace_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if p_workspace_id is null then
    raise exception 'INVALID_INPUT';
  end if;
  if auth.uid() is null and auth.role() <> 'service_role' then
    raise exception 'NOT_MEMBER';
  end if;

  insert into public.settings (workspace_id)
  values (p_workspace_id)
  on conflict (workspace_id) do nothing;

  insert into public.categories (workspace_id, code, name, type, is_system)
  values
    (p_workspace_id, 'ticket_income', 'Tiket Pemancingan', 'in', true),
    (p_workspace_id, 'fish_sale', 'Jual Ikan', 'in', false),
    (p_workspace_id, 'warung_sale', 'Warung', 'in', false),
    (p_workspace_id, 'other_income', 'Lainnya', 'in', false),
    (p_workspace_id, 'fish_purchase', 'Beli Ikan', 'out', false),
    (p_workspace_id, 'warung_purchase', 'Belanja Warung', 'out', false),
    (p_workspace_id, 'operational', 'Operasional', 'out', false),
    (p_workspace_id, 'salary', 'Gaji', 'out', false),
    (p_workspace_id, 'utilities', 'Listrik & Air', 'out', false),
    (p_workspace_id, 'other_expense', 'Lainnya', 'out', false)
  on conflict (workspace_id, code) do nothing;

  insert into public.spots (workspace_id, number)
  select p_workspace_id, gs
  from generate_series(1, 100) as gs
  on conflict (workspace_id, number) do nothing;
end;
$$;

revoke all on function public.seed_workspace(uuid) from public, anon, authenticated;
grant execute on function public.seed_workspace(uuid) to service_role;

-- Realtime profil.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin
      alter publication supabase_realtime add table public.profiles;
    exception when duplicate_object then null;
    end;
  end if;
end
$$;
