-- Each member has their own copy (own id) of a group message, and a reaction points at the reacting
-- member's copy. This returns the reactions of a group matched to the caller's own copies, so everyone sees them.
create or replace function public.get_group_reactions(p_group uuid)
returns table(message_id uuid,user_id uuid,emoji text)
language sql stable security definer set search_path to ''
as $$
 select distinct mine.id,r.user_id,r.emoji
 from public.group_message_reactions r
 join public.group_messages theirs on theirs.group_id=r.group_id and theirs.id=r.message_id
 join public.group_messages mine on mine.group_id=theirs.group_id and mine.sender_id=theirs.sender_id
  and mine.created_at=theirs.created_at and mine.recipient_id=(select auth.uid())
 where r.group_id=p_group and private.is_account_active() and private.is_group_member(p_group)
$$;
revoke all on function public.get_group_reactions(uuid) from public,anon;
grant execute on function public.get_group_reactions(uuid) to authenticated;
