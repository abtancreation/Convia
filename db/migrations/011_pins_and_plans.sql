-- A short code only the person knows, asked for before money or bank details move.
alter table users
  add column payout_pin_hash text,
  add column payout_pin_tries int not null default 0;

-- The emailed code that lets someone create or change their PIN.
create table pin_checks (
  user_id uuid primary key references users on delete cascade,
  code_hash bytea not null,
  tries int not null default 0,
  expires_at timestamptz not null
);

alter table organizations
  add column plan text not null default 'free' check (plan in ('free', 'pro', 'business')),
  -- When a paid plan ends. Empty means it doesn't.
  add column plan_until timestamptz,
  -- The end date people were last warned about.
  add column plan_warned timestamptz;

create table plan_payments (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  organization_id uuid not null references organizations,
  user_id uuid references users on delete set null,
  plan text not null check (plan in ('pro', 'business')),
  amount bigint not null check (amount > 0),
  status text not null default 'pending' check (status in ('pending', 'paid')),
  until timestamptz,
  created_at timestamptz not null default now(),
  paid_at timestamptz
);
create index on plan_payments (organization_id, created_at desc);
