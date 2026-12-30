-- Which events someone can open. Null means all of them.
alter table members add column event_ids uuid[];

create table team_invites (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations on delete cascade,
  email text not null check (email = lower(email)),
  role text not null check (role in ('admin', 'manager', 'finance', 'door')),
  event_ids uuid[],
  key_hash bytea not null unique,
  invited_by uuid references users on delete set null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  unique (organization_id, email)
);
