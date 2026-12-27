-- Remove inherited broad table/column grants first, then grant only the app's required operations.
revoke all on table public.profiles, public.conversations, public.messages, public.private_keys from public, anon, authenticated;
revoke all (id,email,display_name,role,public_key,created_at,username) on table public.profiles from public, anon, authenticated;
revoke all (id,user_a,user_b,created_at) on table public.conversations from public, anon, authenticated;
revoke all (id,conversation_id,sender_id,created_at,iv,ciphertext) on table public.messages from public, anon, authenticated;
revoke all (user_id,private_key_blob,private_key_salt,private_key_iv,created_at) on table public.private_keys from public, anon, authenticated;

grant select (id,username,display_name,role,public_key,created_at) on public.profiles to authenticated;
grant update (public_key) on public.profiles to authenticated;
grant select, insert on public.conversations to authenticated;
grant select, insert on public.messages to authenticated;
grant select, insert, update on public.private_keys to authenticated;
