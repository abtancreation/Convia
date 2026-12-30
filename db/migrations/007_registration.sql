-- What the holder told the organizer at checkout: {"phone": ..., "gender": ..., "answers": {"question": "answer"}}
alter table tickets add column details jsonb not null default '{}';
