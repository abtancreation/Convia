alter table events
  -- Messages the organizer has switched off.
  add column muted jsonb not null default '[]',
  add column reminded_at timestamptz,
  add column sold_mailed_at timestamptz,
  -- What ticket holders last heard, while a change waits a few minutes to be sent.
  add column announced jsonb;

create table guest_invites (
  event_id uuid not null references events,
  email text not null check (email = lower(email)),
  -- For the link that stops more emails. It says nothing about who it belongs to.
  key text not null unique default gen_random_uuid()::text,
  batch uuid not null,
  -- Bought a ticket from this organizer before.
  past boolean not null default false,
  invited_by uuid references users on delete set null,
  created_at timestamptz not null default now(),
  primary key (event_id, email)
);
create index on guest_invites (batch, email);

-- People who asked not to be invited by an organizer again. Tickets and changes still reach them.
create table mail_optouts (
  organization_id uuid not null references organizations on delete cascade,
  email text not null check (email = lower(email)),
  created_at timestamptz not null default now(),
  primary key (organization_id, email)
);
