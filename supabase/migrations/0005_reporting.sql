-- 0005_reporting.sql
-- Fungsi laporan security definer + member check. Workspace diturunkan dari membership
-- auth.uid() (current_workspace_id()); TIDAK ada p_workspace_id. Frontend memakai
-- get_balance(), get_period_summary(from,to), get_daily_report(from,to),
-- get_monthly_report(year), get_category_report(from,to), get_ticket_report(from,to).
-- Hanya transaksi non-void yang dihitung. Tanggal bisnis Asia/Jakarta. Nominal integer rupiah.

-- ---------------------------------------------------------------------------
-- get_balance : opening_balance, total_in, total_out, balance
-- Saldo kas = opening_balance + total masuk - total keluar seluruh waktu.
-- ---------------------------------------------------------------------------
create or replace function public.get_balance()
returns table (
  opening_balance bigint,
  total_in bigint,
  total_out bigint,
  balance bigint
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_ws uuid := public.current_workspace_id();
  v_open bigint;
  v_in bigint;
  v_out bigint;
begin
  if v_ws is null then
    raise exception 'NOT_MEMBER';
  end if;
  if not public.is_member(v_ws) then
    raise exception 'NOT_MEMBER';
  end if;

  select coalesce(s.opening_balance, 0) into v_open
  from public.settings s
  where s.workspace_id = v_ws;
  v_open := coalesce(v_open, 0);

  select
    coalesce(sum(t.amount) filter (where t.type = 'in'), 0),
    coalesce(sum(t.amount) filter (where t.type = 'out'), 0)
  into v_in, v_out
  from public.transactions t
  where t.workspace_id = v_ws
    and t.voided_at is null;

  return query select v_open, v_in, v_out, v_open + v_in - v_out;
end;
$$;

-- ---------------------------------------------------------------------------
-- get_period_summary(p_from, p_to) : total_in, total_out, profit, ticket_revenue, ticket_count
-- ---------------------------------------------------------------------------
create or replace function public.get_period_summary(p_from date, p_to date)
returns table (
  total_in bigint,
  total_out bigint,
  profit bigint,
  ticket_revenue bigint,
  ticket_count bigint
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_ws uuid := public.current_workspace_id();
begin
  if v_ws is null then
    raise exception 'NOT_MEMBER';
  end if;
  if not public.is_member(v_ws) then
    raise exception 'NOT_MEMBER';
  end if;

  return query
  select
    coalesce(sum(t.amount) filter (where t.type = 'in'), 0)::bigint,
    coalesce(sum(t.amount) filter (where t.type = 'out'), 0)::bigint,
    (coalesce(sum(t.amount) filter (where t.type = 'in'), 0)
      - coalesce(sum(t.amount) filter (where t.type = 'out'), 0))::bigint,
    coalesce(sum(t.amount) filter (where t.type = 'in' and t.ticket_id is not null), 0)::bigint,
    coalesce(count(*) filter (where t.type = 'in' and t.ticket_id is not null), 0)::bigint
  from public.transactions t
  where t.workspace_id = v_ws
    and t.voided_at is null
    and t.date >= p_from
    and t.date <= p_to;
end;
$$;

-- ---------------------------------------------------------------------------
-- get_daily_report(p_from, p_to) :
-- date, ticket_revenue, warung_revenue, other_revenue, total_in, total_out, profit, ticket_count
-- Satu baris per tanggal dalam rentang (termasuk tanggal kosong).
-- ---------------------------------------------------------------------------
create or replace function public.get_daily_report(p_from date, p_to date)
returns table (
  date date,
  ticket_revenue bigint,
  warung_revenue bigint,
  other_revenue bigint,
  total_in bigint,
  total_out bigint,
  profit bigint,
  ticket_count bigint
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_ws uuid := public.current_workspace_id();
begin
  if v_ws is null then
    raise exception 'NOT_MEMBER';
  end if;
  if not public.is_member(v_ws) then
    raise exception 'NOT_MEMBER';
  end if;

  return query
  with days as (
    select generate_series(p_from, p_to, interval '1 day')::date as day
  ),
  agg as (
    select
      t.date as day,
      coalesce(sum(t.amount) filter (where t.type = 'in'), 0)::bigint as total_in,
      coalesce(sum(t.amount) filter (where t.type = 'out'), 0)::bigint as total_out,
      coalesce(sum(t.amount) filter (where t.type = 'in' and t.ticket_id is not null), 0)::bigint as ticket_revenue,
      coalesce(sum(t.amount) filter (
        where t.type = 'in' and t.ticket_id is null
          and exists (
            select 1 from public.categories c
            where c.id = t.category_id and c.code = 'warung_sale'
          )
      ), 0)::bigint as warung_revenue,
      coalesce(count(*) filter (where t.type = 'in' and t.ticket_id is not null), 0)::bigint as ticket_count
    from public.transactions t
    where t.workspace_id = v_ws
      and t.voided_at is null
      and t.date >= p_from
      and t.date <= p_to
    group by t.date
  )
  select
    d.day,
    coalesce(a.ticket_revenue, 0)::bigint,
    coalesce(a.warung_revenue, 0)::bigint,
    (coalesce(a.total_in, 0) - coalesce(a.ticket_revenue, 0) - coalesce(a.warung_revenue, 0))::bigint,
    coalesce(a.total_in, 0)::bigint,
    coalesce(a.total_out, 0)::bigint,
    (coalesce(a.total_in, 0) - coalesce(a.total_out, 0))::bigint,
    coalesce(a.ticket_count, 0)::bigint
  from days d
  left join agg a on a.day = d.day
  order by d.day;
end;
$$;

-- ---------------------------------------------------------------------------
-- get_monthly_report(p_year) :
-- month, total_in, total_out, profit, ticket_count, avg_ticket
-- Satu baris per bulan 1..12. avg_ticket integer rupiah (round).
-- ---------------------------------------------------------------------------
create or replace function public.get_monthly_report(p_year int)
returns table (
  month int,
  total_in bigint,
  total_out bigint,
  profit bigint,
  ticket_count bigint,
  avg_ticket bigint
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_ws uuid := public.current_workspace_id();
  v_start date;
  v_end date;
begin
  if v_ws is null then
    raise exception 'NOT_MEMBER';
  end if;
  if not public.is_member(v_ws) then
    raise exception 'NOT_MEMBER';
  end if;

  v_start := make_date(p_year, 1, 1);
  v_end := make_date(p_year + 1, 1, 1);

  return query
  with months as (
    select generate_series(1, 12) as month
  ),
  agg as (
    select
      extract(month from t.date)::int as month,
      coalesce(sum(t.amount) filter (where t.type = 'in'), 0)::bigint as total_in,
      coalesce(sum(t.amount) filter (where t.type = 'out'), 0)::bigint as total_out,
      coalesce(sum(t.amount) filter (where t.type = 'in' and t.ticket_id is not null), 0)::bigint as ticket_revenue,
      coalesce(count(*) filter (where t.type = 'in' and t.ticket_id is not null), 0)::bigint as ticket_count
    from public.transactions t
    where t.workspace_id = v_ws
      and t.voided_at is null
      and t.date >= v_start
      and t.date < v_end
    group by extract(month from t.date)
  )
  select
    m.month,
    coalesce(a.total_in, 0)::bigint,
    coalesce(a.total_out, 0)::bigint,
    (coalesce(a.total_in, 0) - coalesce(a.total_out, 0))::bigint,
    coalesce(a.ticket_count, 0)::bigint,
    case
      when coalesce(a.ticket_count, 0) > 0
        then round(coalesce(a.ticket_revenue, 0)::numeric / a.ticket_count)::bigint
      else 0::bigint
    end
  from months m
  left join agg a on a.month = m.month
  order by m.month;
end;
$$;

-- ---------------------------------------------------------------------------
-- get_category_report(p_from, p_to) :
-- category_id, category_code, category_name, type, total_amount, transaction_count
-- per kategori non-void dalam rentang. Nominal integer rupiah.
-- ---------------------------------------------------------------------------
create or replace function public.get_category_report(p_from date, p_to date)
returns table (
  category_id uuid,
  category_code text,
  category_name text,
  type text,
  total_amount bigint,
  transaction_count bigint
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_ws uuid := public.current_workspace_id();
begin
  if v_ws is null then
    raise exception 'NOT_MEMBER';
  end if;
  if not public.is_member(v_ws) then
    raise exception 'NOT_MEMBER';
  end if;

  return query
  select
    c.id,
    c.code,
    c.name,
    c.type,
    coalesce(sum(t.amount), 0)::bigint,
    count(t.id)::bigint
  from public.transactions t
  join public.categories c on c.id = t.category_id and c.workspace_id = t.workspace_id
  where t.workspace_id = v_ws
    and t.voided_at is null
    and t.date >= p_from
    and t.date <= p_to
  group by c.id, c.code, c.name, c.type
  order by c.type, coalesce(sum(t.amount), 0)::bigint desc, c.name;
end;
$$;

-- ---------------------------------------------------------------------------
-- get_ticket_report(p_from, p_to) : riwayat tiket dalam rentang (tanggal masuk, Asia/Jakarta)
-- Kode;Tempat;Pelanggan;Masuk;Keluar;Durasi;Tarif;Total;Status;Petugas + konteks.
-- ---------------------------------------------------------------------------
create or replace function public.get_ticket_report(p_from date, p_to date)
returns table (
  ticket_id uuid,
  code text,
  spot_number int,
  customer_name text,
  entered_at timestamptz,
  exited_at timestamptz,
  duration_minutes int,
  billable_hours int,
  rate_per_hour bigint,
  total_amount bigint,
  status text,
  created_by uuid,
  created_by_name text,
  note text,
  cancel_reason text
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_ws uuid := public.current_workspace_id();
begin
  if v_ws is null then
    raise exception 'NOT_MEMBER';
  end if;
  if not public.is_member(v_ws) then
    raise exception 'NOT_MEMBER';
  end if;

  return query
  select
    t.id,
    t.code,
    s.number,
    t.customer_name,
    t.entered_at,
    t.exited_at,
    t.duration_minutes,
    t.billable_hours,
    t.rate_per_hour,
    t.total_amount,
    t.status,
    t.created_by,
    p.display_name,
    t.note,
    t.cancel_reason
  from public.tickets t
  join public.spots s on s.id = t.spot_id and s.workspace_id = t.workspace_id
  left join public.profiles p on p.id = t.created_by
  where t.workspace_id = v_ws
    and (t.entered_at at time zone 'Asia/Jakarta')::date >= p_from
    and (t.entered_at at time zone 'Asia/Jakarta')::date <= p_to
  order by t.entered_at desc;
end;
$$;
