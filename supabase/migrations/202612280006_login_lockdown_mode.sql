alter table private.app_settings
  add column if not exists login_disabled boolean not null default false,
  add column if not exists login_lockdown_message text not null default 'PLEASE RETURN LATER — NS MESSENGER IS TEMPORARILY UNAVAILABLE WHILE WE CARRY OUT IMPORTANT IMPROVEMENTS.';

create or replace function public.get_maintenance_status()
returns jsonb language sql stable security definer
set search_path = 'pg_catalog', 'private'
as $function$
  select jsonb_build_object(
    'enabled', coalesce(s.maintenance_enabled, false),
    'deleted', coalesce(s.site_deleted, false),
    'message', coalesce(s.maintenance_message, 'D.H Messenger is temporarily unavailable while essential maintenance is carried out.'),
    'login_disabled', coalesce(s.login_disabled, false),
    'login_message', coalesce(s.login_lockdown_message, 'PLEASE RETURN LATER — NS MESSENGER IS TEMPORARILY UNAVAILABLE WHILE WE CARRY OUT IMPORTANT IMPROVEMENTS.')
  )
  from (select true) seed left join private.app_settings s on s.id = true
$function$;

create or replace function public.admin_panel_set_login_lockdown(p_enabled boolean,p_message text default null)
returns jsonb language plpgsql security definer
set search_path = 'pg_catalog', 'public', 'private', 'auth'
as $function$
declare v_message text;
begin
  if not private.can('maintenance') then
    raise exception 'Unlock the admin panel before changing login lockdown' using errcode = '42501';
  end if;
  v_message := left(coalesce(nullif(trim(p_message), ''),
    'PLEASE RETURN LATER — NS MESSENGER IS TEMPORARILY UNAVAILABLE WHILE WE CARRY OUT IMPORTANT IMPROVEMENTS.'), 240);
  update private.app_settings set login_disabled=p_enabled,login_lockdown_message=v_message,
    updated_at=now(),updated_by=auth.uid() where id=true;
  return jsonb_build_object('login_disabled',p_enabled,'login_message',v_message);
end;
$function$;

revoke all on function public.admin_panel_set_login_lockdown(boolean,text) from public,anon;
grant execute on function public.admin_panel_set_login_lockdown(boolean,text) to authenticated;
