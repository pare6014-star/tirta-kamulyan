-- 0002_tables.sql
-- Skema data Tirta Kamulyan. Semua nominal integer rupiah (bigint), tanpa float.
-- Batas nominal: 1 .. 999.999.999.999 (seperti spesifikasi). RLS diaktifkan di 0004_rls.sql.

-- ---------------------------------------------------------------------------
-- workspaces
-- ---------------------------------------------------------------------------
create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- profiles (1:1 dengan auth.users)
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete restrict,
  username text not null,
  display_name text not null,
  must_change_password boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_username_format check (username ~ '^[a-z0-9._-]{3,24}$'),
  constraint profiles_display_name_len check (length(display_name) between 1 and 60)
);

create unique index profiles_username_lower_idx
  on public.profiles (lower(username));

-- ---------------------------------------------------------------------------
-- workspace_members
-- ---------------------------------------------------------------------------
create table public.workspace_members (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null,
  role text not null default 'staff' check (role in ('admin', 'staff')),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  primary key (workspace_id, user_id),
  constraint workspace_members_user_id_fkey
    foreign key (user_id) references public.profiles(id) on delete restrict
);

create index workspace_members_user_idx on public.workspace_members (user_id);

-- ---------------------------------------------------------------------------
-- settings
-- ---------------------------------------------------------------------------
create table public.settings (
  workspace_id uuid primary key references public.workspaces(id) on delete cascade,
  business_name text not null default 'Tirta Kamulyan',
  opening_balance bigint not null default 0
    check (opening_balance between 0 and 999999999999),
  hourly_rate bigint not null default 25000
    check (hourly_rate between 1 and 999999999999),
  timezone text not null default 'Asia/Jakarta',
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- categories
-- ---------------------------------------------------------------------------
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  code text,
  name text not null,
  type text not null check (type in ('in', 'out')),
  is_system boolean not null default false,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  unique (id, workspace_id),
  unique (workspace_id, code)
);

create index categories_workspace_type_idx
  on public.categories (workspace_id, type)
  where archived_at is null;

-- ---------------------------------------------------------------------------
-- spots (100 tempat per workspace, nomor 1..100, walk-in tanpa booking)
-- ---------------------------------------------------------------------------
create table public.spots (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  number int not null check (number between 1 and 100),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (id, workspace_id),
  unique (workspace_id, number)
);

-- ---------------------------------------------------------------------------
-- tickets
-- ---------------------------------------------------------------------------
create table public.tickets (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  spot_id uuid not null,
  code text not null,
  customer_name text not null default '' check (length(customer_name) <= 60),
  rate_per_hour bigint not null check (rate_per_hour between 1 and 999999999999),
  status text not null default 'active'
    check (status in ('active', 'completed', 'cancelled')),
  entered_at timestamptz not null default now(),
  exited_at timestamptz,
  duration_minutes int check (duration_minutes >= 0),
  billable_hours int check (billable_hours >= 1),
  total_amount bigint check (total_amount between 1 and 999999999999),
  note text not null default '' check (length(note) <= 120),
  created_by uuid not null references public.profiles(id),
  updated_by uuid not null references public.profiles(id),
  cancelled_by uuid references public.profiles(id),
  cancelled_at timestamptz,
  cancel_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, workspace_id),
  unique (workspace_id, code),
  constraint tickets_spot_id_workspace_id_fkey
    foreign key (spot_id, workspace_id)
    references public.spots(id, workspace_id)
);

-- Maksimal satu tiket aktif per tempat.
create unique index one_active_ticket_per_spot
  on public.tickets (workspace_id, spot_id)
  where status = 'active';

create index tickets_by_entered_at
  on public.tickets (workspace_id, entered_at desc);

create index tickets_by_status
  on public.tickets (workspace_id, status);

-- ---------------------------------------------------------------------------
-- ticket_code_seq : format T-YYYYMMDD-0001, global, tanggal Asia/Jakarta
-- ---------------------------------------------------------------------------
create sequence public.ticket_code_seq;

-- ---------------------------------------------------------------------------
-- transactions
-- ---------------------------------------------------------------------------
create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  type text not null check (type in ('in', 'out')),
  amount bigint not null check (amount between 1 and 999999999999),
  category_id uuid not null,
  date date not null,
  note text not null default '' check (length(note) <= 120),
  ticket_id uuid,
  created_by uuid not null,
  updated_by uuid not null,
  voided_at timestamptz,
  voided_by uuid,
  void_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint transactions_category_id_workspace_id_fkey
    foreign key (category_id, workspace_id)
    references public.categories(id, workspace_id),
  constraint transactions_ticket_id_workspace_id_fkey
    foreign key (ticket_id, workspace_id)
    references public.tickets(id, workspace_id),
  constraint transactions_created_by_fkey
    foreign key (created_by) references public.profiles(id),
  constraint transactions_updated_by_fkey
    foreign key (updated_by) references public.profiles(id),
  constraint transactions_voided_by_fkey
    foreign key (voided_by) references public.profiles(id)
);

-- Satu pendapatan tiket per tiket.
create unique index one_income_per_ticket
  on public.transactions (ticket_id)
  where ticket_id is not null;

create index transactions_by_date
  on public.transactions (workspace_id, date desc);

create index transactions_by_creator
  on public.transactions (workspace_id, created_by);

create index transactions_by_category
  on public.transactions (workspace_id, category_id);

-- ---------------------------------------------------------------------------
-- transaction_audit
-- ---------------------------------------------------------------------------
create table public.transaction_audit (
  id bigint generated always as identity primary key,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  transaction_id uuid not null,
  action text not null check (action in ('insert', 'update', 'void')),
  actor_id uuid not null,
  before_data jsonb,
  after_data jsonb,
  created_at timestamptz not null default now(),
  constraint transaction_audit_transaction_id_fkey
    foreign key (transaction_id) references public.transactions(id) on delete restrict,
  constraint transaction_audit_actor_id_fkey
    foreign key (actor_id) references public.profiles(id)
);

create index transaction_audit_by_transaction
  on public.transaction_audit (transaction_id, created_at desc);
