-- Group polls, creator announcements, and group description/image metadata.
alter table public.group_conversations
  add column description text not null default '',
  add column image_url text,
  add constraint group_description_length check (char_length(description) <= 500),
  add constraint group_image_url_https check (image_url is null or image_url ~ '^https://');

grant update on public.group_conversations to authenticated;

create policy "group creators can update group details"
on public.group_conversations for update to authenticated
using (created_by = (select auth.uid()) and private.is_account_active())
with check (created_by = (select auth.uid()) and private.is_account_active());

create table public.group_polls (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.group_conversations(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete cascade,
  question text not null check (char_length(btrim(question)) between 1 and 240),
  options jsonb not null check (jsonb_typeof(options) = 'array' and jsonb_array_length(options) between 2 and 8),
  created_at timestamptz not null default now(),
  closed_at timestamptz
);
alter table public.group_polls enable row level security;
grant select, insert, update on public.group_polls to authenticated;

create policy "group members can view polls"
on public.group_polls for select to authenticated
using (private.is_account_active() and private.is_group_member(group_id));
create policy "group members can create polls"
on public.group_polls for insert to authenticated
with check (created_by = (select auth.uid()) and private.is_account_active() and private.is_group_member(group_id));
create policy "poll creators can close polls"
on public.group_polls for update to authenticated
using (created_by = (select auth.uid()) and private.is_account_active() and private.is_group_member(group_id))
with check (created_by = (select auth.uid()) and private.is_account_active() and private.is_group_member(group_id));

create table public.group_poll_votes (
  id uuid primary key default gen_random_uuid(),
  poll_id uuid not null references public.group_polls(id) on delete cascade,
  group_id uuid not null references public.group_conversations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  option_index integer not null check (option_index between 0 and 7),
  created_at timestamptz not null default now(),
  unique (poll_id, user_id)
);
alter table public.group_poll_votes enable row level security;
grant select, insert, update on public.group_poll_votes to authenticated;

create policy "group members can view poll votes"
on public.group_poll_votes for select to authenticated
using (private.is_account_active() and private.is_group_member(group_id));
create policy "members can vote once in group polls"
on public.group_poll_votes for insert to authenticated
with check (
  user_id = (select auth.uid())
  and private.is_account_active()
  and private.is_group_member(group_poll_votes.group_id)
  and exists (
    select 1 from public.group_polls p
    where p.id = group_poll_votes.poll_id
      and p.group_id = group_poll_votes.group_id
      and p.closed_at is null
      and group_poll_votes.option_index < jsonb_array_length(p.options)
  )
);
create policy "members can change their poll vote"
on public.group_poll_votes for update to authenticated
using (user_id = (select auth.uid()) and private.is_account_active() and private.is_group_member(group_poll_votes.group_id))
with check (
  user_id = (select auth.uid())
  and private.is_account_active()
  and private.is_group_member(group_poll_votes.group_id)
  and exists (
    select 1 from public.group_polls p
    where p.id = group_poll_votes.poll_id
      and p.group_id = group_poll_votes.group_id
      and p.closed_at is null
      and group_poll_votes.option_index < jsonb_array_length(p.options)
  )
);

create table public.group_announcements (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.group_conversations(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);
alter table public.group_announcements enable row level security;
grant select, insert on public.group_announcements to authenticated;

create policy "group members can view announcements"
on public.group_announcements for select to authenticated
using (private.is_account_active() and private.is_group_member(group_id));
create policy "group creators can post announcements"
on public.group_announcements for insert to authenticated
with check (
  created_by = (select auth.uid())
  and private.is_account_active()
  and exists (
    select 1 from public.group_conversations gc
    where gc.id = group_id and gc.created_by = (select auth.uid())
  )
);

alter publication supabase_realtime add table public.group_conversations, public.group_polls, public.group_poll_votes, public.group_announcements;
