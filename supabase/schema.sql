create extension if not exists pgcrypto;
create table if not exists public.profiles(
 id uuid primary key references auth.users(id) on delete cascade,
 email text unique not null,
 display_name text not null default '',
 role text not null default 'user' check(role in ('user','admin')),
 public_key jsonb,
 created_at timestamptz not null default now()
);
-- Encrypted private-key backup is isolated from the public directory and only readable by its owner.
create table if not exists public.private_keys(
 user_id uuid primary key references auth.users(id) on delete cascade,
 private_key_blob text not null,
 private_key_salt text not null,
 private_key_iv text not null,
 created_at timestamptz not null default now()
);
create table if not exists public.conversations(
 id uuid primary key default gen_random_uuid(), user_a uuid not null references auth.users(id) on delete cascade,
 user_b uuid not null references auth.users(id) on delete cascade, created_at timestamptz not null default now(),
 constraint different_users check(user_a<>user_b), constraint sorted_pair check(user_a<user_b), constraint unique_pair unique(user_a,user_b)
);
create table if not exists public.messages(
 id uuid primary key default gen_random_uuid(), conversation_id uuid not null references public.conversations(id) on delete cascade,
 sender_id uuid not null references auth.users(id) on delete cascade, created_at timestamptz not null default now(), iv text not null, ciphertext text not null
);
create index if not exists messages_conv_time on public.messages(conversation_id,created_at);
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path='' as $$ begin
 insert into public.profiles(id,email,display_name) values(new.id,new.email,coalesce(new.raw_user_meta_data->>'display_name',split_part(new.email,'@',1))); return new; end; $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute procedure public.handle_new_user();
-- Prevent browser clients from changing role or email. Admin provisioning uses the server-side service role.
create or replace function public.protect_profile_fields() returns trigger language plpgsql as $$ begin
 if auth.role() <> 'service_role' and (new.role is distinct from old.role or new.email is distinct from old.email) then raise exception 'Role and email are managed by administrators'; end if; return new; end; $$;
drop trigger if exists protect_profile_fields on public.profiles;
create trigger protect_profile_fields before update on public.profiles for each row execute procedure public.protect_profile_fields();
alter table public.profiles enable row level security; alter table public.private_keys enable row level security; alter table public.conversations enable row level security; alter table public.messages enable row level security;
create policy "signed in users can view directory" on public.profiles for select to authenticated using(true);
create policy "users can publish their public key" on public.profiles for update to authenticated using(auth.uid()=id) with check(auth.uid()=id);
create policy "users can read own private key backup" on public.private_keys for select to authenticated using(auth.uid()=user_id);
create policy "users can create own private key backup" on public.private_keys for insert to authenticated with check(auth.uid()=user_id);
create policy "users can update own private key backup" on public.private_keys for update to authenticated using(auth.uid()=user_id) with check(auth.uid()=user_id);
create policy "participants can view conversations" on public.conversations for select to authenticated using(auth.uid()=user_a or auth.uid()=user_b);
create policy "participants can create direct conversations" on public.conversations for insert to authenticated with check((auth.uid()=user_a or auth.uid()=user_b) and user_a<user_b);
create policy "participants can read messages" on public.messages for select to authenticated using(exists(select 1 from public.conversations c where c.id=conversation_id and (c.user_a=auth.uid() or c.user_b=auth.uid())));
create policy "participants can send as themselves" on public.messages for insert to authenticated with check(sender_id=auth.uid() and exists(select 1 from public.conversations c where c.id=conversation_id and (c.user_a=auth.uid() or c.user_b=auth.uid())));
-- No client-side role changes or message deletes. Enable messages in supabase_realtime publication if needed.

-- Live message delivery
do $$ begin
  alter publication supabase_realtime add table public.messages;
exception when duplicate_object then null;
end $$;
