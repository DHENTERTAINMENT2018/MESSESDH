grant select on public.profiles to service_role;
grant select, update, delete on public.group_conversations to service_role;
grant select on public.group_members to service_role;

-- Return false on a wrong password so the failed attempt is saved
-- (raising an error rolled the counter back, so the lockout never applied).
do $$
declare d text := pg_get_functiondef('public.admin_panel_unlock(text)'::regprocedure);
begin
  d := replace(d, 'raise exception ''Incorrect admin password'';', 'return false;');
  execute d;
end $$;
