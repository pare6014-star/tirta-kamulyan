-- 0007_seed_helpers.sql
-- seed_workspace: idempotent. settings + kategori bawaan + 100 spots untuk satu workspace.

create or replace function public.seed_workspace(p_workspace_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if p_workspace_id is null then
    raise exception 'WORKSPACE_REQUIRED';
  end if;

  if not exists (select 1 from public.workspaces w where w.id = p_workspace_id) then
    raise exception 'WORKSPACE_NOT_FOUND';
  end if;

  -- Kalau dipanggil oleh authenticated user, harus member; service role (auth.uid() null) boleh.
  if auth.uid() is not null and not public.is_member(p_workspace_id) then
    raise exception 'NOT_MEMBER';
  end if;

  -- settings
  insert into public.settings (workspace_id)
  values (p_workspace_id)
  on conflict (workspace_id) do nothing;

  -- 100 spots, nomor 1..100
  insert into public.spots (workspace_id, number)
  select p_workspace_id, g
  from generate_series(1, 100) as g
  on conflict (workspace_id, number) do nothing;

  -- kategori bawaan + kategori sistem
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
end;
$$;
