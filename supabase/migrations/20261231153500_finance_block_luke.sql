-- NS Finance: owners only, except @luke_r (agreed with Danny 31 Dec 2026). Luke keeps all other admin access.
-- Already applied to the live project.
create or replace function private.can_use_finance()
returns boolean language sql stable security definer set search_path to '' as $$
  select private.is_dh_admin()
     and coalesce((select auth.uid()) <> '504c9e69-5afd-4153-8a42-f5be61840c66'::uuid, false)
$$;
revoke all on function private.can_use_finance() from public;
grant execute on function private.can_use_finance() to authenticated;

create or replace function public.my_finance_access()
returns boolean language sql stable security definer set search_path to '' as $$ select private.can_use_finance() $$;
revoke all on function public.my_finance_access() from public, anon;
grant execute on function public.my_finance_access() to authenticated;

alter policy "D H admins read finance" on public.money_transactions using ((select private.can_use_finance()));
alter policy "D H admins update finance" on public.money_transactions using ((select private.can_use_finance())) with check ((select private.can_use_finance()));
alter policy "D H admins delete finance" on public.money_transactions using ((select private.can_use_finance()));
alter policy "D H admins add finance" on public.money_transactions with check (((select private.can_use_finance()) and (created_by = (select auth.uid()))));
