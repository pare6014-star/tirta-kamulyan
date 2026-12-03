-- 0003_functions.sql
-- Helper, trigger, dan RPC atomik. Semua security definer set search_path = public, pg_temp.
-- Workspace selalu diturunkan dari membership auth.uid() (current_workspace_id()), bukan dari klien.

-- ---------------------------------------------------------------------------
-- Helper RLS
-- ---------------------------------------------------------------------------
create or replace function public.is_member(ws uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.workspace_members m
    where m.workspace_id = ws
      and m.user_id = auth.uid()
      and m.active
  );
$$;

create or replace function public.is_admin(ws uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.workspace_members m
    where m.workspace_id = ws
      and m.user_id = auth.uid()
      and m.active
      and m.role = 'admin'
  );
$$;

create or replace function public.shares_workspace(profile_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.workspace_members m_self
    join public.workspace_members m_other
      on m_other.workspace_id = m_self.workspace_id
    where m_self.user_id = auth.uid()
      and m_self.active
      and m_other.user_id = profile_id
      and m_other.active
  );
$$;

-- Workspace aktif pemanggil. Satu workspace per user; ambil membership aktif paling awal.
create or replace function public.current_workspace_id()
returns uuid
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select m.workspace_id
  from public.workspace_members m
  where m.user_id = auth.uid()
    and m.active
  order by m.created_at asc, m.workspace_id asc
  limit 1;
$$;

-- ---------------------------------------------------------------------------
-- Trigger umum
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create trigger set_updated_at
  before update on public.settings
  for each row execute function public.set_updated_at();

create trigger set_updated_at
  before update on public.tickets
  for each row execute function public.set_updated_at();

create trigger set_updated_at
  before update on public.transactions
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Trigger actor transaksi
-- Mengisi created_by/updated_by dari auth.uid(), menolak perubahan created_by.
-- ---------------------------------------------------------------------------
create or replace function public.set_transaction_actor()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
begin
  if tg_op = 'INSERT' then
    if v_uid is not null then
      if new.created_by is not null and new.created_by <> v_uid then
        raise exception 'CREATED_BY_MISMATCH: created_by must equal auth.uid()';
      end if;
      new.created_by := v_uid;
      new.updated_by := v_uid;
    end if;
    if new.created_by is null then
      raise exception 'CREATED_BY_REQUIRED';
    end if;
    if new.updated_by is null then
      new.updated_by := new.created_by;
    end if;
    return new;
  elsif tg_op = 'UPDATE' then
    if new.created_by is distinct from old.created_by then
      raise exception 'CREATED_BY_IMMUTABLE: cannot change created_by';
    end if;
    if v_uid is not null then
      new.updated_by := v_uid;
    end if;
    if new.updated_by is null then
      new.updated_by := old.updated_by;
    end if;
    return new;
  end if;
  return new;
end;
$$;

create trigger set_transaction_actor
  before insert or update on public.transactions
  for each row execute function public.set_transaction_actor();

-- ---------------------------------------------------------------------------
-- Trigger audit transaksi (security definer; satu-satunya penulis transaction_audit)
-- insert -> 'insert'; update -> 'update'; update mengisi voided_at -> 'void'
-- actor auth.uid(), fallback updated_by (service role).
-- ---------------------------------------------------------------------------
create or replace function public.transaction_audit_trigger()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor uuid;
  v_action text;
  v_before jsonb;
  v_after jsonb;
begin
  if tg_op = 'INSERT' then
    v_action := 'insert';
    v_before := null;
    v_after := to_jsonb(new);
    v_actor := coalesce(auth.uid(), new.updated_by, new.created_by);
  elsif tg_op = 'UPDATE' then
    v_before := to_jsonb(old);
    v_after := to_jsonb(new);
    v_actor := coalesce(auth.uid(), new.updated_by, old.updated_by);
    if new.voided_at is not null and old.voided_at is null then
      v_action := 'void';
    else
      v_action := 'update';
    end if;
  else
    return null;
  end if;

  insert into public.transaction_audit (
    workspace_id, transaction_id, action, actor_id, before_data, after_data
  ) values (
    new.workspace_id, new.id, v_action, v_actor, v_before, v_after
  );

  return null;
end;
$$;

create trigger trg_transactions_audit
  after insert or update on public.transactions
  for each row execute function public.transaction_audit_trigger();

-- ---------------------------------------------------------------------------
-- Kategori sistem tidak bisa di-rename / diarsip / diubah tipenya.
-- ---------------------------------------------------------------------------
create or replace function public.protect_system_category()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if old.is_system then
    raise exception 'SYSTEM_CATEGORY_IMMUTABLE: kategori sistem tidak bisa diubah';
  end if;
  return new;
end;
$$;

create trigger trg_categories_protect_system
  before update on public.categories
  for each row execute function public.protect_system_category();

-- ---------------------------------------------------------------------------
-- RPC tiket
-- ---------------------------------------------------------------------------

-- create_ticket: buat tiket aktif di tempat kosong. Tarif di-snapshot dari settings.
create or replace function public.create_ticket(
  p_spot_id uuid,
  p_customer_name text default '',
  p_note text default ''
)
returns public.tickets
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_ws uuid := public.current_workspace_id();
  v_uid uuid := auth.uid();
  v_spot public.spots;
  v_rate bigint;
  v_tz text;
  v_code text;
  v_customer text := coalesce(trim(p_customer_name), '');
  v_note text := coalesce(p_note, '');
  v_ticket public.tickets;
begin
  if v_ws is null then
    raise exception 'NOT_MEMBER';
  end if;
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;
  if p_spot_id is null then
    raise exception 'SPOT_NOT_FOUND';
  end if;
  if length(v_customer) > 60 then
    raise exception 'CUSTOMER_NAME_TOO_LONG';
  end if;
  if length(v_note) > 120 then
    raise exception 'NOTE_TOO_LONG';
  end if;

  select * into v_spot
  from public.spots s
  where s.id = p_spot_id and s.workspace_id = v_ws;

  if not found then
    raise exception 'SPOT_NOT_FOUND';
  end if;
  if not v_spot.active then
    raise exception 'SPOT_INACTIVE';
  end if;

  select s.hourly_rate, s.timezone into v_rate, v_tz
  from public.settings s
  where s.workspace_id = v_ws;

  v_rate := coalesce(v_rate, 25000);
  v_tz := coalesce(nullif(trim(v_tz), ''), 'Asia/Jakarta');

  -- Kode tiket T-YYYYMMDD-0001, sequence global, tanggal Asia/Jakarta.
  v_code := 'T-'
    || to_char(now() at time zone 'Asia/Jakarta', 'YYYYMMDD')
    || '-'
    || lpad(nextval('public.ticket_code_seq')::text, 4, '0');

  -- Unique partial index one_active_ticket_per_spot mencegah dua tiket aktif
  -- di tempat sama (error 23505 bila kalah konkurensi).
  insert into public.tickets (
    workspace_id, spot_id, code, customer_name, rate_per_hour, status,
    entered_at, note, created_by, updated_by
  ) values (
    v_ws, p_spot_id, v_code, v_customer, v_rate, 'active',
    now(), v_note, v_uid, v_uid
  )
  returning * into v_ticket;

  return v_ticket;
end;
$$;

-- quote_ticket: hitung durasi/jam ditagih/total tanpa menulis apa pun.
create or replace function public.quote_ticket(p_ticket_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_ws uuid := public.current_workspace_id();
  v_ticket public.tickets;
  v_now timestamptz := now();
  v_sec numeric;
  v_minutes int;
  v_hours int;
  v_total bigint;
begin
  if v_ws is null then
    raise exception 'NOT_MEMBER';
  end if;
  if p_ticket_id is null then
    raise exception 'TICKET_NOT_FOUND';
  end if;

  select * into v_ticket
  from public.tickets t
  where t.id = p_ticket_id and t.workspace_id = v_ws
  for update;

  if not found then
    raise exception 'TICKET_NOT_FOUND';
  end if;
  if v_ticket.status <> 'active' then
    raise exception 'TICKET_NOT_ACTIVE';
  end if;

  v_sec := greatest(0, floor(extract(epoch from (v_now - v_ticket.entered_at))));
  v_minutes := floor(v_sec / 60)::int;
  v_hours := greatest(1, ceil(v_sec / 3600.0))::int;
  v_total := v_ticket.rate_per_hour * v_hours;

  return jsonb_build_object(
    'duration_minutes', v_minutes,
    'billable_hours', v_hours,
    'total', v_total,
    'calculated_at', v_now
  );
end;
$$;

-- complete_ticket: atomik; for update; recheck; QUOTE_CHANGED:<total>;
-- insert ticket_income date Asia/Jakarta; unique violation -> TICKET_ALREADY_COMPLETED.
create or replace function public.complete_ticket(
  p_ticket_id uuid,
  p_expected_total bigint
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_ws uuid := public.current_workspace_id();
  v_uid uuid := auth.uid();
  v_ticket public.tickets;
  v_spot public.spots;
  v_now timestamptz;
  v_sec numeric;
  v_minutes int;
  v_hours int;
  v_total bigint;
  v_cat uuid;
  v_tx public.transactions;
  v_note text;
begin
  if v_ws is null then
    raise exception 'NOT_MEMBER';
  end if;
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;
  if p_ticket_id is null then
    raise exception 'TICKET_NOT_FOUND';
  end if;

  select * into v_ticket
  from public.tickets t
  where t.id = p_ticket_id and t.workspace_id = v_ws
  for update;

  if not found then
    raise exception 'TICKET_NOT_FOUND';
  end if;

  -- recheck status
  if v_ticket.status = 'completed' then
    raise exception 'TICKET_ALREADY_COMPLETED';
  end if;
  if v_ticket.status <> 'active' then
    raise exception 'TICKET_NOT_ACTIVE';
  end if;

  -- hitung ulang dari now()
  v_now := now();
  v_sec := greatest(0, floor(extract(epoch from (v_now - v_ticket.entered_at))));
  v_minutes := floor(v_sec / 60)::int;
  v_hours := greatest(1, ceil(v_sec / 3600.0))::int;
  v_total := v_ticket.rate_per_hour * v_hours;

  if p_expected_total is null or p_expected_total <> v_total then
    raise exception 'QUOTE_CHANGED:%', v_total;
  end if;

  select * into v_spot from public.spots where id = v_ticket.spot_id;

  select id into v_cat
  from public.categories c
  where c.workspace_id = v_ws
    and c.code = 'ticket_income'
    and c.is_system
    and c.type = 'in';

  if v_cat is null then
    raise exception 'TICKET_INCOME_CATEGORY_MISSING';
  end if;

  v_note := left(
    'Tiket ' || v_ticket.code
    || ' - Tempat ' || coalesce(v_spot.number::text, '?')
    || ' - ' || v_ticket.customer_name,
    120
  );

  -- insert transaksi masuk kategori sistem ticket_income; tanggal bisnis Asia/Jakarta.
  begin
    insert into public.transactions (
      workspace_id, type, amount, category_id, date, note, ticket_id, created_by, updated_by
    ) values (
      v_ws, 'in', v_total, v_cat, (v_now at time zone 'Asia/Jakarta')::date,
      v_note, v_ticket.id, v_uid, v_uid
    )
    returning * into v_tx;
  exception when unique_violation then
    raise exception 'TICKET_ALREADY_COMPLETED';
  end;

  update public.tickets
  set status = 'completed',
      exited_at = v_now,
      duration_minutes = v_minutes,
      billable_hours = v_hours,
      total_amount = v_total,
      updated_by = v_uid,
      updated_at = now()
  where id = v_ticket.id
  returning * into v_ticket;

  return jsonb_build_object(
    'ticket_id', v_ticket.id,
    'code', v_ticket.code,
    'spot_id', v_ticket.spot_id,
    'customer_name', v_ticket.customer_name,
    'rate_per_hour', v_ticket.rate_per_hour,
    'status', v_ticket.status,
    'entered_at', v_ticket.entered_at,
    'exited_at', v_ticket.exited_at,
    'duration_minutes', v_ticket.duration_minutes,
    'billable_hours', v_ticket.billable_hours,
    'total_amount', v_ticket.total_amount,
    'note', v_ticket.note,
    'transaction_id', v_tx.id,
    'transaction', to_jsonb(v_tx)
  );
end;
$$;

-- cancel_ticket: hanya admin; alasan wajib minimal 5 karakter;
-- tiket aktif -> cancelled; tiket selesai -> cancelled + void transaksi terkait.
create or replace function public.cancel_ticket(
  p_ticket_id uuid,
  p_reason text
)
returns public.tickets
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_ws uuid := public.current_workspace_id();
  v_uid uuid := auth.uid();
  v_ticket public.tickets;
  v_reason text := trim(coalesce(p_reason, ''));
begin
  if v_ws is null then
    raise exception 'NOT_MEMBER';
  end if;
  if not public.is_admin(v_ws) then
    raise exception 'NOT_ADMIN';
  end if;
  if length(v_reason) < 5 then
    raise exception 'CANCEL_REASON_TOO_SHORT';
  end if;
  if p_ticket_id is null then
    raise exception 'TICKET_NOT_FOUND';
  end if;

  select * into v_ticket
  from public.tickets t
  where t.id = p_ticket_id and t.workspace_id = v_ws
  for update;

  if not found then
    raise exception 'TICKET_NOT_FOUND';
  end if;
  if v_ticket.status = 'cancelled' then
    raise exception 'TICKET_ALREADY_CANCELLED';
  end if;

  -- Tiket selesai: void transaksi pendapatan terkait (bukan hapus).
  if v_ticket.status = 'completed' then
    update public.transactions
    set voided_at = now(),
        voided_by = v_uid,
        void_reason = 'Refund: ' || v_reason,
        updated_by = v_uid,
        updated_at = now()
    where workspace_id = v_ws
      and ticket_id = v_ticket.id
      and voided_at is null;
  end if;

  update public.tickets
  set status = 'cancelled',
      cancelled_at = now(),
      cancelled_by = v_uid,
      cancel_reason = v_reason,
      updated_by = v_uid,
      updated_at = now()
  where id = v_ticket.id
  returning * into v_ticket;

  return v_ticket;
end;
$$;

-- set_spot_active: hanya admin; tempat dengan tiket aktif tidak bisa dinonaktifkan.
create or replace function public.set_spot_active(
  p_spot_id uuid,
  p_active boolean
)
returns public.spots
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_ws uuid := public.current_workspace_id();
  v_spot public.spots;
begin
  if v_ws is null then
    raise exception 'NOT_MEMBER';
  end if;
  if not public.is_admin(v_ws) then
    raise exception 'NOT_ADMIN';
  end if;
  if p_spot_id is null then
    raise exception 'SPOT_NOT_FOUND';
  end if;

  select * into v_spot
  from public.spots s
  where s.id = p_spot_id and s.workspace_id = v_ws
  for update;

  if not found then
    raise exception 'SPOT_NOT_FOUND';
  end if;

  if p_active is false then
    if exists (
      select 1 from public.tickets t
      where t.workspace_id = v_ws and t.spot_id = v_spot.id and t.status = 'active'
    ) then
      raise exception 'SPOT_HAS_ACTIVE_TICKET';
    end if;
  end if;

  update public.spots
  set active = coalesce(p_active, v_spot.active)
  where id = v_spot.id
  returning * into v_spot;

  return v_spot;
end;
$$;

-- update_ticket_info: admin atau pembuat tiket; hanya tiket aktif;
-- tidak mengubah uang, tarif, atau waktu masuk.
create or replace function public.update_ticket_info(
  p_ticket_id uuid,
  p_customer_name text,
  p_note text
)
returns public.tickets
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_ws uuid := public.current_workspace_id();
  v_uid uuid := auth.uid();
  v_ticket public.tickets;
  v_customer text := coalesce(trim(p_customer_name), '');
  v_note text := coalesce(p_note, '');
begin
  if v_ws is null then
    raise exception 'NOT_MEMBER';
  end if;
  if p_ticket_id is null then
    raise exception 'TICKET_NOT_FOUND';
  end if;
  if length(v_customer) > 60 then
    raise exception 'CUSTOMER_NAME_TOO_LONG';
  end if;
  if length(v_note) > 120 then
    raise exception 'NOTE_TOO_LONG';
  end if;

  select * into v_ticket
  from public.tickets t
  where t.id = p_ticket_id and t.workspace_id = v_ws
  for update;

  if not found then
    raise exception 'TICKET_NOT_FOUND';
  end if;

  if not (public.is_admin(v_ws) or v_ticket.created_by = v_uid) then
    raise exception 'NOT_ADMIN';
  end if;
  if v_ticket.status <> 'active' then
    raise exception 'TICKET_NOT_ACTIVE';
  end if;

  update public.tickets
  set customer_name = v_customer,
      note = v_note,
      updated_by = v_uid,
      updated_at = now()
  where id = v_ticket.id
  returning * into v_ticket;

  return v_ticket;
end;
$$;

-- archive_category: hanya admin; kategori sistem tidak bisa diarsipkan;
-- kategori aktif terakhir per jenis tidak bisa diarsipkan.
create or replace function public.archive_category(p_category_id uuid)
returns public.categories
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_ws uuid := public.current_workspace_id();
  v_cat public.categories;
  v_active_count bigint;
begin
  if v_ws is null then
    raise exception 'NOT_MEMBER';
  end if;
  if not public.is_admin(v_ws) then
    raise exception 'NOT_ADMIN';
  end if;
  if p_category_id is null then
    raise exception 'CATEGORY_NOT_FOUND';
  end if;

  select * into v_cat
  from public.categories c
  where c.id = p_category_id and c.workspace_id = v_ws
  for update;

  if not found then
    raise exception 'CATEGORY_NOT_FOUND';
  end if;
  if v_cat.is_system then
    raise exception 'SYSTEM_CATEGORY_IMMUTABLE';
  end if;
  if v_cat.archived_at is not null then
    return v_cat;  -- idempotent
  end if;

  select count(*) into v_active_count
  from public.categories c
  where c.workspace_id = v_ws
    and c.type = v_cat.type
    and c.archived_at is null
    and c.id <> v_cat.id;

  if v_active_count < 1 then
    raise exception 'LAST_ACTIVE_CATEGORY';
  end if;

  update public.categories
  set archived_at = now()
  where id = v_cat.id
  returning * into v_cat;

  return v_cat;
end;
$$;

-- complete_password_change: setelah updateUser password, bersihkan flag.
create or replace function public.complete_password_change()
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_ws uuid;
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;
  v_ws := public.current_workspace_id();
  if v_ws is null then
    raise exception 'NOT_MEMBER';
  end if;
  update public.profiles
  set must_change_password = false,
      updated_at = now()
  where id = v_uid;
end;
$$;

-- update_display_name: ubah nama tampil sendiri.
create or replace function public.update_display_name(p_display_name text)
returns public.profiles
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_ws uuid;
  v_name text := trim(coalesce(p_display_name, ''));
  v_profile public.profiles;
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;
  v_ws := public.current_workspace_id();
  if v_ws is null then
    raise exception 'NOT_MEMBER';
  end if;
  if length(v_name) < 1 or length(v_name) > 60 then
    raise exception 'DISPLAY_NAME_INVALID';
  end if;

  update public.profiles
  set display_name = v_name,
      updated_at = now()
  where id = v_uid
  returning * into v_profile;

  return v_profile;
end;
$$;
