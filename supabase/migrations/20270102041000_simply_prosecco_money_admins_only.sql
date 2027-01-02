-- Apply after the app that uses sp_staff_data() is live.
-- Takings, fees and stock costs sit in these tables, so only Simply Prosecco admins read them directly.
alter policy "sp members read" on public.sp_events using (public.sp_role()='admin');
alter policy "sp members read" on public.sp_products using (public.sp_role()='admin');
alter policy "sp members read" on public.sp_stock_moves using (public.sp_role()='admin');
alter policy "sp members read" on public.sp_event_staff using (public.sp_role()='admin');
