-- D.H Messenger social features: friends, mutual suggestions, blocks, block audit, and expiring text stories.
-- Applied to Supabase project pvvmgjkjrckwuivqujha on 2026-12-28.

create table if not exists public.friendships (
 id uuid primary key default gen_random_uuid(),
 requester_id uuid not null references auth.users(id) on delete cascade,
 addressee_id uuid not null references auth.users(id) on delete cascade,
 status text not null default 'pending' check(status in ('pending','accepted')),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 check(requester_id<>addressee_id)
);
create unique index if not exists friendships_pair_uidx on public.friendships(least(requester_id,addressee_id),greatest(requester_id,addressee_id));
create index if not exists friendships_addressee_status_idx on public.friendships(addressee_id,status);
alter table public.friendships enable row level security;
revoke all on public.friendships from anon,authenticated;

create table if not exists public.user_blocks(
 blocker_id uuid not null references auth.users(id) on delete cascade,
 blocked_id uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(),
 primary key(blocker_id,blocked_id),
 check(blocker_id<>blocked_id)
);
alter table public.user_blocks enable row level security;
revoke all on public.user_blocks from anon,authenticated;

create table if not exists public.user_block_events(
 id bigint generated always as identity primary key,
 actor_id uuid not null references auth.users(id) on delete cascade,
 target_id uuid not null references auth.users(id) on delete cascade,
 action text not null check(action in ('blocked','unblocked')),
 created_at timestamptz not null default now()
);
alter table public.user_block_events enable row level security;
revoke all on public.user_block_events from anon,authenticated;
create index if not exists user_block_events_created_idx on public.user_block_events(created_at desc);

create table if not exists public.stories(
 id uuid primary key default gen_random_uuid(),
 author_id uuid not null references auth.users(id) on delete cascade,
 body text not null check(char_length(body) between 1 and 500),
 tagged_user_ids uuid[] not null default '{}',
 created_at timestamptz not null default now(),
 expires_at timestamptz not null default(now()+interval '24 hours')
);
create index if not exists stories_expires_idx on public.stories(expires_at desc);
create index if not exists stories_author_created_idx on public.stories(author_id,created_at desc);
alter table public.stories enable row level security;
revoke all on public.stories from anon,authenticated;
grant select,insert,delete on public.stories to authenticated;
create policy "friends can view active stories" on public.stories for select to authenticated using(
 expires_at>now() and (
  author_id=(select auth.uid()) or (
   exists(select 1 from public.friendships f where f.status='accepted' and
    ((f.requester_id=(select auth.uid()) and f.addressee_id=stories.author_id) or
     (f.addressee_id=(select auth.uid()) and f.requester_id=stories.author_id)))
   and not exists(select 1 from public.user_blocks b where
    (b.blocker_id=(select auth.uid()) and b.blocked_id=stories.author_id) or
    (b.blocker_id=stories.author_id and b.blocked_id=(select auth.uid())))
  )
 )
);
create policy "users can create own text stories" on public.stories for insert to authenticated with check(
 author_id=(select auth.uid()) and char_length(body) between 1 and 500 and
 expires_at<=now()+interval '24 hours 1 minute' and expires_at>now()
);
create policy "authors can delete own stories" on public.stories for delete to authenticated using(author_id=(select auth.uid()));

create table if not exists public.story_views(
 id uuid primary key default gen_random_uuid(),
 story_id uuid not null references public.stories(id) on delete cascade,
 viewer_id uuid not null references auth.users(id) on delete cascade,
 viewed_at timestamptz not null default now(),
 unique(story_id,viewer_id)
);
alter table public.story_views enable row level security;
revoke all on public.story_views from anon,authenticated;
grant select,insert on public.story_views to authenticated;
create policy "story authors and viewers can see view records" on public.story_views for select to authenticated using(
 viewer_id=(select auth.uid()) or exists(select 1 from public.stories s where s.id=story_views.story_id and s.author_id=(select auth.uid()))
);
create policy "viewers can record their own story views" on public.story_views for insert to authenticated with check(
 viewer_id=(select auth.uid()) and exists(select 1 from public.stories s where s.id=story_views.story_id and s.expires_at>now())
);

create or replace function public.get_my_friends()
returns table(id uuid,username text,display_name text,public_key jsonb,friendship_id uuid,since timestamptz)
language sql security definer set search_path='' as $$
 select p.id,p.username,p.display_name,p.public_key,f.id,f.created_at
 from public.friendships f join public.profiles p on p.id=case when f.requester_id=(select auth.uid()) then f.addressee_id else f.requester_id end
 where f.status='accepted' and ((f.requester_id=(select auth.uid())) or (f.addressee_id=(select auth.uid())))
 and not exists(select 1 from public.user_blocks b where
  (b.blocker_id=(select auth.uid()) and b.blocked_id=p.id) or (b.blocker_id=p.id and b.blocked_id=(select auth.uid())))
 order by lower(p.username);
$$;

create or replace function public.get_my_friend_requests()
returns table(id uuid,requester_id uuid,addressee_id uuid,status text,username text,display_name text,direction text,created_at timestamptz)
language sql security definer set search_path='' as $$
 select f.id,f.requester_id,f.addressee_id,f.status,p.username,p.display_name,
  case when f.addressee_id=(select auth.uid()) then 'incoming' else 'outgoing' end,f.created_at
 from public.friendships f join public.profiles p on p.id=case when f.requester_id=(select auth.uid()) then f.addressee_id else f.requester_id end
 where f.status='pending' and ((f.requester_id=(select auth.uid())) or (f.addressee_id=(select auth.uid())))
 and not exists(select 1 from public.user_blocks b where
  (b.blocker_id=(select auth.uid()) and b.blocked_id=p.id) or (b.blocker_id=p.id and b.blocked_id=(select auth.uid())))
 order by f.created_at desc;
$$;

create or replace function public.search_users_with_mutuals(p_search text)
returns table(id uuid,username text,display_name text,public_key jsonb,mutual_count integer)
language sql security definer set search_path='' as $$
 select p.id,p.username,p.display_name,p.public_key,
  (select count(*)::integer from public.friendships mf
   join public.friendships tf on tf.status='accepted'
   and ((tf.requester_id=mf.requester_id and tf.addressee_id=mf.addressee_id) or (tf.requester_id=mf.addressee_id and tf.addressee_id=mf.requester_id))
   where mf.status='accepted'
   and ((mf.requester_id=(select auth.uid()) and mf.addressee_id not in ((select auth.uid()),p.id)) or (mf.addressee_id=(select auth.uid()) and mf.requester_id not in ((select auth.uid()),p.id)))
   and ((tf.requester_id=p.id and tf.addressee_id=case when mf.requester_id=(select auth.uid()) then mf.addressee_id else mf.requester_id end)
     or (tf.addressee_id=p.id and tf.requester_id=case when mf.requester_id=(select auth.uid()) then mf.addressee_id else mf.requester_id end))
  ) as mutual_count
 from public.profiles p
 where length(trim(coalesce(p_search,'')))>=2 and p.id<>(select auth.uid())
 and lower(p.username) like lower(trim(p_search))||'%'
 and not exists(select 1 from public.friendships f where f.status='accepted' and
  ((f.requester_id=(select auth.uid()) and f.addressee_id=p.id) or (f.addressee_id=(select auth.uid()) and f.requester_id=p.id)))
 and not exists(select 1 from public.user_blocks b where
  (b.blocker_id=(select auth.uid()) and b.blocked_id=p.id) or (b.blocker_id=p.id and b.blocked_id=(select auth.uid())))
 order by lower(p.username) limit 30;
$$;

create or replace function public.get_quick_add_suggestions()
returns table(id uuid,username text,display_name text,public_key jsonb,mutual_count integer)
language sql security definer set search_path='' as $$
 select p.id,p.username,p.display_name,p.public_key,count(distinct mf.mutual_id)::integer
 from public.profiles p
 join lateral (
  select case when f.requester_id=(select auth.uid()) then f.addressee_id else f.requester_id end mutual_id
  from public.friendships f where f.status='accepted' and (f.requester_id=(select auth.uid()) or f.addressee_id=(select auth.uid()))
 ) mf on true
 join public.friendships other on other.status='accepted' and
  ((other.requester_id=p.id and other.addressee_id=mf.mutual_id) or (other.addressee_id=p.id and other.requester_id=mf.mutual_id))
 where p.id<>(select auth.uid())
 and not exists(select 1 from public.friendships f where f.status='accepted' and
  ((f.requester_id=(select auth.uid()) and f.addressee_id=p.id) or (f.addressee_id=(select auth.uid()) and f.requester_id=p.id)))
 and not exists(select 1 from public.user_blocks b where
  (b.blocker_id=(select auth.uid()) and b.blocked_id=p.id) or (b.blocker_id=p.id and b.blocked_id=(select auth.uid())))
 group by p.id,p.username,p.display_name,p.public_key order by count(distinct mf.mutual_id) desc,lower(p.username) limit 30;
$$;

create or replace function public.send_friend_request(p_target uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare result_id uuid;
begin
 if auth.uid() is null or p_target=auth.uid() then raise exception 'Invalid friend request'; end if;
 if not exists(select 1 from public.profiles where id=p_target) then raise exception 'Account not found'; end if;
 if exists(select 1 from public.user_blocks b where (b.blocker_id=auth.uid() and b.blocked_id=p_target) or (b.blocker_id=p_target and b.blocked_id=auth.uid())) then raise exception 'You cannot add this account'; end if;
 if exists(select 1 from public.friendships f where f.status='accepted' and ((f.requester_id=auth.uid() and f.addressee_id=p_target) or (f.addressee_id=auth.uid() and f.requester_id=p_target))) then raise exception 'Already friends'; end if;
 select id into result_id from public.friendships where status='pending' and ((requester_id=auth.uid() and addressee_id=p_target) or (requester_id=p_target and addressee_id=auth.uid())) limit 1;
 if result_id is not null then return result_id; end if;
 insert into public.friendships(requester_id,addressee_id) values(auth.uid(),p_target) returning id into result_id;
 return result_id;
end; $$;

create or replace function public.respond_friend_request(p_request_id uuid,p_accept boolean)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 update public.friendships set status=case when p_accept then 'accepted' else 'pending' end,updated_at=now()
 where id=p_request_id and addressee_id=auth.uid() and status='pending';
 if not found then raise exception 'Friend request not found'; end if;
 if not p_accept then delete from public.friendships where id=p_request_id; end if;
 return true;
end; $$;

create or replace function public.remove_friend(p_target uuid)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 delete from public.friendships where status='accepted' and
 ((requester_id=auth.uid() and addressee_id=p_target) or (addressee_id=auth.uid() and requester_id=p_target));
 return found;
end; $$;

create or replace function public.block_user(p_target uuid)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or p_target=auth.uid() then raise exception 'Invalid block'; end if;
 insert into public.user_blocks(blocker_id,blocked_id) values(auth.uid(),p_target) on conflict do nothing;
 delete from public.friendships where (requester_id=auth.uid() and addressee_id=p_target) or (requester_id=p_target and addressee_id=auth.uid());
 insert into public.user_block_events(actor_id,target_id,action) values(auth.uid(),p_target,'blocked');
 return true;
end; $$;

create or replace function public.unblock_user(p_target uuid)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 delete from public.user_blocks where blocker_id=auth.uid() and blocked_id=p_target;
 if found then insert into public.user_block_events(actor_id,target_id,action) values(auth.uid(),p_target,'unblocked'); end if;
 return found;
end; $$;

create or replace function public.get_my_blocked_users()
returns table(id uuid,username text,display_name text,created_at timestamptz)
language sql security definer set search_path='' as $$
 select p.id,p.username,p.display_name,b.created_at from public.user_blocks b join public.profiles p on p.id=b.blocked_id
 where b.blocker_id=(select auth.uid()) order by b.created_at desc;
$$;

create or replace function public.admin_panel_block_events()
returns table(id bigint,actor_username text,target_username text,action text,created_at timestamptz)
language plpgsql security definer set search_path='' as $$
begin
 if not coalesce(public.admin_panel_can('view_users'),false) then raise exception 'Not authorised'; end if;
 return query select e.id,a.username,t.username,e.action,e.created_at
 from public.user_block_events e join public.profiles a on a.id=e.actor_id join public.profiles t on t.id=e.target_id
 order by e.created_at desc limit 250;
end; $$;

revoke all on function public.get_my_friends() from public,anon;
revoke all on function public.get_my_friend_requests() from public,anon;
revoke all on function public.search_users_with_mutuals(text) from public,anon;
revoke all on function public.get_quick_add_suggestions() from public,anon;
revoke all on function public.send_friend_request(uuid) from public,anon;
revoke all on function public.respond_friend_request(uuid,boolean) from public,anon;
revoke all on function public.remove_friend(uuid) from public,anon;
revoke all on function public.block_user(uuid) from public,anon;
revoke all on function public.unblock_user(uuid) from public,anon;
revoke all on function public.get_my_blocked_users() from public,anon;
revoke all on function public.admin_panel_block_events() from public,anon;
grant execute on function public.get_my_friends() to authenticated;
grant execute on function public.get_my_friend_requests() to authenticated;
grant execute on function public.search_users_with_mutuals(text) to authenticated;
grant execute on function public.get_quick_add_suggestions() to authenticated;
grant execute on function public.send_friend_request(uuid) to authenticated;
grant execute on function public.respond_friend_request(uuid,boolean) to authenticated;
grant execute on function public.remove_friend(uuid) to authenticated;
grant execute on function public.block_user(uuid) to authenticated;
grant execute on function public.unblock_user(uuid) to authenticated;
grant execute on function public.get_my_blocked_users() to authenticated;
grant execute on function public.admin_panel_block_events() to authenticated;

-- A block must also stop access through a previously-created direct conversation.
drop policy if exists "participants can view conversations" on public.conversations;
create policy "participants can view unblocked conversations" on public.conversations for select to authenticated using(
 ((select auth.uid())=user_a or (select auth.uid())=user_b)
 and not exists(select 1 from public.user_blocks b where
  (b.blocker_id=(select auth.uid()) and b.blocked_id=case when (select auth.uid())=user_a then user_b else user_a end)
  or (b.blocker_id=case when (select auth.uid())=user_a then user_b else user_a end and b.blocked_id=(select auth.uid())))
);
drop policy if exists "participants can create direct conversations" on public.conversations;
create policy "participants can create unblocked direct conversations" on public.conversations for insert to authenticated with check(
 ((select auth.uid())=user_a or (select auth.uid())=user_b) and user_a<user_b
 and not exists(select 1 from public.user_blocks b where (b.blocker_id=user_a and b.blocked_id=user_b) or (b.blocker_id=user_b and b.blocked_id=user_a))
);
drop policy if exists "participants can read messages" on public.messages;
create policy "participants can read unblocked messages" on public.messages for select to authenticated using(
 exists(select 1 from public.conversations c where c.id=conversation_id and (c.user_a=(select auth.uid()) or c.user_b=(select auth.uid()))
 and not exists(select 1 from public.user_blocks b where
  (b.blocker_id=(select auth.uid()) and b.blocked_id=case when c.user_a=(select auth.uid()) then c.user_b else c.user_a end)
  or (b.blocker_id=case when c.user_a=(select auth.uid()) then c.user_b else c.user_a end and b.blocked_id=(select auth.uid()))))
);
drop policy if exists "participants can send as themselves" on public.messages;
create policy "participants can send to unblocked users" on public.messages for insert to authenticated with check(
 sender_id=(select auth.uid()) and exists(select 1 from public.conversations c where c.id=conversation_id and (c.user_a=(select auth.uid()) or c.user_b=(select auth.uid()))
 and not exists(select 1 from public.user_blocks b where
  (b.blocker_id=(select auth.uid()) and b.blocked_id=case when c.user_a=(select auth.uid()) then c.user_b else c.user_a end)
  or (b.blocker_id=case when c.user_a=(select auth.uid()) then c.user_b else c.user_a end and b.blocked_id=(select auth.uid()))))
);
