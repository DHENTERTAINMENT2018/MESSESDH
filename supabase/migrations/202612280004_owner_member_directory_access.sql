create or replace function public.search_users_with_mutuals(p_search text)
returns table(id uuid, username text, display_name text, public_key jsonb, mutual_count integer)
language sql security definer set search_path to ''
as $function$
 select p.id,p.username,p.display_name,p.public_key,
  (select count(*)::integer from public.friendships mf
   join public.friendships tf on tf.status='accepted'
   and ((tf.requester_id=mf.requester_id and tf.addressee_id=mf.addressee_id)
     or (tf.requester_id=mf.addressee_id and tf.addressee_id=mf.requester_id))
   where mf.status='accepted'
   and ((mf.requester_id=(select auth.uid()) and mf.addressee_id not in ((select auth.uid()),p.id))
     or (mf.addressee_id=(select auth.uid()) and mf.requester_id not in ((select auth.uid()),p.id)))
   and ((tf.requester_id=p.id and tf.addressee_id=case when mf.requester_id=(select auth.uid()) then mf.addressee_id else mf.requester_id end)
     or (tf.addressee_id=p.id and tf.requester_id=case when mf.requester_id=(select auth.uid()) then mf.addressee_id else mf.requester_id end))
  ) as mutual_count
 from public.profiles p
 where length(trim(coalesce(p_search,'')))>=2
 and p.id<>(select auth.uid())
 and lower(p.username) like lower(trim(p_search))||'%'
 and (select private.is_account_active())
 and not exists(select 1 from public.user_blocks b where
   (b.blocker_id=(select auth.uid()) and b.blocked_id=p.id) or (b.blocker_id=p.id and b.blocked_id=(select auth.uid())))
 and (
   (select auth.uid()) = '39495659-4431-4246-b582-1a4e6678e667'::uuid
   or not exists(select 1 from public.friendships f where f.status='accepted'
     and ((f.requester_id=(select auth.uid()) and f.addressee_id=p.id) or (f.addressee_id=(select auth.uid()) and f.requester_id=p.id)))
 )
 order by lower(p.username) limit 100;
$function$;
revoke all on function public.search_users_with_mutuals(text) from public, anon;
grant execute on function public.search_users_with_mutuals(text) to authenticated;