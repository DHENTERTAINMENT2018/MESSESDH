-- Restore the minimum authenticated client privileges required by the app.
-- RLS policies continue to enforce row ownership and conversation participation.
grant select, insert on public.conversations to authenticated;
grant select, insert on public.messages to authenticated;
grant select, insert, update on public.private_keys to authenticated;
grant update (public_key) on public.profiles to authenticated;
-- No table access is granted to anon; email remains unavailable to authenticated users.
