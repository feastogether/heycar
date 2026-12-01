-- Department ownership is derived from active staff records, never browser-provided roles.
create function public.offboarding_access(p_staff text)returns jsonb language plpgsql stable security definer set search_path='' set jit='off' as $$
declare u public.admin_users;dep public.staff_departments;keys text[]:='{}';begin
 if p_staff='super-admin'then return jsonb_build_object('can_edit_basic',true,'can_vehicle',true,'check_keys',array['resignation','loans','salary','secondary_health','parking','fines','repair','washing'],'department_name','最高管理員','actor',jsonb_build_object('id','super-admin','name','最高管理員','role','admin'));end if;
 if p_staff!~*'^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$'or p_staff is null then return jsonb_build_object('can_edit_basic',false,'can_vehicle',false,'check_keys','[]'::jsonb);end if;
 select * into u from public.admin_users where id=p_staff::uuid and active;
 if not found then raise exception using errcode='42501',message='員工未啟用或不存在';end if;
 select * into dep from public.staff_departments where id=u.department_id and deleted_at is null;
 if dep.name='禮賓事業部'then keys:=array['resignation'];elsif dep.name='行政部'then keys:=array['loans','salary','secondary_health'];elsif dep.name='車輛事業部'then keys:=array['parking','fines','repair','washing'];end if;
 return jsonb_build_object('can_edit_basic',coalesce(dep.name='禮賓事業部',false),'can_vehicle',coalesce(dep.name='車輛事業部',false),'check_keys',keys,'department_name',dep.name,'actor',jsonb_build_object('id',u.id,'name',u.name,'role','admin','department_id',dep.id,'department_name',dep.name));
end;$$;
revoke all on function public.offboarding_access(text)from public,anon,authenticated;
grant execute on function public.offboarding_access(text)to service_role;

create or replace function public.offboarding_write(p_operation text,p_case uuid,p_revision integer,p_data jsonb,p_actor jsonb)returns jsonb language plpgsql security definer set search_path='' set jit='off' as $$
declare c public.driver_offboarding_cases;before_case jsonb;d public.drivers;v public.vehicles;link record;h jsonb;next_h jsonb;entry jsonb;batch uuid;task uuid;seq integer;stamp text;stage text;day date;instant timestamptz:=clock_timestamp();today date:=(clock_timestamp()at time zone 'Asia/Taipei')::date;count_vehicles integer:=0;current_entries jsonb;actor jsonb:=p_actor;access jsonb;begin
 if p_actor->>'id'is null or p_actor->>'name'is null then raise exception '操作人員無效';end if;
 access:=public.offboarding_access(p_actor->>'id');
 if p_operation in('create','save')and not coalesce((access->>'can_edit_basic')::boolean,false)then raise exception using errcode='42501',message='基本資料僅禮賓事業部或最高管理員可填寫';end if;
 if p_operation='check'and not coalesce(access->'check_keys'?(p_data->>'key'),false)then raise exception using errcode='42501',message='此確認項目不屬於您的部門';end if;
 if p_operation in('approve','review','close','cancel')and not coalesce((access->>'can_vehicle')::boolean,false)then raise exception using errcode='42501',message='車輛部核准、照片審核及結案限車輛事業部或最高管理員';end if;
 p_actor:=access->'actor';

 if p_operation='create' then
  select * into c from public.driver_offboarding_cases where request_id=(p_data->>'request_id')::uuid;
  if found then if c.created_by->>'id'<>p_actor->>'id'or c.driver_id<>(p_data->>'driver_id')::uuid or c.leave_on<>(p_data->>'leave_on')::date or c.reason<>btrim(p_data->>'reason')then raise exception '發起識別碼已使用';end if;return public.offboarding_read(c.id);end if;
  select * into d from public.drivers where id=(p_data->>'driver_id')::uuid for update;
  if not found or coalesce(d.driver_status,'')in('已離職','離職')then raise exception '請選擇未離職司機';end if;
  day:=(p_data->>'leave_on')::date;
  if day is null or day<date '2000-01-01'or day>today+366 or nullif(btrim(p_data->>'reason'),'')is null or length(p_data->>'reason')>2000 then raise exception '請填寫退隊日期與原因';end if;
  insert into public.driver_offboarding_cases(request_id,driver_id,driver_name,driver_snapshot,leave_on,reason,created_by)values((p_data->>'request_id')::uuid,d.id,d.name,jsonb_build_object('id',d.id,'name',d.name,'onboard_date',d.onboard_date,'driver_status',d.driver_status,'dealer_partner_id',d.dealer_partner_id,'fleet_name',d.fleet_name),day,btrim(p_data->>'reason'),p_actor)returning * into c;
  insert into public.driver_offboarding_audit(case_id,action,actor,after_data)values(c.id,'created',p_actor,to_jsonb(c));return public.offboarding_read(c.id);
 end if;
 select * into c from public.driver_offboarding_cases where id=p_case for update;
 if not found then raise exception '找不到退隊案件';end if;
 if c.revision<>p_revision then raise exception '案件已更新，請重新整理；未覆蓋資料';end if;
 if c.status in('closed','cancelled')then raise exception '此案件已結束，不可再修改';end if;
 before_case:=to_jsonb(c);
 if p_operation='save' then
  if p_data?'reason'and(nullif(btrim(p_data->>'reason'),'')is null or length(p_data->>'reason')>2000)then raise exception '請填寫有效原因';end if;
  if p_data?'leave_on'and(p_data->>'leave_on')::date<>c.leave_on then
   if c.status<>'draft'then raise exception '已核准的離職日不可直接修改，請取消後重新發起，以保留返還證據';end if;
   day:=(p_data->>'leave_on')::date;if day is null or day<date '2000-01-01'or day>today+366 then raise exception '離職日期錯誤';end if;c.leave_on:=day;
   c.checks:=c.checks-'resignation';
  end if;
  if p_data?'details'then if jsonb_typeof(p_data->'details')<>'object'or length((p_data->'details')::text)>24000 then raise exception '退隊明細格式錯誤';end if;if exists(select 1 from jsonb_each(p_data->'details')x where x.key<>all(array['backboard','dispatch_stop_on','blacklist','group_exit_on','interview_reason','interview_note'])and x.value is distinct from c.details->x.key)then raise exception '非基本資料欄位不可由儲存明細修改；二代健保請在行政部確認關卡簽認';end if;
 c.details:=c.details||coalesce((select jsonb_object_agg(key,value)from jsonb_each(p_data->'details')where key=any(array['backboard','dispatch_stop_on','blacklist','group_exit_on','interview_reason','interview_note'])),'{}'::jsonb);end if;
  c.reason:=coalesce(nullif(btrim(p_data->>'reason'),''),c.reason);
 elsif p_operation='check' then
  stage:=p_data->>'key';day:=(p_data->>'date')::date;
  if stage<>all(array['resignation','loans','salary','secondary_health','parking','fines','repair','washing'])or stage is null or day is null or(day>today and stage<>'resignation')or day<date '2000-01-01'or length(coalesce(p_data->>'note',''))>2000 then raise exception '請填寫有效確認項目、日期與說明';end if;
  if stage='resignation'and day<>c.leave_on then raise exception '離職日期須與案件離職日相同';end if;
  if stage<>'resignation'and(p_data->>'amount'is null or(p_data->>'amount')::numeric<0 or(p_data->>'amount')::numeric>99999999 or scale((p_data->>'amount')::numeric)>2)then raise exception '請填寫核對金額，無款項請填0';end if;
  c.checks:=c.checks||jsonb_build_object(stage,jsonb_build_object('date',day,'amount',case when stage='resignation'then null else(p_data->>'amount')::numeric end,'note',coalesce(p_data->>'note',''),'actor',p_actor,'recorded_at',instant));
 elsif p_operation='approve' then
  if c.status<>'draft'then raise exception '此案件不是待車輛部核准';end if;
  select * into d from public.drivers where id=c.driver_id for update;
  if coalesce(d.driver_status,'')in('已離職','離職')then raise exception '司機已離職，請先核對';end if;
  for link in select distinct l.vehicle_id from public.driver_vehicle_links(c.leave_on)l where l.driver_id=c.driver_id order by l.vehicle_id loop
   select * into v from public.vehicles where id=link.vehicle_id for update;
   if v.status='報廢'or v.lease_status in('出售','售出','已出售')then raise exception '配車含已出售或報廢車，請先核對';end if;
   perform pg_advisory_xact_lock(hashtextextended('inspection-batch-date:'||to_char(instant at time zone 'Asia/Taipei','YYYYMMDD'),0));
   select coalesce(max(split_part(batch_no,'-',2)::int),0)+1 into seq from public.vehicle_inspection_batches where left(batch_no,8)=to_char(instant at time zone 'Asia/Taipei','YYYYMMDD');
   insert into public.vehicle_inspection_batches(request_id,title,instructions,due_at,created_by,batch_no,inspection_kind)values(gen_random_uuid(),'退隊返還 · '||c.driver_name,'退隊返還：請拍攝十個基本角度；損傷處可額外拍攝並填寫說明。',((c.leave_on+1)::timestamp at time zone 'Asia/Taipei')-interval '1 microsecond',p_actor,to_char(instant at time zone 'Asia/Taipei','YYYYMMDD')||'-'||lpad(seq::text,greatest(3,length(seq::text)),'0'),'return')returning id into batch;
   insert into public.vehicle_inspection_tasks(batch_id,vehicle_id,driver_id,eligible_driver_ids,plate_no,driver_name,dealer_name)values(batch,v.id,d.id,array[d.id],v.plate_no,d.name,coalesce((select name from public.insurance_partners where id=d.dealer_partner_id),d.fleet_name,''))returning id into task;
   insert into public.driver_offboarding_vehicles(case_id,vehicle_id,task_id,snapshot,assignment_stamp)values(c.id,v.id,task,jsonb_build_object('plate_no',v.plate_no,'brand',v.brand,'model',v.model,'year',v.year),public.vehicle_assignment_stamp(to_jsonb(v)));
   insert into public.vehicle_inspection_audit(batch_id,task_id,action,actor,details)values(batch,task,'created',p_actor,jsonb_build_object('offboarding_id',c.id,'kind','return'));count_vehicles:=count_vehicles+1;
  end loop;
  if count_vehicles=0 and nullif(btrim(p_data->>'no_vehicle_reason'),'')is null then raise exception '離職日查無有效配車，請核對車輛管理，或填寫無車輛需返還原因';end if;
  if count_vehicles=0 then c.details:=c.details||jsonb_build_object('no_vehicle_reason',btrim(p_data->>'no_vehicle_reason'),'no_vehicle_confirmed_by',p_actor);end if;
  c.status:='approved';c.approved_by:=p_actor;c.approved_at:=instant;
 elsif p_operation='review' then
  if c.status<>'approved'or not exists(select 1 from public.driver_offboarding_vehicles where case_id=c.id and task_id=(p_data->>'task_id')::uuid)then raise exception '返還檢查不屬於此退隊案件';end if;
  perform public.inspection_review((p_data->>'task_id')::uuid,(p_data->>'task_revision')::bigint,p_data->>'status',coalesce(p_data->>'reason',''),array(select jsonb_array_elements_text(coalesce(p_data->'slots','[]'))),p_actor);
 elsif p_operation='cancel' then
  if nullif(btrim(p_data->>'reason'),'')is null then raise exception '取消案件須填寫原因';end if;
  for link in select t.id,t.batch_id from public.driver_offboarding_vehicles x join public.vehicle_inspection_tasks t on t.id=x.task_id where x.case_id=c.id loop
   update public.vehicle_inspection_batches set cancelled_at=instant,cancel_reason='退隊案件取消：'||(p_data->>'reason'),cancelled_by=p_actor,revision=revision+1 where id=link.batch_id;
  end loop;
  c.status:='cancelled';c.details:=c.details||jsonb_build_object('cancel_reason',p_data->>'reason');
 elsif p_operation='close' then
  if c.status<>'approved'or c.leave_on>today then raise exception '須車輛部核准，且到達離職日期後才能結案';end if;
  if exists(select 1 from unnest(array['resignation','loans','salary','secondary_health','parking','fines','repair','washing'])k where not c.checks?k)then raise exception '八項關卡須逐一填寫確認日期、金額與人員';end if;
  if exists(select 1 from public.driver_offboarding_vehicles x join public.vehicle_inspection_tasks t on t.id=x.task_id join public.vehicle_inspection_batches b on b.id=t.batch_id where x.case_id=c.id and(t.status<>'approved'or t.submitted_at is null or b.cancelled_at is not null or b.deleted_at is not null))then raise exception '司機尚未完整送出返還照片，或車輛部尚未審核通過';end if;
  if not exists(select 1 from public.driver_offboarding_vehicles where case_id=c.id)and nullif(c.details->>'no_vehicle_reason','')is null then raise exception '查無返還車輛，請先核對';end if;
  select * into d from public.drivers where id=c.driver_id for update;
  if exists(select 1 from public.vehicle_change_jobs where driver_id=d.id and status='scheduled'and effective_on>c.leave_on)then raise exception '司機還有未來換車安排，請先在換車安排取消或更正';end if;
  for link in select * from public.driver_offboarding_vehicles where case_id=c.id order by vehicle_id loop
   select * into v from public.vehicles where id=link.vehicle_id for update;
   if public.vehicle_assignment_stamp(to_jsonb(v))<>link.assignment_stamp then raise exception '車輛指派在核准後已異動，未覆蓋歷程；請核對後重新建立退隊案件';end if;
   h:=public.vehicle_assignment_seed(to_jsonb(v));next_h:='[]';
   for entry in select value from jsonb_array_elements(h)loop
    if public.vehicle_assignment_matches(entry,d.id)and(coalesce(entry->>'end_at','')=''or public.vehicle_assignment_day(entry->>'end_at')>=c.leave_on)and(coalesce(entry->>'start_at','')=''or public.vehicle_assignment_day(entry->>'start_at')<=c.leave_on)then entry:=entry||jsonb_build_object('end_at',c.leave_on::text,'returned_at',instant,'offboarding_id',c.id);end if;
    next_h:=next_h||jsonb_build_array(entry);
   end loop;
   update public.vehicles set driver_history=next_h,updated_at=instant where id=v.id;
   current_entries:=public.vehicle_assignment_records(jsonb_build_object('driver_history',next_h),today);
   update public.vehicles set current_driver_id=(select dx.id from jsonb_array_elements(current_entries)e join public.drivers dx on public.vehicle_assignment_matches(e,dx.id)order by dx.id limit 1),assigned_driver_names=coalesce((select string_agg(distinct dx.name,' / 'order by dx.name)from jsonb_array_elements(current_entries)e join public.drivers dx on public.vehicle_assignment_matches(e,dx.id)),'')where id=v.id;
  end loop;
  if exists(select 1 from public.driver_vehicle_links(today)l where l.driver_id=d.id)then raise exception '司機仍有其他有效配車，請先核對；整筆結案未儲存';end if;
  update public.drivers set driver_status='已離職',resigned_date=c.leave_on,login_enabled=false,updated_at=instant where id=d.id;
  delete from public.app_sessions where session_type='driver'and driver_id=d.id;
  c.status:='closed';c.closed_at:=instant;c.closed_by:=p_actor;
 else raise exception '不支援的退隊操作';end if;
 update public.driver_offboarding_cases set leave_on=c.leave_on,reason=c.reason,status=c.status,checks=c.checks,details=c.details,approved_by=c.approved_by,approved_at=c.approved_at,closed_by=c.closed_by,closed_at=c.closed_at,revision=revision+1,updated_at=instant where id=c.id returning * into c;
 insert into public.driver_offboarding_audit(case_id,action,actor,before_data,after_data)values(c.id,p_operation,p_actor,before_case,to_jsonb(c));return public.offboarding_read(c.id);
end;$$;
create or replace function public.offboarding_read(p_case uuid,p_page integer default 1,p_search text default '',p_status text default '')returns jsonb language plpgsql stable security definer set search_path='' set jit='off' as $$
declare result jsonb;begin
 if p_page not between 1 and 10000 or length(coalesce(p_search,''))>100 then raise exception '查詢格式錯誤';end if;
 if p_case is not null then
  if not exists(select 1 from public.driver_offboarding_cases where id=p_case)then raise exception '找不到退隊案件';end if;
  select to_jsonb(c)||jsonb_build_object('vehicles',coalesce((select jsonb_agg(to_jsonb(x)||jsonb_build_object('task',to_jsonb(t),'batch',jsonb_build_object('id',b.id,'batch_no',b.batch_no,'due_at',b.due_at,'cancelled_at',b.cancelled_at,'deleted_at',b.deleted_at))order by x.snapshot->>'plate_no')from public.driver_offboarding_vehicles x join public.vehicle_inspection_tasks t on t.id=x.task_id join public.vehicle_inspection_batches b on b.id=t.batch_id where x.case_id=c.id),'[]'),'audit',coalesce((select jsonb_agg(to_jsonb(a)order by a.created_at desc)from public.driver_offboarding_audit a where a.case_id=c.id),'[]'))into result from public.driver_offboarding_cases c where c.id=p_case;
  return result;
 end if;
 return jsonb_build_object('total',(select count(*)from public.driver_offboarding_cases c where(p_status=''or c.status=p_status)and(p_search=''or c.driver_name ilike '%'||p_search||'%')),'rows',coalesce((select jsonb_agg(to_jsonb(x)order by x.created_at desc,x.id)from(select c.id,c.driver_name,c.leave_on,c.reason,c.status,c.revision,c.created_at,c.approved_at,c.closed_at,(select count(*)from public.driver_offboarding_vehicles v join public.vehicle_inspection_tasks t on t.id=v.task_id where v.case_id=c.id and t.status='approved')as approved_photos,(select count(*)from public.driver_offboarding_vehicles v where v.case_id=c.id)as vehicle_count,(select count(*)from jsonb_each(c.checks)x where x.key=any(array['resignation','loans','salary','secondary_health','parking','fines','repair','washing']))as checked_count,case when c.status='closed'and not(c.checks?'secondary_health')then 7 else 8 end as required_count from public.driver_offboarding_cases c where(p_status=''or c.status=p_status)and(p_search=''or c.driver_name ilike '%'||p_search||'%')order by c.created_at desc,c.id offset(p_page-1)*50 limit 50)x),'[]'));
end;$$;
create function public.offboarding_notifications(p_staff text)returns jsonb language sql stable security definer set search_path='' set jit='off' as $$
with access as materialized(select public.offboarding_access(p_staff)as value),stages(key,label,position)as(values('resignation','離職日期',1),('loans','借貸確認',2),('salary','應付薪資',3),('secondary_health','二代健保',4),('parking','停車欠費',5),('fines','罰單欠費',6),('repair','車輛維修',7),('washing','洗車費用',8)),pending as materialized(
 select c.id,c.driver_name,c.leave_on,array(select k.key from stages k where (a.value->'check_keys')?k.key and not(c.checks?k.key)order by k.position)as pending_keys,
 nullif(concat_ws('、',(select string_agg(k.label,'、'order by k.position)from stages k where (a.value->'check_keys')?k.key and not(c.checks?k.key)),case when(a.value->>'can_vehicle')::boolean then case
 when c.status='draft'then '待車輛部核准'
 when exists(select 1 from public.driver_offboarding_vehicles x join public.vehicle_inspection_tasks t on t.id=x.task_id where x.case_id=c.id and t.status='submitted')then '待審核返還照片'
 when exists(select 1 from public.driver_offboarding_vehicles x join public.vehicle_inspection_tasks t on t.id=x.task_id where x.case_id=c.id and t.status in('pending','draft','returned'))then '待司機返還／補拍'
 when not exists(select 1 from stages k where not(c.checks?k.key))then '待確認返還並結案' end end),'')as reason
 from public.driver_offboarding_cases c cross join access a where c.status in('draft','approved'))
select jsonb_build_object('eligible',(select jsonb_array_length(value->'check_keys')>0 from access),'count',(select count(*)from pending where reason is not null),'items',coalesce((select jsonb_agg(jsonb_build_object('id',id,'label',driver_name,'date',leave_on,'reason',reason,'pending_keys',pending_keys)order by leave_on,id)from(select * from pending where reason is not null order by leave_on,id limit 5)x),'[]'::jsonb))$$;
revoke all on function public.offboarding_notifications(text)from public,anon,authenticated;
grant execute on function public.offboarding_notifications(text)to service_role;
notify pgrst,'reload schema';
