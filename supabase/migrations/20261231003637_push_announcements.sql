-- Queued notifications from the NS team to everyone who allowed notifications.
create table if not exists private.push_announcements(
 id uuid primary key default gen_random_uuid(),
 send_at timestamptz not null,
 title text not null check(char_length(title) between 1 and 80),
 body text not null check(char_length(body) between 1 and 200),
 only_user uuid,
 claimed_at timestamptz,
 devices int,
 sent int
);
alter table private.push_announcements enable row level security;
revoke all on private.push_announcements from public,anon,authenticated;

-- Hands each due announcement out once only. Anything over 30 minutes late is skipped.
create or replace function public.push_announcements_claim() returns jsonb language plpgsql security definer set search_path to '' as $$
declare a private.push_announcements; v jsonb:='[]'::jsonb; v_subs jsonb;
begin
 for a in update private.push_announcements set claimed_at=now() where claimed_at is null and send_at<=now() and send_at>now()-interval '30 minutes' returning * loop
  select coalesce(jsonb_agg(jsonb_build_object('endpoint',s.endpoint,'p256dh',s.p256dh,'auth',s.auth)),'[]'::jsonb) into v_subs
   from private.push_subscriptions s where (a.only_user is null or s.user_id=a.only_user) and not coalesce(private.ban_end(s.user_id)>now(),false);
  update private.push_announcements set devices=jsonb_array_length(v_subs) where id=a.id;
  v:=v||jsonb_build_object('id',a.id,'title',a.title,'body',a.body,'subs',v_subs);
 end loop;
 return v;
end $$;
create or replace function public.push_announcement_done(p_id uuid,p_sent int) returns void language sql security definer set search_path to '' as $$
 update private.push_announcements set sent=p_sent where id=p_id $$;
revoke all on function public.push_announcements_claim() from public,anon,authenticated;
revoke all on function public.push_announcement_done(uuid,int) from public,anon,authenticated;
grant execute on function public.push_announcements_claim() to service_role;
grant execute on function public.push_announcement_done(uuid,int) to service_role;

select cron.schedule('push-announcements','* * * * *',$c$select net.http_post(url:='https://pvvmgjkjrckwuivqujha.supabase.co/functions/v1/push-announcements',headers:='{"content-type":"application/json"}'::jsonb,body:='{}'::jsonb) where exists(select 1 from private.push_announcements where claimed_at is null and send_at<=now() and send_at>now()-interval '30 minutes')$c$);
