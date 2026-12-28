-- NS Messenger super-admin hierarchy and staff audit trail.
create or replace function private.is_super_admin(p_uid uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select p_uid in (
    '39495659-4431-4246-b582-1a4e6678e667'::uuid, -- @daniel
    '504c9e69-5afd-4153-8a42-f5be61840c66'::uuid  -- @luke_r
  );
$$;

create or replace function private.permissions_of(p_uid uuid)
returns text[] language sql stable security definer set search_path = ''
as $$
  select case
    when private.is_super_admin(p_uid) then array['owner']::text[]
    when exists(select 1 from public.profiles where id=p_uid and role='admin')
      then array['view_users','moderate','delete_users','view_messages','delete_chats','support','reports','announcements','maintenance','streaks']::text[]
    else coalesce((
      select r.permissions from private.user_admin_roles u
      join private.admin_roles r on r.name=u.role_name where u.user_id=p_uid
    ), '{}'::text[])
  end;
$$;

create or replace function private.admin_panel_is_unlocked()
returns boolean language sql stable security definer
set search_path = 'pg_catalog','public','private','auth'
as $$
  select exists(
    select 1 from private.admin_panel_sessions s
    where s.user_id=auth.uid()
      and s.auth_session_id=nullif(auth.jwt()->>'session_id','')::uuid
      and s.expires_at>now()
  ) and cardinality(private.permissions_of(auth.uid())) > 0;
$$;

create or replace function private.is_dh_admin()
returns boolean language sql stable security definer set search_path = ''
as $$ select cardinality(private.permissions_of(auth.uid())) > 0 $$;

insert into private.admin_roles(name, permissions)
values ('Full Admin', array['view_users','moderate','delete_users','view_messages','delete_chats','support','reports','announcements','maintenance','streaks']::text[])
on conflict(name) do update set permissions=excluded.permissions;

create or replace function public.admin_panel_assign_role(p_user_id uuid, p_role text)
returns boolean language plpgsql security definer set search_path = ''
as $$
begin
  if not private.is_super_admin(auth.uid()) or not private.admin_panel_is_unlocked() then raise exception 'Super Admin access required'; end if;
  if p_user_id is null or private.is_super_admin(p_user_id) then raise exception 'Super Admin accounts cannot be assigned or removed through staff roles'; end if;
  if nullif(btrim(p_role),'') is not null and not exists(select 1 from private.admin_roles where name=btrim(p_role)) then raise exception 'Unknown staff role'; end if;
  delete from private.user_admin_roles where user_id=p_user_id;
  if nullif(btrim(p_role),'') is null then
    delete from private.admin_panel_sessions where user_id=p_user_id;
  else
    insert into private.user_admin_roles(user_id,role_name) values(p_user_id,btrim(p_role));
  end if;
  insert into private.admin_activity(actor,action,detail)
  values(auth.uid(),case when nullif(btrim(p_role),'') is null then 'remove staff role' else 'assign staff role' end,
    (select '@'||username from public.profiles where id=p_user_id)||' -> '||coalesce(nullif(btrim(p_role),''),'none'));
  return true;
end;
$$;

create or replace function public.admin_panel_save_role(p_name text, p_permissions text[])
returns boolean language plpgsql security definer set search_path = ''
as $$
declare v_name text := btrim(coalesce(p_name,''));
begin
  if not private.is_super_admin(auth.uid()) or not private.admin_panel_is_unlocked() then raise exception 'Super Admin access required'; end if;
  if length(v_name)<2 or length(v_name)>40 then raise exception 'Role name must be 2–40 characters'; end if;
  if p_permissions is null then delete from private.admin_roles where name=v_name;
  else
    if not p_permissions <@ array['view_users','moderate','delete_users','view_messages','delete_chats','support','reports','announcements','maintenance','streaks']::text[] then raise exception 'Unknown permission'; end if;
    insert into private.admin_roles(name,permissions) values(v_name,p_permissions)
    on conflict(name) do update set permissions=excluded.permissions;
  end if;
  insert into private.admin_activity(actor,action,detail)
  values(auth.uid(),case when p_permissions is null then 'delete role' else 'save role' end,v_name);
  return true;
end;
$$;

create or replace function public.admin_panel_activity()
returns table(username text, action text, detail text, created_at timestamptz)
language plpgsql security definer set search_path = ''
as $$
begin
  if not private.is_super_admin(auth.uid()) or not private.admin_panel_is_unlocked() then raise exception 'Super Admin access required'; end if;
  return query
    select p.username, a.action, a.detail, a.created_at from private.admin_activity a
    left join public.profiles p on p.id=a.actor
    union all
    select actor.username, 'moderation: '||m.action,
      '@'||coalesce(target.username,'deleted account')||' — '||coalesce(m.reason,'No reason recorded'), m.created_at
    from public.moderation_actions m
    left join public.profiles actor on actor.id=m.performed_by
    left join public.profiles target on target.id=m.account_id
    order by 4 desc limit 250;
end;
$$;

create or replace function public.admin_panel_is_super_admin(p_uid uuid)
returns boolean language sql stable security definer set search_path = ''
as $$ select private.is_super_admin(p_uid) $$;
create or replace function public.admin_panel_is_staff(p_uid uuid)
returns boolean language sql stable security definer set search_path = ''
as $$ select cardinality(private.permissions_of(p_uid)) > 0 $$;
revoke all on function public.admin_panel_is_super_admin(uuid) from public, anon, authenticated;
revoke all on function public.admin_panel_is_staff(uuid) from public, anon, authenticated;
grant execute on function public.admin_panel_is_super_admin(uuid) to service_role;
grant execute on function public.admin_panel_is_staff(uuid) to service_role;

-- Record staff-originated writes without copying message bodies, passwords, or private fields into the log.
create or replace function private.audit_staff_write()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := auth.uid(); v_row jsonb; v_key text;
begin
  if v_uid is null or cardinality(private.permissions_of(v_uid))=0 then
    if tg_op='DELETE' then return old; else return new; end if;
  end if;
  if tg_op='DELETE' then v_row:=to_jsonb(old); else v_row:=to_jsonb(new); end if;
  v_key:=coalesce(v_row->>'id',v_row->>'user_id',v_row->>'group_id',v_row->>'thread_id','row');
  insert into private.admin_activity(actor,action,detail)
  values(v_uid,'staff write: '||lower(tg_op)||' '||tg_table_schema||'.'||tg_table_name,'record='||left(v_key,100));
  if tg_op='DELETE' then return old; else return new; end if;
end;
$$;

do $$
declare t text;
begin
  foreach t in array array['profiles','support_threads','support_messages','guest_support_tickets','message_reports','dh_announcements','money_transactions','group_conversations','group_members','messages','group_messages'] loop
    if to_regclass('public.'||t) is not null then
      execute format('drop trigger if exists audit_staff_write on public.%I',t);
      execute format('create trigger audit_staff_write after insert or update or delete on public.%I for each row execute function private.audit_staff_write()',t);
    end if;
  end loop;
end;
$$;
