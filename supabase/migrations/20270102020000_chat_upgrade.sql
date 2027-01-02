-- Chat upgrade (v4.0): reactions in direct chats, muted chats, unread counts, leaving groups,
-- members-only live channels for direct chats, and tighter rules on what an app may write.
-- Only adds things: no messages, accounts or other data are removed.

-- 1. Reactions in direct chats. One per person per message; emoji is null once it is taken back,
--    so live updates reach the other person (deleted rows are not sent to them).
create table if not exists public.message_reactions(
 message_id uuid not null references public.messages(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 conversation_id uuid not null references public.conversations(id) on delete cascade,
 emoji text check (emoji is null or (char_length(emoji) between 1 and 8 and emoji !~ '[[:alnum:]<>&]')),
 updated_at timestamptz not null default now(),
 primary key(message_id,user_id)
);
create index if not exists message_reactions_conversation_idx on public.message_reactions(conversation_id);
create index if not exists message_reactions_user_idx on public.message_reactions(user_id);
alter table public.message_reactions enable row level security;
revoke all on public.message_reactions from anon, authenticated;
grant select on public.message_reactions to authenticated;
-- The conversations table has its own rules, so this only matches chats you are in and where nobody is blocked.
create policy "participants can see reactions" on public.message_reactions for select to authenticated
 using ((select private.is_account_active()) and exists(select 1 from public.conversations c where c.id=conversation_id));
alter publication supabase_realtime add table public.message_reactions;

create or replace function public.react_to_message(p_message uuid, p_emoji text)
returns boolean language plpgsql security definer set search_path to '' as $$
declare me uuid := auth.uid(); m record; v text := nullif(btrim(coalesce(p_emoji,'')),'');
begin
 if me is null or not private.is_account_active() then raise exception 'Account not active'; end if;
 if private.is_maintenance_mode() then raise exception 'Messaging is paused'; end if;
 select msg.id, msg.conversation_id, msg.created_at, msg.saved_at, msg.deleted_at, case when c.user_a=me then c.user_b else c.user_a end as other
  into m from public.messages msg join public.conversations c on c.id=msg.conversation_id where msg.id=p_message and me in (c.user_a,c.user_b);
 if not found or public.is_blocked_with(m.other) or m.deleted_at is not null then raise exception 'Message not found'; end if;
 if m.saved_at is null and m.created_at < now()-interval '24 hours' and not public.is_admin_only_chat(m.conversation_id) then raise exception 'This message has already disappeared'; end if;
 if v is null then
  update public.message_reactions set emoji=null, updated_at=now() where message_id=p_message and user_id=me;
 else
  insert into public.message_reactions(message_id,user_id,conversation_id,emoji) values(p_message,me,m.conversation_id,v)
   on conflict(message_id,user_id) do update set emoji=excluded.emoji, updated_at=now();
 end if;
 return true;
end $$;
revoke all on function public.react_to_message(uuid,text) from public, anon;
grant execute on function public.react_to_message(uuid,text) to authenticated;

-- 2. Muted chats: no phone notifications from that chat, for you only.
create table if not exists private.chat_mutes(
 user_id uuid not null references auth.users(id) on delete cascade,
 chat_id uuid not null,
 created_at timestamptz not null default now(),
 primary key(user_id,chat_id)
);
alter table private.chat_mutes enable row level security;
revoke all on private.chat_mutes from public, anon, authenticated;

create or replace function public.set_chat_muted(p_chat uuid, p_muted boolean)
returns boolean language plpgsql security definer set search_path to '' as $$
declare me uuid := auth.uid();
begin
 if me is null or not private.is_account_active() then raise exception 'Account not active'; end if;
 if not exists(select 1 from public.conversations where id=p_chat and me in (user_a,user_b))
  and not exists(select 1 from public.group_members where group_id=p_chat and user_id=me) then raise exception 'Chat not found'; end if;
 if p_muted then insert into private.chat_mutes(user_id,chat_id) values(me,p_chat) on conflict do nothing;
 else delete from private.chat_mutes where user_id=me and chat_id=p_chat; end if;
 return coalesce(p_muted,false);
end $$;
revoke all on function public.set_chat_muted(uuid,boolean) from public, anon;
grant execute on function public.set_chat_muted(uuid,boolean) to authenticated;

-- 3. Chat list: how many messages are waiting, and whether the chat is muted.
create or replace function public.chat_list()
returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare me uuid := auth.uid(); v jsonb;
begin
 if me is null or not private.is_account_active() then return '[]'::jsonb; end if;
 select coalesce(jsonb_agg(to_jsonb(t)),'[]'::jsonb) into v from (
  select c.id chat_id, case when c.user_a=me then c.user_b else c.user_a end partner_id, m.sender_id last_sender, m.created_at last_at,
   mr.read_at my_read,
   (select read_at from private.chat_reads r where r.user_id=case when c.user_a=me then c.user_b else c.user_a end and r.chat_id=c.id) their_read,
   coalesce(s.current_streak,0) streak,
   (select count(*) from (select 1 from public.messages x where x.conversation_id=c.id and x.sender_id<>me and x.deleted_at is null
     and x.created_at>greatest(coalesce(mr.read_at,'-infinity'),now()-interval '24 hours') limit 100) u) unread,
   exists(select 1 from private.chat_mutes q where q.user_id=me and q.chat_id=c.id) muted
  from public.conversations c
  left join private.chat_reads mr on mr.user_id=me and mr.chat_id=c.id
  left join lateral (select sender_id, created_at from public.messages where conversation_id=c.id order by created_at desc limit 1) m on true
  left join public.get_direct_message_streaks() s on s.conversation_id=c.id
  where me in (c.user_a,c.user_b)
  union all
  select g.group_id, null, m.sender_id, m.created_at, mr.read_at, null,
   coalesce((select current_streak from public.get_group_message_streak(g.group_id) limit 1),0),
   (select count(*) from (select 1 from public.group_messages x where x.group_id=g.group_id and x.recipient_id=me and x.sender_id<>me and x.deleted_at is null
     and x.created_at>greatest(coalesce(mr.read_at,'-infinity'),now()-interval '24 hours') limit 100) u),
   exists(select 1 from private.chat_mutes q where q.user_id=me and q.chat_id=g.group_id)
  from public.group_members g
  left join private.chat_reads mr on mr.user_id=me and mr.chat_id=g.group_id
  left join lateral (select sender_id, created_at from public.group_messages where group_id=g.group_id and (recipient_id=me or sender_id=me) order by created_at desc limit 1) m on true
  where g.user_id=me
 ) t;
 return v;
end $$;

-- 4. Phone notifications skip anyone who muted the chat.
create or replace function public.push_targets(p_sender uuid, p_kind text, p_conversation uuid, p_group uuid)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare v_ids uuid[]; v_name text; v_group text; v_gap interval; v_target uuid:=coalesce(p_conversation,p_group); v_out jsonb;
begin
 if p_kind not in ('message','typing') then return null; end if;
 if coalesce(private.ban_end(p_sender)>now(),false) then return null; end if;
 if coalesce((select maintenance_enabled or site_deleted from private.app_settings where id=true),false) then return null; end if;
 if p_conversation is not null then
  select array[case when c.user_a=p_sender then c.user_b else c.user_a end] into v_ids from public.conversations c where c.id=p_conversation and p_sender in (c.user_a,c.user_b);
 elsif p_group is not null and exists(select 1 from public.group_members where group_id=p_group and user_id=p_sender) then
  select array_agg(user_id) into v_ids from public.group_members where group_id=p_group and user_id<>p_sender;
  select name into v_group from public.group_conversations where id=p_group;
 end if;
 if v_ids is null then return null; end if;
 v_gap:=case when p_kind='typing' then interval '60 seconds' else interval '3 seconds' end;
 insert into private.push_throttle(sender,target,kind,sent_at) values(p_sender,v_target,p_kind,now())
  on conflict(sender,target,kind) do update set sent_at=now() where private.push_throttle.sent_at<now()-v_gap;
 if not found then return null; end if;
 select username into v_name from public.profiles where id=p_sender;
 select jsonb_build_object('username',v_name,'group',v_group,'subs',coalesce(jsonb_agg(jsonb_build_object('endpoint',s.endpoint,'p256dh',s.p256dh,'auth',s.auth)),'[]'::jsonb)) into v_out
  from private.push_subscriptions s where s.user_id=any(v_ids)
   and not exists(select 1 from private.chat_mutes q where q.user_id=s.user_id and q.chat_id=v_target)
   and not exists(select 1 from public.user_blocks b where (b.blocker_id=s.user_id and b.blocked_id=p_sender) or (b.blocker_id=p_sender and b.blocked_id=s.user_id));
 return v_out;
end $$;

-- 5. Anyone can leave a group. If the person who made it leaves, the longest-standing member takes over.
create or replace function public.leave_group(p_group uuid)
returns boolean language plpgsql security definer set search_path to '' as $$
declare me uuid := auth.uid(); v_next uuid;
begin
 if me is null or not private.is_account_active() then raise exception 'Account not active'; end if;
 delete from public.group_members where group_id=p_group and user_id=me;
 if not found then raise exception 'You are not in this group'; end if;
 if exists(select 1 from public.group_conversations where id=p_group and created_by=me) then
  select user_id into v_next from public.group_members where group_id=p_group order by added_at, user_id limit 1;
  if v_next is not null then update public.group_conversations set created_by=v_next where id=p_group; end if;
 end if;
 delete from private.chat_mutes where user_id=me and chat_id=p_group;
 return true;
end $$;
revoke all on function public.leave_group(uuid) from public, anon;
grant execute on function public.leave_group(uuid) to authenticated;

create or replace function public.remove_group_member(p_group uuid, p_user uuid)
returns boolean language plpgsql security definer set search_path to '' as $$
declare me uuid := auth.uid();
begin
 if me is null or not private.is_account_active() then raise exception 'Account not active'; end if;
 if not exists(select 1 from public.group_conversations where id=p_group and created_by=me) or not private.is_group_member(p_group) then raise exception 'Only the group owner can remove people'; end if;
 if p_user=me then raise exception 'Use Leave group instead'; end if;
 delete from public.group_members where group_id=p_group and user_id=p_user;
 if not found then raise exception 'That person is not in this group'; end if;
 delete from private.chat_mutes where user_id=p_user and chat_id=p_group;
 return true;
end $$;
revoke all on function public.remove_group_member(uuid,uuid) from public, anon;
grant execute on function public.remove_group_member(uuid,uuid) to authenticated;

-- 6. Apps may only write the parts of a message they need to. Before this, a modified app could choose its own
--    message time (dodging the 24-hour limit), or mark messages as saved, deleted or listened to.
revoke insert on public.messages, public.group_messages, public.conversations, public.group_members from authenticated;
grant insert(id,conversation_id,sender_id,iv,ciphertext,moderation_content,as_admin) on public.messages to authenticated;
grant insert(id,group_id,sender_id,recipient_id,iv,ciphertext,moderation_content,as_admin) on public.group_messages to authenticated;
grant insert(user_a,user_b) on public.conversations to authenticated;
grant insert(group_id,user_id) on public.group_members to authenticated;
revoke update on public.group_conversations from authenticated;
grant update(name,description,image_url) on public.group_conversations to authenticated;
revoke truncate, trigger, references on all tables in schema public from anon, authenticated;
revoke all on function private.purge_expired_messages() from public, anon, authenticated;

alter table public.messages add constraint messages_size_limit check (char_length(ciphertext)<=40000 and char_length(iv)<=64 and char_length(moderation_content)<=200000) not valid;
alter table public.group_messages add constraint group_messages_size_limit check (char_length(ciphertext)<=40000 and char_length(iv)<=64 and char_length(moderation_content)<=200000) not valid;
alter table public.group_conversations add constraint group_conversations_name_length check (char_length(btrim(name)) between 1 and 50) not valid;

-- 7. Only friends can start a new chat with each other (the team can message anyone). Existing chats are not affected.
create policy "new chats are between friends" on public.conversations as restrictive for insert to authenticated
 with check (public.are_friends(user_a,user_b) or public.viewer_is_staff());

-- 8. Typing and "opened" signals in a direct chat can only be seen or sent by the two people in it.
create policy "participants can receive direct chat signals" on realtime.messages for select to authenticated
 using (split_part(realtime.topic(),':',1)='dm' and exists(select 1 from public.conversations c where c.id::text=split_part(realtime.topic(),':',2)));
create policy "participants can send direct chat signals" on realtime.messages for insert to authenticated
 with check (split_part(realtime.topic(),':',1)='dm' and exists(select 1 from public.conversations c where c.id::text=split_part(realtime.topic(),':',2)));

-- 9. Faster lookups.
create index if not exists friendships_requester_idx on public.friendships(requester_id,status);
create index if not exists user_blocks_blocked_idx on public.user_blocks(blocked_id);
create index if not exists story_views_viewer_idx on public.story_views(viewer_id);
create index if not exists group_polls_group_idx on public.group_polls(group_id);
create index if not exists group_poll_votes_group_idx on public.group_poll_votes(group_id);
create index if not exists group_announcements_group_idx on public.group_announcements(group_id);
create index if not exists group_messages_recipient_group_idx on public.group_messages(recipient_id,group_id,created_at);

-- 10. When someone leaves a group, everyone else can still read what they sent (the sender's public key is needed for that).
create or replace function public.get_group_past_senders(p_group_id uuid)
returns table(id uuid, username text, display_name text, public_key jsonb) language sql stable security definer set search_path to '' as $$
 select p.id,p.username,p.display_name,p.public_key from public.profiles p
 where private.is_account_active() and private.is_group_member(p_group_id)
  and exists(select 1 from public.group_messages m where m.group_id=p_group_id and m.sender_id=p.id and m.recipient_id=(select auth.uid()))
  and not exists(select 1 from public.group_members g where g.group_id=p_group_id and g.user_id=p.id);
$$;
revoke all on function public.get_group_past_senders(uuid) from public, anon;
grant execute on function public.get_group_past_senders(uuid) to authenticated;

-- 11. When the team messages someone who isn't their friend, the member needs to be able to see that chat and answer it.
create or replace function public.get_team_chats()
returns table(id uuid, username text, display_name text, public_key jsonb) language sql stable security definer set search_path to '' as $$
 select p.id,p.username,p.display_name,p.public_key
 from public.conversations c join public.profiles p on p.id=case when c.user_a=(select auth.uid()) then c.user_b else c.user_a end
 where private.is_account_active() and (select auth.uid()) in (c.user_a,c.user_b)
  and public.admin_panel_is_staff(p.id) and not public.are_friends((select auth.uid()),p.id) and not public.is_blocked_with(p.id)
  and exists(select 1 from public.messages m where m.conversation_id=c.id and (m.saved_at is not null or m.created_at>now()-interval '24 hours' or public.is_admin_only_chat(c.id)));
$$;
revoke all on function public.get_team_chats() from public, anon;
grant execute on function public.get_team_chats() to authenticated;
