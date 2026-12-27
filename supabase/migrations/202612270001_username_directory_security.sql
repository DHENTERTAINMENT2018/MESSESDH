-- Username-based discovery, private email fields, signup throttling and RLS hardening.
alter table public.profiles add column if not exists username text;
update public.profiles set username = lower(split_part(email, '@', 1)) where username is null or btrim(username) = '';
create unique index if not exists profiles_username_lower_uidx on public.profiles (lower(username));
alter table public.profiles alter column username set not null;
alter table public.profiles add constraint profiles_username_format_check check (username ~ '^[a-z0-9_]{3,24}$');

create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = '' as $$
declare new_username text;
begin
 new_username := lower(coalesce(nullif(new.raw_user_meta_data ->> 'username', ''), split_part(new.email, '@', 1)));
 if new_username !~ '^[a-z0-9_]{3,24}$' then raise exception 'A valid username is required'; end if;
 insert into public.profiles(id,email,username,display_name) values(new.id,new.email,new_username,coalesce(nullif(new.raw_user_meta_data ->> 'display_name',''),new_username));
 return new;
end; $$;
revoke all on function public.handle_new_user() from public, anon, authenticated;

create or replace function public.protect_profile_fields() returns trigger language plpgsql set search_path = '' as $$
begin
 if coalesce((select auth.jwt() ->> 'role'),'') <> 'service_role' and (new.role is distinct from old.role or new.email is distinct from old.email or new.username is distinct from old.username) then
  raise exception 'Role, email and username are managed by account services';
 end if;
 return new;
end; $$;

create index if not exists conversations_user_b_idx on public.conversations(user_b);
create index if not exists messages_sender_id_idx on public.messages(sender_id);
revoke select on public.profiles from anon, authenticated;
grant select (id,username,display_name,role,public_key,created_at) on public.profiles to authenticated;

drop policy if exists "users can publish their public key" on public.profiles;
create policy "users can publish their public key" on public.profiles for update to authenticated using ((select auth.uid())=id) with check ((select auth.uid())=id);
drop policy if exists "users can read own private key backup" on public.private_keys;
create policy "users can read own private key backup" on public.private_keys for select to authenticated using ((select auth.uid())=user_id);
drop policy if exists "users can create own private key backup" on public.private_keys;
create policy "users can create own private key backup" on public.private_keys for insert to authenticated with check ((select auth.uid())=user_id);
drop policy if exists "users can update own private key backup" on public.private_keys;
create policy "users can update own private key backup" on public.private_keys for update to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
drop policy if exists "participants can view conversations" on public.conversations;
create policy "participants can view conversations" on public.conversations for select to authenticated using ((select auth.uid())=user_a or (select auth.uid())=user_b);
drop policy if exists "participants can create direct conversations" on public.conversations;
create policy "participants can create direct conversations" on public.conversations for insert to authenticated with check (((select auth.uid())=user_a or (select auth.uid())=user_b) and user_a<user_b);
drop policy if exists "participants can read messages" on public.messages;
create policy "participants can read messages" on public.messages for select to authenticated using (exists(select 1 from public.conversations c where c.id=conversation_id and (c.user_a=(select auth.uid()) or c.user_b=(select auth.uid()))));
drop policy if exists "participants can send as themselves" on public.messages;
create policy "participants can send as themselves" on public.messages for insert to authenticated with check (sender_id=(select auth.uid()) and exists(select 1 from public.conversations c where c.id=conversation_id and (c.user_a=(select auth.uid()) or c.user_b=(select auth.uid()))));

create table if not exists public.signup_attempts (id bigint generated always as identity primary key, ip_hash text not null, username text not null, attempted_at timestamptz not null default now());
create index if not exists signup_attempts_ip_time_idx on public.signup_attempts(ip_hash,attempted_at desc);
create index if not exists signup_attempts_username_time_idx on public.signup_attempts(username,attempted_at desc);
alter table public.signup_attempts enable row level security;
revoke all on public.signup_attempts from public, anon, authenticated;
create or replace function public.consume_signup_rate_limit(p_ip_hash text,p_username text) returns boolean language plpgsql security definer set search_path = '' as $$
declare ip_count integer; name_count integer;
begin
 perform pg_advisory_xact_lock(hashtextextended(p_ip_hash,0));
 delete from public.signup_attempts where attempted_at < now()-interval '2 days';
 select count(*) into ip_count from public.signup_attempts where ip_hash=p_ip_hash and attempted_at>now()-interval '1 hour';
 select count(*) into name_count from public.signup_attempts where username=p_username and attempted_at>now()-interval '1 hour';
 if ip_count>=10 or name_count>=5 then return false; end if;
 insert into public.signup_attempts(ip_hash,username) values(p_ip_hash,p_username);
 return true;
end; $$;
revoke all on function public.consume_signup_rate_limit(text,text) from public, anon, authenticated;
grant execute on function public.consume_signup_rate_limit(text,text) to service_role;
