-- Simply Prosecco upgrade. Only adds things and tightens who can see money: no data is removed.

-- 1. Paid hours on a shift, so an event's profit can include wages.
alter table public.sp_event_staff add column if not exists hours numeric(6,2) check (hours is null or hours between 0 and 200);

-- 2. Loading the van and taking the stock off the shelves now happen together, or not at all.
--    Runs with the caller's own rights, so only Simply Prosecco admins can do it.
create or replace function public.sp_mark_loaded(p_event uuid)
returns boolean language plpgsql set search_path to '' as $$
begin
 update public.sp_events set loaded_at=now() where id=p_event and loaded_at is null;
 if not found then return false; end if;
 insert into public.sp_stock_moves(product_id,qty,kind,unit_cost,event_id)
  select l.product_id,-l.loaded,'load',p.unit_cost,p_event from public.sp_event_load l join public.sp_products p on p.id=l.product_id
  where l.event_id=p_event and l.loaded>0;
 return true;
end $$;
revoke all on function public.sp_mark_loaded(uuid) from public, anon;
grant execute on function public.sp_mark_loaded(uuid) to authenticated;

-- 3. What staff can see: events, load lists and stock counts, with every money figure left out.
create or replace function public.sp_staff_data()
returns jsonb language sql stable security definer set search_path to '' as $$
 select case when public.sp_role() is null then null else jsonb_build_object(
  'vans',(select coalesce(jsonb_agg(jsonb_build_object('id',v.id,'name',v.name,'reg',v.reg,'active',v.active) order by v.name),'[]') from public.sp_vehicles v),
  'products',(select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'name',p.name,'category',p.category,'unit',p.unit,'min_level',p.min_level,'active',p.active) order by p.category,p.name),'[]') from public.sp_products p),
  'levels',(select coalesce(jsonb_agg(jsonb_build_object('product_id',l.product_id,'on_hand',l.on_hand,'held',l.held)),'[]') from public.sp_stock_levels l),
  'events',(select coalesce(jsonb_agg(jsonb_build_object('id',e.id,'name',e.name,'venue',e.venue,'start_date',e.start_date,'end_date',e.end_date,'hours',e.hours,'status',e.status,'vehicle_id',e.vehicle_id,'attendance',e.attendance,'notes',e.notes,'loaded_at',e.loaded_at) order by e.start_date),'[]') from public.sp_events e),
  'eventStaff',(select coalesce(jsonb_agg(jsonb_build_object('id',s.id,'event_id',s.event_id,'shift',s.shift,'status',s.status) order by s.created_at),'[]') from public.sp_event_staff s),
  'eventLoad',(select coalesce(jsonb_agg(jsonb_build_object('id',l.id,'event_id',l.event_id,'product_id',l.product_id,'need',l.need,'loaded',l.loaded)),'[]') from public.sp_event_load l),
  'moves',(select coalesce(jsonb_agg(jsonb_build_object('id',m.id,'product_id',m.product_id,'event_id',m.event_id,'qty',m.qty,'kind',m.kind,'created_at',m.created_at) order by m.created_at desc),'[]') from (select * from public.sp_stock_moves order by created_at desc limit 300) m)
 ) end;
$$;
revoke all on function public.sp_staff_data() from public, anon;
grant execute on function public.sp_staff_data() to authenticated;
