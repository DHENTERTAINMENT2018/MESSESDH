-- Lets a named staff member use chosen admin tools from their own chat page, without the
-- separate admin password. They must still hold the permission through their role, so taking
-- the role away (or a ban) switches this off too. Only the database owner can edit the list.
create table if not exists private.quick_admin(
 user_id uuid primary key references auth.users(id) on delete cascade,
 permissions text[] not null check(permissions <@ array['reports','streaks']::text[])
);
alter table private.quick_admin enable row level security;
revoke all on private.quick_admin from public,anon,authenticated;

create or replace function private.can(p_perm text) returns boolean language sql stable security definer set search_path to '' as $$
 select private.is_account_active()
  and private.permissions_of(auth.uid()) && array['owner',p_perm]
  and (exists(select 1 from private.admin_panel_sessions s where s.user_id=auth.uid() and s.auth_session_id=nullif(auth.jwt()->>'session_id','')::uuid and s.expires_at>now())
   or exists(select 1 from private.quick_admin q where q.user_id=auth.uid() and p_perm=any(q.permissions))) $$;

create or replace function public.my_quick_admin() returns text[] language sql stable security definer set search_path to '' as $$
 select coalesce((select array(select p from unnest(q.permissions) p where private.permissions_of(q.user_id) && array['owner',p])
  from private.quick_admin q where q.user_id=auth.uid() and private.is_account_active()),'{}'::text[]) $$;
revoke all on function public.my_quick_admin() from public,anon;
grant execute on function public.my_quick_admin() to authenticated;

insert into private.quick_admin(user_id,permissions)
 select id,array['reports','streaks'] from public.profiles where username='museaiaddme'
 on conflict(user_id) do update set permissions=excluded.permissions;
