-- What organizers change after publishing.
alter table organizations add column payout_schedule text not null default 'manual' check (payout_schedule in ('manual', 'automatic'));
alter table ticket_types add column description text not null default '';

-- An entry point that people used is hidden, never erased, so the record of who came in where stays whole.
alter table entry_points
  add column description text not null default '',
  add column hours int check (hours between 1 and 72),
  add column removed_at timestamptz;
alter table entry_points drop constraint entry_points_event_id_name_key;
create unique index entry_points_name on entry_points (event_id, lower(name)) where removed_at is null;

-- Checked in by hand from the guest list: no entry point.
alter table admissions alter column entry_point_id drop not null;
-- Check-ins that were undone, so every door phone forgets them too.
create table undone_admissions (
  ticket_id text primary key references tickets,
  event_id uuid not null references events,
  at timestamptz not null default clock_timestamp()
);
create index on undone_admissions (event_id, at);

-- The link an organizer sends to the staff at one door. Each phone that opens it becomes its own device.
create table door_links (
  code_hash bytea primary key,
  event_id uuid not null references events,
  entry_point_id uuid not null references entry_points on delete cascade,
  label text not null,
  phones_left int not null check (phones_left >= 0),
  expires_at timestamptz not null
);
create index on door_links (entry_point_id);

-- Who changed what, newest shown first.
create table activity (
  id bigint generated always as identity primary key,
  event_id uuid not null references events,
  user_id uuid references users on delete set null,
  text text not null,
  detail text not null default '',
  at timestamptz not null default now()
);
create index on activity (event_id, id desc);

-- A bank account waiting for the emailed code. The account number itself is never kept.
create table bank_checks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users on delete cascade,
  organization_id uuid not null references organizations on delete cascade,
  replaces uuid references bank_accounts,
  bank_name text not null,
  account_name text not null,
  last4 text not null check (last4 ~ '^[0-9]{4}$'),
  recipient_code text not null,
  code_hash bytea not null,
  tries int not null default 0,
  expires_at timestamptz not null
);
