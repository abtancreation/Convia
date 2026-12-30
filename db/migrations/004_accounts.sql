-- Someone signing up. The account is made only when the code from the email is typed in the same
-- browser that asked for it, so nobody can set a password on an address that isn't theirs.
create table signups (
  key_hash bytea primary key,
  email text not null check (email = lower(email)),
  name text not null,
  password_hash text not null,
  -- Null when the address already has an account: they get an email saying so, not a code.
  code_hash bytea,
  tries int not null default 0,
  expires_at timestamptz not null
);

create table password_resets (
  key_hash bytea primary key,
  user_id uuid not null references users on delete cascade,
  expires_at timestamptz not null
);

-- How often something was tried, for slowing down guessing and spam.
create table attempts (
  key text primary key,
  count int not null,
  resets_at timestamptz not null
);
create index on attempts (resets_at);

-- Pictures people upload. Small, and served through the CDN, so each is read from here about once.
create table images (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users on delete set null,
  type text not null check (type in ('image/jpeg', 'image/png', 'image/webp')),
  bytes bytea not null check (octet_length(bytes) <= 2000000),
  created_at timestamptz not null default now()
);

alter table users add column photo_id uuid references images on delete set null;
