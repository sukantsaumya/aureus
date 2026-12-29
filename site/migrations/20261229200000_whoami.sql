-- Lets the site's own server check a visitor's sign-in: the database verifies the token and says whose it is.
create function public.whoami() returns text language sql stable set search_path = '' as $$ select auth.uid() $$;
revoke execute on function public.whoami() from public, anon;
grant execute on function public.whoami() to authenticated;
