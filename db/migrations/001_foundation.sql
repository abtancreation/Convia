-- Money is always whole kobo in bigint columns. Times are timestamptz.
-- Rules that must never break (no overselling, one entry per ticket, no payout above the
-- balance) are held by the database itself, not only by the code that calls it.

create table users (
  id uuid primary key default gen_random_uuid(),
  email text not null check (email = lower(email)),
  name text not null,
  phone text,
  password_hash text,
  email_verified_at timestamptz,
  created_at timestamptz not null default now(),
  unique (email)
);

create table sessions (
  token_hash bytea primary key,
  user_id uuid not null references users on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index on sessions (user_id);

create table organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);

create table members (
  organization_id uuid not null references organizations on delete cascade,
  user_id uuid not null references users on delete cascade,
  role text not null check (role in ('owner', 'admin', 'manager', 'finance', 'door')),
  primary key (organization_id, user_id)
);
create index on members (user_id);

create table events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations,
  slug text not null unique,
  title text not null,
  -- Text and pictures the pages show; nothing here is used for money or entry.
  details jsonb not null default '{}',
  starts_at timestamptz not null,
  ends_at timestamptz not null check (ends_at > starts_at),
  status text not null default 'draft' check (status in ('draft', 'published', 'cancelled')),
  visibility text not null default 'public' check (visibility in ('public', 'private')),
  sales_paused boolean not null default false,
  cancelled_at timestamptz,
  cancel_reason text,
  created_at timestamptz not null default now()
);
create index on events (organization_id);
create index on events (starts_at) where status = 'published' and visibility = 'public';

create table ticket_types (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references events,
  name text not null,
  -- Whole naira only, so the website and the server always round the same way.
  price bigint not null check (price >= 0 and price % 100 = 0),
  total int not null check (total >= 0),
  -- held: in a checkout that has not been paid yet. sold: paid.
  held int not null default 0 check (held >= 0),
  sold int not null default 0 check (sold >= 0),
  sales_start timestamptz not null default now(),
  sales_end timestamptz not null,
  active boolean not null default true,
  per_person int check (per_person > 0),
  constraint no_overselling check (held + sold <= total),
  unique (event_id, name)
);

create table discounts (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references events,
  ticket_type_id uuid not null references ticket_types,
  code text not null check (code = upper(code)),
  percent_off int not null check (percent_off between 1 and 100),
  quantity int not null check (quantity > 0),
  used int not null default 0 check (used >= 0),
  starts_at timestamptz not null default now(),
  ends_at timestamptz not null,
  constraint discount_not_overused check (used <= quantity),
  unique (event_id, code)
);

create table orders (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  event_id uuid not null references events,
  ticket_type_id uuid not null references ticket_types,
  discount_id uuid references discounts,
  quantity int not null check (quantity between 1 and 10),
  buyer_name text not null,
  buyer_email text not null check (buyer_email = lower(buyer_email)),
  buyer_phone text,
  -- Who each ticket is for: [{"name": ..., "email": ...}]
  attendees jsonb not null,
  subtotal bigint not null,
  discount bigint not null default 0,
  fees bigint not null,
  total bigint not null check (total = subtotal - discount + fees and total >= 0),
  -- review: Paystack says something that doesn't match the order, so a person must look.
  -- refund_due: the money came after the tickets were gone or the event was cancelled.
  status text not null default 'pending' check (status in ('pending', 'paid', 'expired', 'review', 'refund_due', 'refunded')),
  checkout_url text,
  provider_id text,
  expires_at timestamptz not null,
  paid_at timestamptz,
  created_at timestamptz not null default now()
);
create index on orders (event_id, created_at desc);
create index on orders (expires_at) where status = 'pending';
create index on orders (event_id, buyer_email);

create table tickets (
  -- Printed on the ticket and typed at the door when a QR won't scan.
  id text primary key,
  event_id uuid not null references events,
  order_id uuid not null references orders,
  ticket_type_id uuid not null references ticket_types,
  holder_name text not null,
  holder_email text not null,
  -- After any discount, before the service fee. This is what a refund is worked out from.
  paid bigint not null check (paid >= 0),
  status text not null default 'valid' check (status in ('valid', 'void')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on tickets (event_id, updated_at);
create index on tickets (order_id);
create index on tickets (holder_email);

-- ---------------------------------------------------------------- the door

create table entry_points (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references events,
  name text not null,
  status text not null default 'active' check (status in ('active', 'paused', 'closed')),
  opened_at timestamptz not null default now(),
  closes_at timestamptz,
  -- When it was last paused or closed, so scans made before then still count.
  changed_at timestamptz not null default now(),
  unique (event_id, name)
);

-- No rows here means every ticket type may enter.
create table entry_point_types (
  entry_point_id uuid not null references entry_points on delete cascade,
  ticket_type_id uuid not null references ticket_types on delete cascade,
  primary key (entry_point_id, ticket_type_id)
);

-- One phone or scanner at one door. It never holds an organizer's login.
create table door_devices (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references events,
  entry_point_id uuid not null references entry_points on delete cascade,
  label text not null,
  pair_hash bytea unique,
  pair_expires_at timestamptz,
  token_hash bytea unique,
  last_seen_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);
create index on door_devices (event_id);

-- One row per person inside. The primary key is what makes a second entry impossible,
-- however many doors read the same ticket at the same moment.
create table admissions (
  ticket_id text primary key references tickets,
  event_id uuid not null references events,
  entry_point_id uuid not null references entry_points,
  scan_id uuid not null unique,
  scanned_at timestamptz not null,
  received_at timestamptz not null default clock_timestamp()
);
create index on admissions (event_id, received_at);

-- Every scan ever sent, good or bad. The id is made by the phone, so sending it twice is harmless.
create table scans (
  id uuid primary key,
  event_id uuid not null references events,
  entry_point_id uuid not null,
  device_id uuid not null,
  ticket_id text not null,
  typed boolean not null default false,
  -- The phone let them in by itself while it had no internet.
  offline boolean not null default false,
  result text not null check (result in ('admitted', 'already_in', 'not_found', 'void', 'wrong_entry', 'closed')),
  scanned_at timestamptz not null,
  received_at timestamptz not null default clock_timestamp()
);
create index on scans (event_id, received_at);

-- ---------------------------------------------------------------- money

create table bank_accounts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations,
  bank_name text not null,
  account_name text not null,
  -- Paystack keeps the full number. We only keep what people need to recognise it.
  last4 text not null check (last4 ~ '^[0-9]{4}$'),
  recipient_code text not null,
  removed_at timestamptz,
  created_at timestamptz not null default now()
);

create table payouts (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  event_id uuid not null references events,
  bank_account_id uuid not null references bank_accounts,
  requested_by uuid references users,
  amount bigint not null check (amount > 0),
  fee bigint not null check (fee >= 0 and fee < amount),
  status text not null default 'pending' check (status in ('pending', 'sending', 'paid', 'failed', 'cancelled')),
  reason text,
  created_at timestamptz not null default now(),
  settled_at timestamptz
);
create index on payouts (event_id, created_at desc);

create table refunds (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  order_id uuid not null unique references orders,
  event_id uuid not null references events,
  amount bigint not null check (amount > 0),
  status text not null default 'pending' check (status in ('pending', 'sending', 'done', 'failed')),
  provider_id text,
  reason text,
  created_at timestamptz not null default now(),
  settled_at timestamptz
);

-- The organizer's money. Rows are only ever added, and the balance is their sum.
create table ledger (
  id bigint generated always as identity primary key,
  event_id uuid not null references events,
  kind text not null check (kind in ('sale', 'refund', 'payout', 'payout_returned')),
  amount bigint not null,
  -- The order, refund or payout behind it. Together with kind it can only be written once.
  source_id uuid not null,
  created_at timestamptz not null default now(),
  constraint once_per_source unique (kind, source_id),
  constraint right_direction check ((kind in ('sale', 'payout_returned') and amount > 0) or (kind in ('refund', 'payout') and amount < 0))
);
create index on ledger (event_id);

create function keep_history() returns trigger language plpgsql as $$
begin
  raise exception '% rows are never changed or removed', tg_table_name;
end $$;
create trigger ledger_is_permanent before update or delete on ledger for each row execute function keep_history();
create trigger scans_are_permanent before update or delete on scans for each row execute function keep_history();

-- Everything Paystack tells us, saved before it is acted on.
create table payment_events (
  -- Hash of the exact message, so a repeat is recognised.
  id bytea primary key,
  type text not null,
  payload jsonb not null,
  received_at timestamptz not null default now(),
  done_at timestamptz,
  attempts int not null default 0,
  error text
);
create index on payment_events (received_at) where done_at is null;

-- Work to do after the reply: emails, refunds, transfers. Tried again until it succeeds.
create table jobs (
  id bigint generated always as identity primary key,
  kind text not null,
  -- The same job can't be added twice.
  key text not null unique,
  payload jsonb not null,
  run_at timestamptz not null default now(),
  attempts int not null default 0,
  locked_until timestamptz,
  done_at timestamptz,
  failed_at timestamptz,
  error text
);
create index on jobs (run_at) where done_at is null and failed_at is null;
