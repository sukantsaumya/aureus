-- How many questions the AI helper has answered, for everyone together, so its limits hold across restarts and server copies.
-- Totals only: nothing about who asked. Only the site's own server can read or change it.
create table public.usage (
  kind       text primary key,
  minute     timestamptz not null,
  in_minute  integer not null,
  day        date not null,        -- UTC
  in_day     integer not null
);
alter table public.usage enable row level security; -- and no policy: visitors get nothing
revoke all on public.usage from public, anon, authenticated;
grant select, insert, update on public.usage to service_role;

-- Counts one use and answers true, or answers false when the minute or the day is full. One statement, so two can't share a slot.
create function public.take_slot(what text, per_minute integer, per_day integer) returns boolean language plpgsql set search_path = '' as $$
begin
  if least(per_minute, per_day) < 1 then return false; end if;
  insert into public.usage as u (kind, minute, in_minute, day, in_day)
    values (what, date_trunc('minute', now()), 1, (now() at time zone 'utc')::date, 1)
  on conflict (kind) do update set
    minute = excluded.minute, in_minute = case when u.minute = excluded.minute then u.in_minute + 1 else 1 end,
    day = excluded.day, in_day = case when u.day = excluded.day then u.in_day + 1 else 1 end
  where (u.minute <> excluded.minute or u.in_minute < per_minute) and (u.day <> excluded.day or u.in_day < per_day);
  return found;
end $$;
revoke execute on function public.take_slot(text, integer, integer) from public, anon, authenticated;
grant execute on function public.take_slot(text, integer, integer) to service_role;
