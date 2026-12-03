create table public.line_notification_deliveries(
 id uuid primary key default gen_random_uuid(),event_key text not null,driver_id uuid not null,
 status text not null default 'pending'check(status in('pending','accepted','failed','unbound')),
 attempts integer not null default 1,lease uuid not null default gen_random_uuid(),
 claimed_at timestamptz not null default clock_timestamp(),finished_at timestamptz,
 error_code text,request_id text,unique(event_key,driver_id));
alter table public.line_notification_deliveries enable row level security;
revoke all on public.line_notification_deliveries from public,anon,authenticated,service_role;
create function public.line_delivery_claim(p_event text,p_driver uuid)returns jsonb language plpgsql security definer set search_path=''as $$declare r public.line_notification_deliveries;begin
 if nullif(p_event,'')is null or length(p_event)>200 or p_driver is null then raise exception 'Invalid notification';end if;
 insert into public.line_notification_deliveries(event_key,driver_id)values(p_event,p_driver)on conflict do nothing returning * into r;
 if r.id is not null then return to_jsonb(r)||'{"claimed":true}'::jsonb;end if;
 select * into r from public.line_notification_deliveries where event_key=p_event and driver_id=p_driver for update;
 if r.status='accepted'or r.status='pending'and r.claimed_at>clock_timestamp()-interval '2 minutes'then return to_jsonb(r)||'{"claimed":false}'::jsonb;end if;
 update public.line_notification_deliveries set status='pending',attempts=attempts+1,lease=gen_random_uuid(),claimed_at=clock_timestamp(),finished_at=null,error_code=null where id=r.id returning * into r;
 return to_jsonb(r)||'{"claimed":true}'::jsonb;end;$$;
create function public.line_delivery_finish(p_id uuid,p_lease uuid,p_status text,p_error text,p_request text)returns void language plpgsql security definer set search_path=''as $$begin
 if p_status not in('accepted','failed','unbound')then raise exception 'Invalid notification result';end if;
 update public.line_notification_deliveries set status=p_status,error_code=left(p_error,80),request_id=left(p_request,120),finished_at=clock_timestamp()where id=p_id and lease=p_lease and status='pending';end;$$;
revoke all on function public.line_delivery_claim(text,uuid),public.line_delivery_finish(uuid,uuid,text,text,text)from public,anon,authenticated;
grant execute on function public.line_delivery_claim(text,uuid),public.line_delivery_finish(uuid,uuid,text,text,text)to service_role;
notify pgrst,'reload schema';
