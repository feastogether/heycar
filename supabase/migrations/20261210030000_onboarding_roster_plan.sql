-- Read onboarding plans without changing formal vehicle assignments or driver history.
create function public.onboarding_roster_plan(p_progress jsonb)returns jsonb language plpgsql immutable set search_path='' as $$
declare p jsonb:=p_progress;plate text;effective date;date_text text;begin
 if jsonb_typeof(p)='string'then begin p:=(p#>>'{}')::jsonb;exception when others then return null;end;end if;
 if jsonb_typeof(p)is distinct from 'object'then return null;end if;
 plate:=upper(regexp_replace(btrim(coalesce(p->>'vehicle_plate','')),'[[:space:]]','','g'));
 if plate!~'^[A-Z0-9-]{2,20}$'then return null;end if;
 date_text:=coalesce(nullif(p->>'delivery_at',''),nullif(p->>'vehicle_confirmed_at',''));
 begin if date_text~'^\d{4}-\d{2}-\d{2}$'then effective:=date_text::date;end if;exception when others then effective:=null;end;
 return jsonb_build_object('plate',plate,'effective_on',effective,'closed',nullif(btrim(p->>'completed_at'),'')is not null);
end;$$;
create or replace function public.driver_roster_vehicles()returns jsonb language sql stable security definer set search_path='' set jit='off' as $$
with base(value)as materialized(with current_links as materialized(select * from public.driver_vehicle_links((statement_timestamp()at time zone 'Asia/Taipei')::date)),
history as materialized(select v.id,v.plate_no,coalesce(v.model,'')as model,public.vehicle_assignment_history(jsonb_build_object('driver_history',v.driver_history))as entries from public.vehicles v),
entries as materialized(select h.id,h.plate_no,h.model,e.value as record,public.vehicle_assignment_day(e.value->>'start_at')as effective_on from history h cross join lateral jsonb_array_elements(h.entries)e),
names as materialized(select name,min(id::text)::uuid as id from public.drivers group by name having count(*)=1),
future_links as materialized(select d.id as driver_id,e.id as vehicle_id,e.plate_no,e.model,e.effective_on from entries e join public.drivers d on e.record->>'driver_id'=d.id::text where nullif(btrim(e.record->>'driver_id'),'')is not null and e.effective_on>(statement_timestamp()at time zone 'Asia/Taipei')::date
union select n.id,e.id,e.plate_no,e.model,e.effective_on from entries e join names n on btrim(e.record->>'driver_name')=n.name where nullif(btrim(e.record->>'driver_id'),'')is null and e.effective_on>(statement_timestamp()at time zone 'Asia/Taipei')::date),
upcoming as(select f.* from future_links f where not exists(select 1 from current_links c where c.driver_id=f.driver_id)and effective_on=(select min(x.effective_on)from future_links x where x.driver_id=f.driver_id))
select coalesce(jsonb_agg(to_jsonb(x)order by x.plate_no),'[]'::jsonb)from(select driver_id,vehicle_id,plate_no,model,false as upcoming,null::date as effective_on from current_links union all select driver_id,vehicle_id,plate_no,model,true,effective_on from upcoming)x),
links as materialized(select x.value from base cross join lateral jsonb_array_elements(base.value)x),
progress as materialized(select d.id,d.driver_status,d.onboarding_completed_at,public.onboarding_roster_plan(d.onboarding_progress)as plan from public.drivers d where btrim(d.driver_status)in('待上線','跑趟中')),
lookup as materialized(select regexp_replace(upper(plate_no),'[-[:space:]]','','g')as key,min(id::text)::uuid as vehicle_id,max(plate_no)as plate_no,max(model)as model from public.vehicles group by regexp_replace(upper(plate_no),'[-[:space:]]','','g')having count(*)=1),
planned as(select jsonb_build_object('driver_id',p.id,'vehicle_id',v.vehicle_id,'plate_no',coalesce(v.plate_no,p.plan->>'plate'),'model',coalesce(v.model,''),'upcoming',true,'effective_on',p.plan->>'effective_on','onboarding_planned',true)as value from progress p left join lookup v on v.key=replace(p.plan->>'plate','-','')
 where p.plan is not null
 and not exists(select 1 from links l where l.value->>'driver_id'=p.id::text and regexp_replace(upper(l.value->>'plate_no'),'[-[:space:]]','','g')=replace(p.plan->>'plate','-',''))
 and(p.driver_status='待上線'or not exists(select 1 from links l where l.value->>'driver_id'=p.id::text)))
select coalesce(jsonb_agg(x.value order by x.value->>'plate_no'),'[]'::jsonb)from(select value from links union all select value from planned)x
$$;
create or replace function public.driver_roster_stamp(p_month date)returns text language sql stable security definer set search_path='' set jit='off' as $$
select md5(coalesce(string_agg(value,'|'order by value),''))from(
select 'r:'||id::text||':'||revision::text as value from public.driver_reporting_submissions where month=p_month
union all select 'n:'||driver_id::text||':'||work_on::text||':'||revision::text from public.driver_roster_notes where work_on>=p_month and work_on<(p_month+interval '1 month')
union all select 's:'||driver_id::text||':'||revision::text from public.driver_roster_shifts where month=p_month
union all select 'p:'||driver_id::text||':'||revision::text from public.driver_roster_profiles
union all select 'd:'||id::text||':'||coalesce(d.name,'')||':'||coalesce(d.region,'')||':'||coalesce(driver_status,'')||':'||coalesce(dealer_partner_id::text,'')||':'||coalesce(fleet_name,'')from public.drivers d
union all select 'op:'||d.id::text||':'||coalesce(d.onboarding_completed_at::text,'')||':'||md5(coalesce(public.onboarding_roster_plan(d.onboarding_progress)::text,''))from public.drivers d where btrim(driver_status)in('待上線','跑趟中')
union all select 'v:'||(statement_timestamp()at time zone 'Asia/Taipei')::date::text||':'||md5(jsonb_build_object('id',v.id,'plate',v.plate_no,'assignment',public.vehicle_assignment_stamp(jsonb_build_object('driver_history',v.driver_history,'current_driver_id',v.current_driver_id,'assigned_driver_names',v.assigned_driver_names,'model',v.model)),'model',jsonb_build_object('driver_history',v.driver_history,'current_driver_id',v.current_driver_id,'assigned_driver_names',v.assigned_driver_names,'model',v.model)->>'model')::text)from public.vehicles v
union all select 'month:'||month::text||':'||revision::text from public.driver_reporting_months where month=p_month
union all select 'partner:'||id::text||':'||md5(jsonb_build_object('name',name,'active',active,'type',partner_type,'reporting',frontend_permissions->'driverReporting')::text)from public.insurance_partners
union all select 'c:'||md5(to_jsonb(c)::text)from public.calendar_events c where event_date>=p_month and event_date<(p_month+interval '1 month')and event_type in('maintenance','repair','tires'))s
$$;
revoke all on function public.onboarding_roster_plan(jsonb),public.driver_roster_vehicles(),public.driver_roster_stamp(date)from public,anon,authenticated;
grant execute on function public.onboarding_roster_plan(jsonb),public.driver_roster_vehicles(),public.driver_roster_stamp(date)to service_role;
notify pgrst,'reload schema';
