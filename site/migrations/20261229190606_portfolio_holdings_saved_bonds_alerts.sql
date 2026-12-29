-- What a signed-in visitor chooses to keep. Every table: only its owner can read or change a row, and rows go with the account.

create table public.holdings (
  id           bigint generated always as identity primary key,
  owner_id     text not null default auth.uid() references auth."user"(id) on delete cascade,
  code         text not null check (code ~ '^[A-Z0-9&_.-]{1,40}$'),        -- the ISIN, or the trading symbol when the file had none
  name         text not null check (char_length(name) between 1 and 160),
  units        numeric(20, 4) not null check (units > 0),
  avg_price    numeric(20, 4) check (avg_price >= 0),
  last_price   numeric(20, 4) check (last_price >= 0),                      -- from the broker's file, for things Aureus has no price for
  matures      date,                                                        -- typed in by the owner, when only the year is published
  updated_at   timestamptz not null default now(),
  unique (owner_id, code)
);

create table public.saved_bonds (
  owner_id     text not null default auth.uid() references auth."user"(id) on delete cascade,
  isin         text not null check (isin ~ '^[A-Z0-9]{12}$'),
  created_at   timestamptz not null default now(),
  primary key (owner_id, isin)
);

create table public.alerts (
  id           bigint generated always as identity primary key,
  owner_id     text not null default auth.uid() references auth."user"(id) on delete cascade,
  what         text not null check (what in ('yield10y', 'gold', 'bond')),
  isin         text check (isin ~ '^[A-Z0-9]{12}$'),
  direction    text not null check (direction in ('above', 'below')),
  level        numeric(14, 4) not null check (level > 0),
  lang         text not null default 'en' check (lang in ('en', 'hi')),
  sent_at      timestamptz,                                                 -- set once the email has gone; an alert is sent once
  created_at   timestamptz not null default now(),
  check ((what = 'bond') = (isin is not null))
);
create index alerts_owner_idx on public.alerts (owner_id);

alter table public.holdings enable row level security;
alter table public.saved_bonds enable row level security;
alter table public.alerts enable row level security;

create policy "holdings_select_own" on public.holdings for select to authenticated using ((select auth.uid()) = owner_id);
create policy "holdings_insert_own" on public.holdings for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy "holdings_update_own" on public.holdings for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy "holdings_delete_own" on public.holdings for delete to authenticated using ((select auth.uid()) = owner_id);

create policy "saved_select_own" on public.saved_bonds for select to authenticated using ((select auth.uid()) = owner_id);
create policy "saved_insert_own" on public.saved_bonds for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy "saved_delete_own" on public.saved_bonds for delete to authenticated using ((select auth.uid()) = owner_id);

create policy "alerts_select_own" on public.alerts for select to authenticated using ((select auth.uid()) = owner_id);
create policy "alerts_insert_own" on public.alerts for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy "alerts_delete_own" on public.alerts for delete to authenticated using ((select auth.uid()) = owner_id);

grant select, insert, update, delete on public.holdings to authenticated;
grant select, insert, delete on public.saved_bonds to authenticated;
grant select, insert, delete on public.alerts to authenticated;
-- the daily email job
grant select, update on public.alerts to service_role;

-- One account can't fill the database: at most this many rows each. Counts only the caller's own rows.
create function public.cap_rows() returns trigger language plpgsql set search_path = '' as $$
declare n bigint;
begin
  execute format('select count(*) from public.%I where owner_id = $1', tg_table_name) into n using auth.uid();
  if n > tg_argv[0]::bigint then
    raise exception 'too many rows' using errcode = '54000';
  end if;
  return null;
end $$;
revoke execute on function public.cap_rows() from public, anon, authenticated;
create trigger holdings_cap after insert on public.holdings for each statement execute function public.cap_rows('500');
create trigger saved_cap after insert on public.saved_bonds for each statement execute function public.cap_rows('200');
create trigger alerts_cap after insert on public.alerts for each statement execute function public.cap_rows('20');
