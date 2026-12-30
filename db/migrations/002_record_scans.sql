-- Takes a batch of scans from one phone and answers each one. Everything happens in one trip to
-- the database, so a busy door costs one short transaction per batch.
create function record_scans(p_device uuid, p_event uuid, p_entry uuid, p_scans jsonb)
returns table (scan_id uuid, ticket_id text, result text, holder text, ticket_type text, inside_since timestamptz, inside_at text)
language plpgsql as $$
#variable_conflict use_column
declare
  entry entry_points%rowtype;
  limited boolean;
  scan record;
  found_ticket record;
  answer text;
begin
  select * into entry from entry_points where id = p_entry and event_id = p_event;
  if not found then raise exception 'unknown entry point'; end if;
  limited := exists (select 1 from entry_point_types where entry_point_id = p_entry);

  -- Always in ticket order, so two doors sending overlapping batches can't lock each other out.
  for scan in
    select s.id, upper(s.ticket) as ticket, coalesce(s.genuine, false) as genuine, coalesce(s.typed, false) as typed,
           coalesce(s.offline, false) as offline, least(s.at, clock_timestamp()) as at
    from jsonb_to_recordset(p_scans) as s(id uuid, ticket text, genuine boolean, typed boolean, offline boolean, at timestamptz)
    order by upper(s.ticket), s.at, s.id
  loop
    select s.result into answer from scans s where s.id = scan.id;
    if not found then
      select t.id, t.status, t.ticket_type_id into found_ticket from tickets t where t.id = scan.ticket and t.event_id = p_event;
      if not found or not scan.genuine then
        answer := 'not_found';
      elsif found_ticket.status <> 'valid' then
        answer := 'void';
      elsif limited and not exists (select 1 from entry_point_types e where e.entry_point_id = p_entry and e.ticket_type_id = found_ticket.ticket_type_id) then
        answer := 'wrong_entry';
      elsif (entry.status <> 'active' and scan.at >= entry.changed_at) or scan.at >= entry.closes_at then
        answer := 'closed';
      else
        insert into admissions (ticket_id, event_id, entry_point_id, scan_id, scanned_at)
        values (scan.ticket, p_event, p_entry, scan.id, scan.at)
        on conflict do nothing;
        -- A row with this scan's own id means the first try worked but its reply was lost.
        answer := case when exists (select 1 from admissions a where a.ticket_id = scan.ticket and a.scan_id = scan.id) then 'admitted' else 'already_in' end;
      end if;
      insert into scans (id, event_id, entry_point_id, device_id, ticket_id, typed, offline, result, scanned_at)
      values (scan.id, p_event, p_entry, p_device, left(scan.ticket, 40), scan.typed, scan.offline, answer, scan.at)
      on conflict (id) do nothing;
      if not found then
        select s.result into answer from scans s where s.id = scan.id;
      end if;
    end if;

    return query
      select scan.id, scan.ticket, answer, t.holder_name, y.name, a.scanned_at, e.name
      from (select 1) one
      left join tickets t on t.id = scan.ticket and t.event_id = p_event and scan.genuine
      left join ticket_types y on y.id = t.ticket_type_id
      left join admissions a on a.ticket_id = t.id
      left join entry_points e on e.id = a.entry_point_id;
  end loop;
end $$;
