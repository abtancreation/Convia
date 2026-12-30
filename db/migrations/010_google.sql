-- Google's own number for the account. The email there can change; this can't.
alter table users add column google_id text unique;
