-- Seasonal site theme chosen from the admin panel (none, newyear, christmas, halloween, valentines, easter, bonfire, summer).
alter table private.app_settings add column if not exists site_season text not null default 'none'
  check (site_season in ('none','newyear','christmas','halloween','valentines','easter','bonfire','summer'));

create or replace function public.get_site_season()
returns text language sql stable security definer set search_path to 'pg_catalog','private' as $$
  select coalesce((select site_season from private.app_settings where id = true), 'none')
$$;

create or replace function public.admin_panel_set_site_season(p_season text)
returns text language plpgsql security definer set search_path to 'pg_catalog','public','private','auth' as $$
begin
  if not private.can('maintenance') then
    raise exception 'Unlock the admin panel before changing the seasonal theme' using errcode = '42501';
  end if;
  if p_season not in ('none','newyear','christmas','halloween','valentines','easter','bonfire','summer') then
    raise exception 'Unknown season' using errcode = '22023';
  end if;
  update private.app_settings set site_season = p_season, updated_at = now(), updated_by = auth.uid() where id = true;
  return p_season;
end $$;

revoke all on function public.get_site_season() from public;
grant execute on function public.get_site_season() to anon, authenticated;
revoke all on function public.admin_panel_set_site_season(text) from public, anon;
grant execute on function public.admin_panel_set_site_season(text) to authenticated;
