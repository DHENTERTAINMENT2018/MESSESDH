create table if not exists public.guest_support_tickets(id uuid primary key default gen_random_uuid(),email text not null,subject text not null,body text not null,status text not null default 'open' check(status in ('open','closed')),created_at timestamptz not null default now());
alter table public.guest_support_tickets enable row level security;
revoke all on public.guest_support_tickets from public,anon,authenticated;
create or replace function public.submit_guest_support_ticket(p_email text,p_subject text,p_body text) returns uuid language plpgsql security definer set search_path to '' as $function$
declare v_id uuid;v_email text;begin
 v_email:=lower(trim(coalesce(p_email,'')));
 if length(v_email)>254 or v_email !~ '^[A-Za-z0-9.!#$%&''*+/=?^_`{|}~-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$' then raise exception 'Enter a valid email address';end if;
 if p_subject is null or length(trim(p_subject))<3 or length(trim(p_subject))>120 then raise exception 'Subject must be 3 to 120 characters';end if;
 if p_body is null or length(trim(p_body))<1 or length(p_body)>4000 then raise exception 'Message must be 1 to 4000 characters';end if;
 if (select count(*) from public.guest_support_tickets where email=v_email and created_at>now()-interval '1 hour')>=3 then raise exception 'Too many support requests from this email address. Please try again later.';end if;
 insert into public.guest_support_tickets(email,subject,body) values(v_email,trim(p_subject),trim(p_body)) returning id into v_id;return v_id;
end $function$;
revoke all on function public.submit_guest_support_ticket(text,text,text) from public;grant execute on function public.submit_guest_support_ticket(text,text,text) to anon,authenticated;
create or replace function public.admin_panel_guest_support_tickets() returns table(ticket_id uuid,email text,subject text,body text,status text,created_at timestamptz) language plpgsql security definer set search_path to 'pg_catalog','public','private','auth' as $function$
begin if not private.can('support') then raise exception 'Admin panel locked';end if;return query select t.id,t.email,t.subject,t.body,t.status,t.created_at from public.guest_support_tickets t order by t.created_at desc limit 100;end $function$;
revoke all on function public.admin_panel_guest_support_tickets() from public,anon;grant execute on function public.admin_panel_guest_support_tickets() to authenticated;