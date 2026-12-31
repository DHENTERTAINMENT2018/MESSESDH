-- RLS-safe helper functions for friend-only stories and block-aware conversations.
-- Also retire the old all-directory discovery RPC; the app now uses two-character username search.

revoke all on function public.list_discoverable_users(text,integer,integer) from public,anon,authenticated;

create or replace function public.is_blocked_with(p_other uuid)
returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.user_blocks b where
  (b.blocker_id=(select auth.uid()) and b.blocked_id=p_other)
  or (b.blocker_id=p_other and b.blocked_id=(select auth.uid())));
$$;
revoke all on function public.is_blocked_with(uuid) from public,anon;
grant execute on function public.is_blocked_with(uuid) to authenticated;

create or replace function public.can_view_story(p_author uuid)
returns boolean language sql stable security definer set search_path='' as $$
 select p_author=(select auth.uid()) or (
  exists(select 1 from public.friendships f where f.status='accepted' and
   ((f.requester_id=(select auth.uid()) and f.addressee_id=p_author) or
    (f.addressee_id=(select auth.uid()) and f.requester_id=p_author)))
  and not public.is_blocked_with(p_author)
 );
$$;
revoke all on function public.can_view_story(uuid) from public,anon;
grant execute on function public.can_view_story(uuid) to authenticated;

drop policy if exists "friends can view active stories" on public.stories;
create policy "friends can view active stories" on public.stories for select to authenticated
using(expires_at>now() and public.can_view_story(author_id));

drop policy if exists "participants can view unblocked conversations" on public.conversations;
create policy "participants can view unblocked conversations" on public.conversations for select to authenticated
using(((select auth.uid())=user_a or (select auth.uid())=user_b)
 and not public.is_blocked_with(case when (select auth.uid())=user_a then user_b else user_a end));

drop policy if exists "participants can create unblocked direct conversations" on public.conversations;
create policy "participants can create unblocked direct conversations" on public.conversations for insert to authenticated
with check(((select auth.uid())=user_a or (select auth.uid())=user_b) and user_a<user_b
 and not public.is_blocked_with(case when (select auth.uid())=user_a then user_b else user_a end));

drop policy if exists "participants can read unblocked messages" on public.messages;
create policy "participants can read unblocked messages" on public.messages for select to authenticated
using(exists(select 1 from public.conversations c where c.id=conversation_id
 and (c.user_a=(select auth.uid()) or c.user_b=(select auth.uid()))
 and not public.is_blocked_with(case when c.user_a=(select auth.uid()) then c.user_b else c.user_a end)));

drop policy if exists "participants can send to unblocked users" on public.messages;
create policy "participants can send to unblocked users" on public.messages for insert to authenticated
with check(sender_id=(select auth.uid()) and exists(select 1 from public.conversations c where c.id=conversation_id
 and (c.user_a=(select auth.uid()) or c.user_b=(select auth.uid()))
 and not public.is_blocked_with(case when c.user_a=(select auth.uid()) then c.user_b else c.user_a end)));
