-- 0006_realtime.sql
-- Realtime antar perangkat. Tambahkan tabel ke publication supabase_realtime.
-- Subscriber tetap butuh policy SELECT (RLS member) untuk menerima perubahan.

do $$
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
end;
$$;

-- Tabel operasional yang perlu realtime.
do $$
begin
  begin
    alter publication supabase_realtime add table public.spots;
  exception when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.tickets;
  exception when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.transactions;
  exception when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.transaction_audit;
  exception when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.categories;
  exception when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.settings;
  exception when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.workspace_members;
  exception when duplicate_object then null;
  end;
end;
$$;

-- Realtime butuh replica identity agar old record ikut terkirim.
alter table public.spots replica identity default;
alter table public.tickets replica identity default;
alter table public.transactions replica identity default;
