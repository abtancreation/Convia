-- Which version of the terms an organizer agreed to, kept with the thing they agreed to it for.
alter table events add column terms_version text;
-- Set when money was withdrawn before the event ended, with a promise to pay it back if the event is cancelled.
alter table payouts add column terms_version text;
