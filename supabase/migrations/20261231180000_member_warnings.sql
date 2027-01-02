-- Warnings: a pop-up the member must confirm, a phone notification, and an entry in their moderation history.
-- Called by the moderate-account function and by the intranet, which both check who may do this.
create or replace function public.moderation_warn(p_user uuid, p_reason text, p_by uuid, p_meta jsonb default '{}'::jsonb)
returns uuid language plpgsql security definer set search_path to '' as $function$
declare v_reason text := left(btrim(coalesce(p_reason,'')),500); v_id uuid; v_push text;
begin
  if length(v_reason) < 3 then raise exception 'Say what they did wrong (at least 3 characters)'; end if;
  if not exists(select 1 from public.profiles where id=p_user) then raise exception 'Account not found'; end if;
  perform pg_advisory_xact_lock(hashtext('warn'||p_user::text));
  if exists(select 1 from public.moderation_actions where account_id=p_user and action='warn' and reason=v_reason and created_at>now()-interval '1 minute')
    then raise exception 'That warning was sent less than a minute ago'; end if;
  insert into public.dh_announcements(title,body,audience_all,recipient_ids,created_by)
    values('Official warning','You have been given a warning for: '||v_reason||E'\n\nIf it happens again, your account may be banned.',false,array[p_user],p_by)
    returning id into v_id;
  v_push := 'You have been given a warning for: '||v_reason;
  insert into private.push_announcements(send_at,title,body,only_user)
    values(now(),'Official warning',case when length(v_push)>200 then left(v_push,199)||'…' else v_push end,p_user);
  insert into public.moderation_actions(account_id,action,reason,performed_by,metadata)
    values(p_user,'warn',v_reason,p_by,coalesce(p_meta,'{}'::jsonb)||jsonb_build_object('announcement_id',v_id));
  return v_id;
end $function$;
revoke all on function public.moderation_warn(uuid,text,uuid,jsonb) from public, anon, authenticated;
grant execute on function public.moderation_warn(uuid,text,uuid,jsonb) to service_role;
