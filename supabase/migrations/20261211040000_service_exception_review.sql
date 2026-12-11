-- Driver cancellation requests stay separate from the schedule status until approval.
alter table public.maintenance_notifications add column cancellation_request jsonb;

create function public.reset_service_exception_request() returns trigger
language plpgsql set search_path='' as $$
begin
 if tg_op='DELETE' then
  if old.status='pending' and old.cancellation_request->>'state'='pending' then
   raise exception '請先審核取消申請'; end if;
  return old;
 end if;
 if old.cancellation_request->>'state'='pending'
  and new.status is distinct from old.status and new.status in ('cancelled','canceled','returned')
  and new.cancellation_request->>'state' is distinct from 'approved' then
  raise exception '請從保養異況審核取消申請';
 end if;
 if new.driver_id is distinct from old.driver_id or new.vehicle_id is distinct from old.vehicle_id
    or new.service_date is distinct from old.service_date or new.service_time is distinct from old.service_time then
  new.cancellation_request := null;
 end if;
 return new;
end;
$$;
create trigger reset_service_exception_request before update of status, driver_id, vehicle_id, service_date, service_time or delete on public.maintenance_notifications
for each row execute function public.reset_service_exception_request();

create function public.service_exception_rows()
returns table(id uuid,notification_id uuid,source text,kind text,date date,"time" text,plate_no text,driver_name text,
 vendor text,content text,reason text,revision timestamptz,basis text)
language sql stable security definer set search_path='' set jit='off' as $$
 with local_time as (select statement_timestamp() at time zone 'Asia/Taipei' as stamp),
 scheduled as (
  select e.id,n.id as notification_id,'calendar'::text as source,e.event_date as date,e.event_time,e.updated_at as revision,
   coalesce(nullif(e.plate_no,''),v.plate_no) as plate_no,e.driver_id,e.vendor,e.content,e.vehicle_id
  from public.calendar_events e
  left join lateral (
   select no.* from public.maintenance_notifications no
   where no.id=e.maintenance_notification_id or no.service_schedule_id=e.id
   order by (no.id=e.maintenance_notification_id) desc nulls last,no.id limit 1
  ) n on true
  left join public.vehicles v on v.id=e.vehicle_id
  where e.event_type in ('maintenance','repair','tires') and e.completed_at is null and e.service_record_id is null
   and coalesce(e.status,'') not in ('completed','cancelled','canceled','returned')
   and (n.id is null or (n.status='pending' and n.cancellation_request->>'state' is distinct from 'pending'))
  union all
  select n.id,n.id,'notice',n.service_date,n.service_time,n.updated_at,v.plate_no,n.driver_id,n.vendor,n.content,n.vehicle_id
  from public.maintenance_notifications n left join public.vehicles v on v.id=n.vehicle_id
  where n.batch_id is null and n.vehicle_id is not null and n.status='pending'
   and n.cancellation_request->>'state' is distinct from 'pending'
   and not exists (select 1 from public.calendar_events e where e.id=n.service_schedule_id or e.maintenance_notification_id=n.id)
 ), due as (
  select s.*,md5(jsonb_build_array(s.date,s.event_time,s.driver_id,s.vehicle_id,s.vendor,s.content)::text) as basis
  from scheduled s cross join local_time t
  -- Include the seven days already visible at rollout, then keep new cases until reviewed.
  where s.date between date '2026-12-04' and t.stamp::date
   and s.date+coalesce(s.event_time,time '00:00')<=t.stamp
 )
 select n.id,n.id,'notice','cancel_request',n.service_date,n.service_time::text,
  coalesce(nullif(e.plate_no,''),v.plate_no),coalesce(d.name,'未指定'),n.vendor,left(n.content,500),
  n.cancellation_request->>'reason',n.updated_at,null
 from public.maintenance_notifications n
 left join public.drivers d on d.id=n.driver_id left join public.vehicles v on v.id=n.vehicle_id
 left join lateral (
  select c.plate_no,c.status,c.completed_at,c.service_record_id from public.calendar_events c
  where c.id=n.service_schedule_id or c.maintenance_notification_id=n.id
  order by (c.id=n.service_schedule_id) desc nulls last,c.id limit 1
 ) e on true
 where n.status in ('pending','returned') and n.cancellation_request->>'state'='pending'
  and coalesce(e.status,'') not in ('completed','cancelled','canceled') and e.completed_at is null and e.service_record_id is null
 union all
 select s.id,s.notification_id,s.source,'unreported',s.date,s.event_time::text,s.plate_no,coalesce(d.name,'未指定'),
  s.vendor,left(s.content,500),null,s.revision,s.basis from due s left join public.drivers d on d.id=s.driver_id
 where not exists (
  select 1 from public.service_management_operations o
  where o.kind='acknowledge_unreported' and o.reference_id=s.id and o.details->'before'->>'basis'=s.basis
   and o.details->'before'->>'source'=s.source
 );
$$;

create function public.service_exception_page(p_staff text,p_page integer,p_management boolean) returns jsonb
language plpgsql stable security definer set search_path='' set jit='off' as $$
declare actor jsonb:=public.service_management_actor(p_staff); today date:=(statement_timestamp() at time zone 'Asia/Taipei')::date;
 badge_eligible boolean:=p_staff='super-admin' or coalesce(actor->>'department_name','')='車輛事業部';
 begin
 if not (badge_eligible or p_management is true) then return jsonb_build_object('eligible',false);end if;
 if p_page<1 or p_page>10000 then raise exception '頁碼錯誤';end if;
 return (with pending as materialized(select * from public.service_exception_rows())
  select jsonb_build_object('eligible',true,'badge_eligible',badge_eligible,'day',today,'from',date '2026-12-04','page',p_page,'count',count(*),'total',count(*),
   'cancel_count',count(*) filter(where kind='cancel_request'),'unreported_count',count(*) filter(where kind='unreported'),
   'rows',coalesce((select jsonb_agg(to_jsonb(x)) from (
    select * from pending order by kind,date desc nulls last,"time" nulls last,id offset(p_page-1)*50 limit 50
   )x),'[]')) from pending);
end;
$$;

create or replace function public.service_today_pending(p_staff text,p_page integer default 1) returns jsonb
language sql stable security definer set search_path='' as $$
 select public.service_exception_page(p_staff,p_page,false);
$$;

revoke all on function public.service_exception_page(text,integer,boolean) from public,anon,authenticated;
grant execute on function public.service_exception_page(text,integer,boolean) to service_role;
revoke all on function public.service_exception_rows(),public.reset_service_exception_request() from public,anon,authenticated,service_role;

create or replace function public.service_management_action(p_kind text,p_id uuid,p_expected timestamptz,p_data jsonb,p_request uuid,p_staff text,p_driver uuid)returns jsonb language plpgsql security definer set search_path=''set jit='off'as $$
declare actor jsonb;prior public.service_management_operations;n public.maintenance_notifications;e public.calendar_events;b public.bom_parts;before_row jsonb;outcome jsonb;fingerprint text:=md5(jsonb_build_object('kind',p_kind,'id',p_id,'expected',p_expected,'data',p_data)::text);supplier text;code text;part_name text;price numeric;matches integer;photos uuid[];odometer numeric;stamp timestamptz:=clock_timestamp();begin
 if p_request is null or jsonb_typeof(p_data)<>'object'or octet_length(p_data::text)>15000 then raise exception '操作格式錯誤';end if;
 if p_kind='driver_cancel'then select jsonb_build_object('id',id,'name',name,'actor_type','driver')into actor from public.drivers where id=p_driver;if actor is null then raise exception using errcode='42501',message='司機身分無效';end if;
 else actor:=public.service_management_actor(p_staff);end if;
 perform pg_advisory_xact_lock(hashtextextended(p_request::text,0));select * into prior from public.service_management_operations where id=p_request;
 if found then if prior.fingerprint<>fingerprint or prior.actor->>'id'<>actor->>'id'or prior.actor->>'actor_type'<>actor->>'actor_type'then raise exception '操作識別碼已使用';end if;return prior.result;end if;
 if p_kind='bom_quick'then
  supplier:=btrim(p_data->>'supplier');code:=btrim(p_data->>'part_no');part_name:=btrim(p_data->>'name');
  if nullif(supplier,'')is null or nullif(code,'')is null or nullif(part_name,'')is null or length(code)>100 or length(part_name)>200 or length(supplier)>150 then raise exception '請填寫保養廠、料號與名稱';end if;
  if not exists(select 1 from public.insurance_partners where active and partner_type='repair_shop'and name=supplier)then raise exception '請選擇廠商管理的啟用保養廠';end if;
  if coalesce(p_data->>'unit_price','')!~'^\d{1,9}(\.\d{1,2})?$'then raise exception '單價請輸入有效的非負金額';end if;price:=(p_data->>'unit_price')::numeric;
  perform pg_advisory_xact_lock(hashtextextended(supplier||':'||lower(regexp_replace(code,'\s','','g')),0));
  select count(*)into matches from public.bom_parts where bom_parts.supplier=btrim(p_data->>'supplier')and lower(regexp_replace(part_no,'\s','','g'))=lower(regexp_replace(code,'\s','','g'));
  if matches>1 then raise exception 'BOM已有重複料號，請先核對';end if;
  if matches=1 then select * into b from public.bom_parts where bom_parts.supplier=btrim(p_data->>'supplier')and lower(regexp_replace(part_no,'\s','','g'))=lower(regexp_replace(code,'\s','','g'));if to_jsonb(b)->>'active'='false'then raise exception '料號已停用，請由BOM管理核對';end if;
  else insert into public.bom_parts(supplier,part_no,name,unit_price)values(supplier,code,part_name,price)returning * into b;end if;
  outcome:=jsonb_build_object('part',to_jsonb(b),'created',matches=0);
  insert into public.service_management_operations values(p_request,p_kind,b.id,actor,fingerprint,p_data,outcome,stamp);return outcome;
 end if;
 if p_kind='acknowledge_unreported' then
  if nullif(btrim(p_data->>'reason'),'') is null or length(p_data->>'reason')>500 then raise exception '請填寫查核說明（500字以內）'; end if;
  if p_data->>'source'='calendar' then
   perform 1 from public.calendar_events where id=p_id for update;
  elsif p_data->>'source'='notice' then
   perform 1 from public.maintenance_notifications where id=p_id for update;
  else raise exception '查核來源錯誤'; end if;
  select to_jsonb(r) into before_row from public.service_exception_rows() r
   where r.id=p_id and r.source=p_data->>'source' and r.kind='unreported';
  if before_row is null or (before_row->>'revision')::timestamptz is distinct from p_expected then
   raise exception using errcode='40001',message='異況已更新，請重新整理';
  end if;
  outcome:=jsonb_build_object('reviewed',true);
  insert into public.service_management_operations values
   (p_request,p_kind,p_id,actor,fingerprint,p_data||jsonb_build_object('before',before_row),outcome,stamp);
  return outcome;
 end if;
 if p_kind not in('driver_cancel','admin_complete','review_cancel','acknowledge_unreported')then raise exception '不支援的操作';end if;
 select * into n from public.maintenance_notifications where id=p_id;
 select * into e from public.calendar_events where maintenance_notification_id=p_id or id=n.service_schedule_id order by id limit 1 for update;
 select * into n from public.maintenance_notifications where id=p_id for update;
 if n.id is null then raise exception '找不到保養通知';end if;
 if n.updated_at is distinct from p_expected then raise exception using errcode='40001',message='通知已更新，請重新整理';end if;
 if n.status not in('pending','returned')or e.completed_at is not null or e.service_record_id is not null or e.status in('cancelled','canceled','completed')then raise exception '此通知已完成或取消，請重新整理';end if;
 if n.batch_id is not null and p_kind='admin_complete'then raise exception '群發通知請使用原群發處理流程';end if;
 if(select count(*)from public.calendar_events where maintenance_notification_id=p_id or id=n.service_schedule_id)>1 then raise exception '通知排程關聯異常，請先核對';end if;
 if e.id is not null and(e.driver_id is distinct from n.driver_id or e.vehicle_id is distinct from n.vehicle_id)then raise exception '通知與排程指派不一致，請先核對';end if;
 before_row:=jsonb_build_object('notification',to_jsonb(n),'event',to_jsonb(e));
 if p_kind='driver_cancel' then
  if n.driver_id is distinct from p_driver then raise exception using errcode='42501',message='只能申請取消本人的保養通知'; end if;
  if n.cancellation_request->>'state'='pending' then raise exception using errcode='40001',message='此通知已有待審核的取消申請'; end if;
  if nullif(btrim(p_data->>'reason'),'') is null or length(p_data->>'reason')>500 then raise exception '請填寫取消原因（500字以內）'; end if;
  update public.maintenance_notifications set
   cancellation_request=jsonb_build_object('state','pending','reason',btrim(p_data->>'reason'),'requested_at',stamp),
   updated_at=stamp where id=n.id returning * into n;
 elsif p_kind='review_cancel' then
  if n.cancellation_request->>'state' is distinct from 'pending' then raise exception using errcode='40001',message='取消申請已處理，請重新整理'; end if;
  if p_data->>'decision'='approve' then
   update public.maintenance_notifications set
    status='cancelled',cancelled_reason=cancellation_request->>'reason',cancelled_at=stamp,cancelled_by=actor,
    cancellation_request=cancellation_request||jsonb_build_object('state','approved','reviewed_at',stamp),updated_at=stamp
    where id=n.id returning * into n;
   if e.id is not null then update public.calendar_events set status='cancelled',updated_at=stamp where id=e.id returning * into e; end if;
  elsif p_data->>'decision'='reject' then
   if nullif(btrim(p_data->>'reason'),'') is null or length(p_data->>'reason')>500 then raise exception '請填寫駁回原因（500字以內）'; end if;
   update public.maintenance_notifications set
    cancellation_request=cancellation_request||jsonb_build_object('state','rejected','reviewed_at',stamp,'review_reason',btrim(p_data->>'reason')),
    updated_at=stamp where id=n.id returning * into n;
  else raise exception '請選擇審核結果'; end if;
 else
  if(p_data->>'odometer')is null or(p_data->>'odometer')!~'^\d{1,8}(\.\d{1,2})?$'then raise exception '請輸入有效完成里程';end if;odometer:=(p_data->>'odometer')::numeric;if odometer>10000000 then raise exception '完成里程超過範圍';end if;
  if exists(select 1 from jsonb_each_text(coalesce(p_data->'record','{}'))x where x.key in('driver_id','vehicle_id','service_date','vendor','content')and coalesce(x.value,'')is distinct from coalesce(to_jsonb(n)->>x.key,''))or p_data->'record'?'service_time'and left(coalesce(p_data->'record'->>'service_time',''),5)is distinct from left(coalesce(n.service_time::text,''),5)then raise exception '請先儲存改派或保養資料異動，再標示完成';end if;
  if jsonb_typeof(p_data->'photos')<>'array'or jsonb_array_length(p_data->'photos')>6 then raise exception '照片格式錯誤';end if;
  select coalesce(array_agg(value::uuid),array[]::uuid[])into photos from jsonb_array_elements_text(p_data->'photos');
  if cardinality(photos)<>(select count(distinct id)from unnest(photos)id)then raise exception '照片不可重複';end if;
  perform 1 from public.hey_operation_photos where id=any(photos)order by id for update;
  if(select count(*)from public.hey_operation_photos where id=any(photos)and purpose='service'and reference_id=n.id and driver_id=n.driver_id and committed_to is null)<>cardinality(photos)then raise exception '請確認照片歸屬及是否已使用';end if;
  if cardinality(photos)<>(select count(distinct slot)from public.hey_operation_photos where id=any(photos))then raise exception '照片位置不可重複';end if;
  insert into public.service_management_operations values(p_request,p_kind,n.id,actor,fingerprint,p_data||jsonb_build_object('before',before_row),null,stamp);
  update public.hey_operation_photos set committed_to=n.id where id=any(photos);
  update public.maintenance_notifications set status='completed',completed_at=stamp,completed_odometer=odometer,completed_by=actor,work_order_pending=not exists(select 1 from public.hey_operation_photos where id=any(photos)and slot='work_order'),updated_at=stamp where id=n.id returning * into n;
  if e.id is not null then update public.calendar_events set status='completed',completed_at=stamp,completed_odometer=odometer,updated_at=stamp where id=e.id returning * into e;end if;
 end if;
 outcome:=jsonb_build_object('notification',to_jsonb(n),'event',to_jsonb(e));
 if p_kind in('driver_cancel','review_cancel')then insert into public.service_management_operations values(p_request,p_kind,n.id,actor,fingerprint,p_data||jsonb_build_object('before',before_row),outcome,stamp);
 else update public.service_management_operations set result=outcome where id=p_request;end if;
 return outcome;
end;$$;
