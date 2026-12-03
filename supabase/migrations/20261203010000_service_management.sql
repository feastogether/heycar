-- Additive completion/cancellation provenance. Do not manufacture work orders or change vehicle/driver history.
alter table public.maintenance_notifications add column cancelled_reason text,add column cancelled_at timestamptz,add column cancelled_by jsonb,add column completed_by jsonb;
alter table public.hey_operation_photos add column uploaded_by jsonb;
create table public.service_management_operations(id uuid primary key,kind text not null,reference_id uuid,actor jsonb not null,fingerprint text not null,details jsonb not null,result jsonb,created_at timestamptz not null default clock_timestamp());
create index service_management_reference on public.service_management_operations(reference_id,kind);
alter table public.service_management_operations enable row level security;
revoke all on public.service_management_operations from public,anon,authenticated,service_role;
create function public.service_management_actor(p_staff text)returns jsonb language plpgsql stable security definer set search_path=''as $$declare actor jsonb;begin
 if p_staff='super-admin'then return jsonb_build_object('id',p_staff,'name','最高管理員','actor_type','admin');end if;
 select jsonb_build_object('id',u.id,'name',u.name,'actor_type','admin','department_name',d.name)into actor from public.admin_users u left join public.staff_departments d on d.id=u.department_id and d.deleted_at is null where u.id::text=p_staff and u.active;
 if actor is null then raise exception using errcode='42501',message='員工帳號未啟用';end if;return actor;end;$$;
create or replace function public.hey_require_service_photos()returns trigger language plpgsql security definer set search_path=''as $$declare expected text[];actual text[];begin
 if old.status is distinct from 'completed'and new.status='completed'and new.batch_id is null then
  -- Only a currently executing private admin transaction can authorize optional photos. Client flags cannot.
  if exists(select 1 from public.service_management_operations o where o.reference_id=new.id and o.kind='admin_complete'and o.result is null and(o.details->>'odometer')::numeric=new.completed_odometer and o.actor->>'actor_type'='admin')then return new;end if;
  expected:=case when new.work_order_pending then array['tire_fl','tire_fr','tire_rl','tire_rr','odometer']else array['tire_fl','tire_fr','tire_rl','tire_rr','odometer','work_order']end;
  select array_agg(distinct slot order by slot)into actual from public.hey_operation_photos where purpose='service'and reference_id=new.id and driver_id=new.driver_id and committed_to=new.id;
  if actual is distinct from array(select x from unnest(expected)x order by x)then raise exception '請先完成四顆輪胎及儀表里程照片，並拍攝工單或註記尚未有工單';end if;
 end if;return new;end;$$;

create function public.service_management_action(p_kind text,p_id uuid,p_expected timestamptz,p_data jsonb,p_request uuid,p_staff text,p_driver uuid)returns jsonb language plpgsql security definer set search_path=''set jit='off'as $$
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
 if p_kind not in('driver_cancel','admin_complete')then raise exception '不支援的操作';end if;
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
 if p_kind='driver_cancel'then
  if n.driver_id is distinct from p_driver then raise exception using errcode='42501',message='只能取消本人的保養通知';end if;
  if nullif(btrim(p_data->>'reason'),'')is null or length(p_data->>'reason')>500 then raise exception '請填寫取消原因（500字以內）';end if;
  update public.maintenance_notifications set status='cancelled',cancelled_reason=btrim(p_data->>'reason'),cancelled_at=stamp,cancelled_by=actor,updated_at=stamp where id=n.id returning * into n;
  if e.id is not null then update public.calendar_events set status='cancelled',updated_at=stamp where id=e.id returning * into e;end if;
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
 if p_kind='driver_cancel'then insert into public.service_management_operations values(p_request,p_kind,n.id,actor,fingerprint,p_data||jsonb_build_object('before',before_row),outcome,stamp);
 else update public.service_management_operations set result=outcome where id=p_request;end if;
 return outcome;
end;$$;

create function public.guard_final_service_notification()returns trigger language plpgsql set search_path=''as $$begin
 if old.status in('completed','cancelled','canceled')and new.status is distinct from old.status then raise exception '已完成或取消的保養通知不能重新開啟';end if;
 if old.status='completed'and(new.driver_id is distinct from old.driver_id or new.vehicle_id is distinct from old.vehicle_id)then raise exception '已完成通知不能改派車輛或司機';end if;return new;end;$$;
create trigger guard_final_service_notification before update on public.maintenance_notifications for each row execute function public.guard_final_service_notification();
create function public.service_admin_photo_target(p_id uuid,p_staff text)returns jsonb language plpgsql stable security definer set search_path=''as $$declare n public.maintenance_notifications;begin perform public.service_management_actor(p_staff);select * into n from public.maintenance_notifications where id=p_id;if n.id is null or n.status<>'pending'or n.batch_id is not null or n.driver_id is null then raise exception '找不到可上傳照片的待處理保養通知';end if;return jsonb_build_object('driver_id',n.driver_id);end;$$;
create function public.service_admin_record_photo(p_id uuid,p_driver uuid,p_purpose text,p_reference uuid,p_slot text,p_path text,p_mime text,p_size integer,p_sha text,p_staff text)returns jsonb language plpgsql security definer set search_path=''as $$declare actor jsonb:=public.service_management_actor(p_staff);photo jsonb;target jsonb;begin
 target:=public.service_admin_photo_target(p_reference,p_staff);if p_purpose<>'service'or target->>'driver_id'<>p_driver::text then raise exception '保養照片歸屬錯誤';end if;
 photo:=public.hey_record_photo(p_id,p_driver,p_purpose,p_reference,p_slot,p_path,p_mime,p_size,p_sha);
 if photo->'uploaded_by'is not null and photo->'uploaded_by'<>'null'::jsonb and photo->'uploaded_by'->>'id'<>p_staff then raise exception '照片已由其他人建立';end if;
 update public.hey_operation_photos set uploaded_by=actor where id=p_id returning to_jsonb(hey_operation_photos)into photo;return photo;
end;$$;

create function public.service_today_pending(p_staff text,p_page integer default 1)returns jsonb language plpgsql stable security definer set search_path=''set jit='off'as $$declare actor jsonb:=public.service_management_actor(p_staff);today date:=(statement_timestamp()at time zone 'Asia/Taipei')::date;result jsonb;begin
 if p_staff<>'super-admin'and coalesce(actor->>'department_name','')<>'車輛事業部'then return jsonb_build_object('eligible',false);end if;
 if p_page<1 or p_page>10000 then raise exception '頁碼錯誤';end if;
 with pending as materialized(
 select e.id,e.maintenance_notification_id as notification_id,e.event_time::text as time,e.plate_no,coalesce(d.name,'未指定')as driver_name,e.vendor,left(e.content,500)as content from public.calendar_events e left join public.drivers d on d.id=e.driver_id where e.event_date=today and e.event_type in('maintenance','repair','tires')and e.completed_at is null and coalesce(e.status,'')not in('completed','cancelled','canceled')and not exists(select 1 from public.maintenance_notifications n where(n.id=e.maintenance_notification_id or n.service_schedule_id=e.id)and n.status in('completed','cancelled','canceled'))
 union all select n.id,n.id,n.service_time::text,v.plate_no,coalesce(d.name,'未指定'),n.vendor,left(n.content,500)from public.maintenance_notifications n left join public.vehicles v on v.id=n.vehicle_id left join public.drivers d on d.id=n.driver_id where n.service_date=today and n.batch_id is null and n.vehicle_id is not null and n.status in('pending','returned')and not exists(select 1 from public.calendar_events e where e.id=n.service_schedule_id or e.maintenance_notification_id=n.id))
 select jsonb_build_object('eligible',true,'day',today,'count',(select count(*)from pending),'page',p_page,'rows',coalesce((select jsonb_agg(to_jsonb(x))from(select * from pending order by time nulls last,plate_no,id offset(p_page-1)*50 limit 50)x),'[]'))into result;return result;
end;$$;
revoke all on function public.service_management_actor(text),public.service_management_action(text,uuid,timestamptz,jsonb,uuid,text,uuid),public.service_admin_photo_target(uuid,text),public.service_admin_record_photo(uuid,uuid,text,uuid,text,text,text,integer,text,text),public.service_today_pending(text,integer)from public,anon,authenticated;
grant execute on function public.service_management_actor(text),public.service_management_action(text,uuid,timestamptz,jsonb,uuid,text,uuid),public.service_admin_photo_target(uuid,text),public.service_admin_record_photo(uuid,uuid,text,uuid,text,text,text,integer,text,text),public.service_today_pending(text,integer)to service_role;
notify pgrst,'reload schema';
