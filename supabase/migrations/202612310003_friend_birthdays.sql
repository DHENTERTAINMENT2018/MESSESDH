-- Optional birthday (day + month only, no year) on profiles, and "it's their birthday" for friends.
alter table public.profile_details add column if not exists birthday_day smallint check (birthday_day between 1 and 31);
alter table public.profile_details add column if not exists birthday_month smallint check (birthday_month between 1 and 12);
grant select(birthday_day,birthday_month), insert(birthday_day,birthday_month), update(birthday_day,birthday_month) on public.profile_details to authenticated;

create or replace function public.get_friend_birthdays_today()
returns table(id uuid) language sql stable security definer set search_path to 'pg_catalog','public' as $$
  select d.user_id from public.profile_details d
  join public.friendships f on f.status='accepted'
   and ((f.requester_id=(select auth.uid()) and f.addressee_id=d.user_id) or (f.addressee_id=(select auth.uid()) and f.requester_id=d.user_id))
  where d.birthday_day = extract(day from (now() at time zone 'Europe/London'))
    and d.birthday_month = extract(month from (now() at time zone 'Europe/London'))
$$;
revoke all on function public.get_friend_birthdays_today() from public, anon;
grant execute on function public.get_friend_birthdays_today() to authenticated;
