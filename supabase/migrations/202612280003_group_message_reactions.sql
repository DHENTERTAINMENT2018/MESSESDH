create table if not exists public.group_message_reactions (
  group_id uuid not null references public.group_conversations(id) on delete cascade,
  message_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  emoji text not null check (char_length(emoji) between 1 and 8),
  created_at timestamptz not null default now(),
  primary key (group_id, message_id, user_id, emoji)
);
alter table public.group_message_reactions enable row level security;
drop policy if exists "group members can view message reactions" on public.group_message_reactions;
create policy "group members can view message reactions"
on public.group_message_reactions for select to authenticated
using (private.is_account_active() and private.is_group_member(group_id));
drop policy if exists "members can add their own message reactions" on public.group_message_reactions;
create policy "members can add their own message reactions"
on public.group_message_reactions for insert to authenticated
with check (
  user_id = (select auth.uid())
  and private.is_account_active()
  and private.is_group_member(group_id)
  and exists (
    select 1 from public.group_messages gm
    where gm.group_id = group_message_reactions.group_id
      and gm.id = group_message_reactions.message_id
  )
);
drop policy if exists "members can remove their own message reactions" on public.group_message_reactions;
create policy "members can remove their own message reactions"
on public.group_message_reactions for delete to authenticated
using (user_id = (select auth.uid()) and private.is_group_member(group_id));
grant select, insert, delete on public.group_message_reactions to authenticated;
do $$ begin
  alter publication supabase_realtime add table public.group_message_reactions;
exception when duplicate_object then null;
end $$;
