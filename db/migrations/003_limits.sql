-- No request may hold the database for long. The door's change feed also relies on this:
-- it looks back 20 seconds, which is longer than any scan can take to be saved.
alter role current_user set statement_timeout = '10s';
alter role current_user set idle_in_transaction_session_timeout = '15s';
