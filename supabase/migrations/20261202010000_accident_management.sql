-- Additive accident workflow. Never writes vehicle/driver assignment, policies, service records or accounting.
create table public.accident_cases(
 id uuid primary key default gen_random_uuid(), request_id uuid not null unique,
 vehicle_id uuid not null references public.vehicles(id),driver_id uuid not null references public.drivers(id),
 plate_no text not null,driver_name text not null,occurred_at timestamptz not null,
 mode text not null default 'undecided' check(mode in('undecided','insured','selfpay')),
 status text not null default 'reported' check(status in('reported','evidence','decision','claim','documents','assessment','negotiation','repair','settlement','closed','cancelled')),
 details jsonb not null default '{}',revision integer not null default 1,
 created_by jsonb not null,created_at timestamptz not null default clock_timestamp(),updated_at timestamptz not null default clock_timestamp()
);
create index accident_cases_list on public.accident_cases(updated_at desc,id);
create index accident_cases_vehicle on public.accident_cases(vehicle_id,occurred_at desc);
create table public.accident_audit(id bigint generated always as identity primary key,case_id uuid not null references public.accident_cases(id),action text not null,actor jsonb not null,before_data jsonb,after_data jsonb,note text not null default '',created_at timestamptz not null default clock_timestamp());
create index accident_audit_case on public.accident_audit(case_id,id desc);
create table public.accident_requests(id uuid primary key,case_id uuid not null references public.accident_cases(id),actor_id text not null,payload_hash text not null);
create table public.accident_files(id uuid primary key,case_id uuid not null references public.accident_cases(id),category text not null check(category in('evidence','documents')),name text not null,storage_path text not null unique,mime text not null,size integer not null check(size between 1 and 2097152),sha256 text not null,created_by jsonb not null,created_at timestamptz not null default clock_timestamp());
create index accident_files_case on public.accident_files(case_id,created_at);
alter table public.accident_cases enable row level security;
alter table public.accident_audit enable row level security;
alter table public.accident_requests enable row level security;
alter table public.accident_files enable row level security;
revoke all on public.accident_cases,public.accident_audit,public.accident_requests,public.accident_files from public,anon,authenticated;
grant select on public.accident_cases,public.accident_files to service_role;

create function public.accident_actor(p_staff text)returns jsonb language plpgsql stable security definer set search_path='' as $$declare a jsonb;begin
 if p_staff='super-admin'then return jsonb_build_object('id',p_staff,'name','最高管理員');end if;
 select jsonb_build_object('id',id,'name',name)into a from public.admin_users where id::text=p_staff and active;
 if a is null then raise exception using errcode='42501',message='員工帳號未啟用';end if;return a;end;$$;

create function public.accident_read(p_case uuid default null,p_page integer default 1,p_search text default '',p_status text default '',p_mode text default '')returns jsonb language plpgsql stable security definer set search_path='' set jit='off' as $$declare result jsonb;begin
 if p_case is not null then
 select to_jsonb(c)||jsonb_build_object('files',coalesce((select jsonb_agg(to_jsonb(f)-'storage_path' order by f.created_at,f.id)from public.accident_files f where f.case_id=c.id),'[]'),'audit',coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'action',a.action,'actor',a.actor,'note',a.note,'created_at',a.created_at,'before_data',jsonb_build_object('status',a.before_data->>'status'),'after_data',case when a.action in('shipment','file')then a.after_data else jsonb_build_object('status',a.after_data->>'status')end)order by a.id desc)from(select * from public.accident_audit where case_id=c.id order by id desc limit 100)a),'[]'))into result from public.accident_cases c where id=p_case;
 if result is null then raise exception '找不到事故案件';end if;return result;end if;
 if p_page<1 or p_page>10000 or length(p_search)>100 then raise exception '查詢格式錯誤';end if;
 return jsonb_build_object('total',(select count(*)from public.accident_cases c where(p_status=''or c.status=p_status)and(p_mode=''or c.mode=p_mode)and(p_search=''or c.plate_no ilike '%'||p_search||'%'or c.driver_name ilike '%'||p_search||'%')),
 'rows',coalesce((select jsonb_agg(to_jsonb(x))from(select c.id,c.plate_no,c.driver_name,c.occurred_at,c.mode,c.status,c.updated_at,c.revision,c.details->>'location'as location,c.details->>'insurer_name'as insurer_name,c.details->>'due_on'as due_on from public.accident_cases c where(p_status=''or c.status=p_status)and(p_mode=''or c.mode=p_mode)and(p_search=''or c.plate_no ilike '%'||p_search||'%'or c.driver_name ilike '%'||p_search||'%')order by c.updated_at desc,c.id offset(p_page-1)*50 limit 50)x),'[]'),'page_size',50);
end;$$;

create function public.accident_directory(p_kind text,p_search text default '',p_vehicle uuid default null,p_day date default current_date)returns jsonb language plpgsql stable security definer set search_path='' set jit='off' as $$declare result jsonb;begin
 if length(p_search)>100 then raise exception '搜尋過長';end if;
 if p_kind='vehicles'then select coalesce(jsonb_agg(to_jsonb(x)),'[]')into result from(select id,plate_no as label,coalesce(to_jsonb(v)->>'model','')as subtitle from public.vehicles v where p_search<>''and plate_no ilike '%'||p_search||'%' order by plate_no limit 30)x;
 elsif p_kind='drivers'then select coalesce(jsonb_agg(to_jsonb(x)),'[]')into result from(select d.id,d.name as label,coalesce(d.fleet_name,'')as subtitle from public.drivers d where coalesce(d.driver_status,'')not in('離職','已離職')and(p_search<>''and d.name ilike '%'||p_search||'%'or p_search=''and p_vehicle is not null and exists(select 1 from public.vehicles v cross join lateral jsonb_array_elements(public.vehicle_assignment_records(jsonb_build_object('driver_history',v.driver_history,'current_driver_id',v.current_driver_id,'assigned_driver_names',v.assigned_driver_names),p_day))h where v.id=p_vehicle and public.vehicle_assignment_matches(h,d.id)))order by d.name limit 30)x;
 elsif p_kind in('insurance_company','repair_shop')then select coalesce(jsonb_agg(to_jsonb(x)),'[]')into result from(select p.id,p.name as label,p.address as subtitle from public.insurance_partners p where p.active and p.partner_type=p_kind and(p_search=''or p.name ilike '%'||p_search||'%')order by p.name limit 30)x;
 else raise exception '不支援的查詢';end if;return result;
end;$$;

create function public.accident_write(p_action text,p_case uuid,p_revision integer,p_data jsonb,p_request uuid,p_staff text)returns jsonb language plpgsql security definer set search_path='' set jit='off' as $$
declare c public.accident_cases;before_case jsonb;actor jsonb:=public.accident_actor(p_staff);r public.accident_requests;fingerprint text:=md5(jsonb_build_object('action',p_action,'case',p_case,'revision',p_revision,'data',p_data)::text);d public.drivers;v public.vehicles;next_details jsonb;k text;val text;next_status text;seq text[];i integer;name text;begin
 if p_request is null or jsonb_typeof(p_data)<>'object'or octet_length(p_data::text)>30000 then raise exception '操作資料格式錯誤';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_request::text,0));select * into r from public.accident_requests where id=p_request;
 if found then if r.actor_id<>p_staff or r.payload_hash<>fingerprint then raise exception '操作識別碼已使用';end if;return public.accident_read(r.case_id);end if;
 if p_action='create'then
  if p_case is not null then raise exception '新案不得指定既有案件';end if;
  select * into v from public.vehicles where id=(p_data->>'vehicle_id')::uuid;if not found then raise exception '請選擇車輛管理內的車牌';end if;
  select * into d from public.drivers where id=(p_data->>'driver_id')::uuid;if not found or coalesce(d.driver_status,'')in('離職','已離職')then raise exception '請選擇未離職司機';end if;
  if nullif(p_data->>'occurred_at','')is null or (p_data->>'occurred_at')::timestamptz>clock_timestamp()+interval '5 minutes'or(p_data->>'occurred_at')::timestamptz<'2000-01-01'::timestamptz then raise exception '請確認事故時間，不可為未來時間';end if;
  if nullif(btrim(p_data->>'location'),'')is null or nullif(btrim(p_data->>'description'),'')is null then raise exception '請填寫事發位置與案件說明';end if;
  insert into public.accident_cases(request_id,vehicle_id,driver_id,plate_no,driver_name,occurred_at,created_by,details)values(p_request,v.id,d.id,v.plate_no,d.name,(p_data->>'occurred_at')::timestamptz,actor,jsonb_build_object('insurer_name',coalesce(v.voluntary_insurance_company,'')))returning * into c;
 else
  select * into c from public.accident_cases where id=p_case for update;if not found then raise exception '找不到事故案件';end if;
  if c.revision is distinct from p_revision then raise exception using errcode='40001',message='案件已更新，請重新開啟後再操作';end if;
  if c.status in('closed','cancelled')then raise exception '案件已結束，不能再修改';end if;
 end if;
 before_case:=case when p_action='create'then null else to_jsonb(c)end;
 if p_action in('create','save')then
  next_details:=c.details;
  for k,val in select key,value#>>'{}'from jsonb_each(p_data)loop
   if k in('vehicle_id','driver_id','occurred_at','mode')then continue;end if;
   if k<>all(array['location','description','insurer_id','insurer_name','other_insurer','claim_no','liability_percent','deductible','claim_handler','claim_phone','police_no','injury_note','other_party','repair_vendor_id','repair_vendor','estimate','settlement_amount','paid_amount','resolution','due_on','contact_note'])then raise exception '不支援欄位：%',k;end if;
   if val is not null and(jsonb_typeof(p_data->k)<>'string'or length(val)>4000)then raise exception '欄位格式錯誤：%',k;end if;
   if k in('deductible','estimate','settlement_amount','paid_amount','liability_percent')and nullif(val,'')is not null then if val!~'^\d{1,10}(\.\d{1,2})?$'or val::numeric>(case when k='liability_percent'then 100 else 9999999999 end) then raise exception '金額或肇責比例格式錯誤';end if;end if;
   if k='due_on'and nullif(val,'')is not null then if val!~'^\d{4}-\d{2}-\d{2}$'then raise exception '待辦日期格式錯誤';end if;perform val::date;end if;
   next_details:=jsonb_set(next_details,array[k],coalesce(p_data->k,'null'::jsonb));
  end loop;
  if p_data?'vehicle_id'and(p_data->>'vehicle_id')::uuid<>c.vehicle_id then raise exception '案件車牌不可變更，請另建案件';end if;
  if p_data?'driver_id'and(p_data->>'driver_id')::uuid is distinct from c.driver_id then select * into d from public.drivers where id=(p_data->>'driver_id')::uuid;if not found or coalesce(d.driver_status,'')in('離職','已離職')then raise exception '請選擇未離職司機';end if;c.driver_id:=d.id;c.driver_name:=d.name;end if;
  if p_data?'mode'then if p_data->>'mode'not in('undecided','insured','selfpay')then raise exception '處理方式無效';end if;if c.status not in('reported','evidence','decision')and p_data->>'mode'<>c.mode then raise exception '請使用變更處理方案，保留原因紀錄';end if;c.mode:=p_data->>'mode';end if;
  if p_data?'occurred_at'then c.occurred_at:=(p_data->>'occurred_at')::timestamptz;if c.occurred_at is null or c.occurred_at>clock_timestamp()+interval '5 minutes'or c.occurred_at<'2000-01-01'::timestamptz then raise exception '事故時間無效';end if;end if;
  if nullif(btrim(next_details->>'location'),'')is null or nullif(btrim(next_details->>'description'),'')is null then raise exception '請填寫事發位置與案件說明';end if;
  if nullif(next_details->>'insurer_id','')is not null and next_details->>'insurer_id'is distinct from c.details->>'insurer_id'then select p.name into name from public.insurance_partners p where p.id::text=next_details->>'insurer_id'and p.active and p.partner_type='insurance_company';if name is null then raise exception '請選擇廠商管理中的啟用保險公司';end if;next_details:=jsonb_set(next_details,'{insurer_name}',to_jsonb(name));end if;
  if nullif(next_details->>'repair_vendor_id','')is not null and next_details->>'repair_vendor_id'is distinct from c.details->>'repair_vendor_id'then select p.name into name from public.insurance_partners p where p.id::text=next_details->>'repair_vendor_id'and p.active and p.partner_type='repair_shop';if name is null then raise exception '請選擇廠商管理中的啟用保養廠';end if;next_details:=jsonb_set(next_details,'{repair_vendor}',to_jsonb(name));end if;
  c.details:=next_details;
 elsif p_action in('advance','cancel','reset_plan')then
  if nullif(btrim(p_data->>'note'),'')is null or length(p_data->>'note')>2000 then raise exception '請填寫本次處理說明';end if;
  if p_action='cancel'then c.status:='cancelled';
  elsif p_action='reset_plan'then c.status:='decision';c.mode:='undecided';
  else
   seq:=case when c.mode='insured'then array['reported','evidence','decision','claim','documents','assessment','repair','settlement','closed']else array['reported','evidence','decision','negotiation','repair','settlement','closed']end;i:=array_position(seq,c.status);if i is null or i>=cardinality(seq)then raise exception '目前狀態不能前進';end if;
   if c.status='decision'and c.mode='undecided'then raise exception '請先決定是否出險';end if;
   if c.status='claim'and(nullif(btrim(c.details->>'claim_no'),'')is null or nullif(btrim(c.details->>'insurer_name'),'')is null)then raise exception '請先填寫保險公司與保險案號';end if;
   if c.status='documents'and not exists(select 1 from public.accident_audit a where a.case_id=c.id and a.action='shipment')then raise exception '請先登記寄送資料；電子寄送也需記錄';end if;
   if c.status='settlement'and(nullif(btrim(c.details->>'resolution'),'')is null or nullif(c.details->>'settlement_amount','')is null or nullif(c.details->>'paid_amount','')is null)then raise exception '結案前請填寫處理結果、應付金額與已付金額（無金額請填0）';end if;
   if c.status='settlement'and(c.details->>'settlement_amount')::numeric<>(c.details->>'paid_amount')::numeric then raise exception '應付與已付金額不一致，請先完成核對';end if;
   c.status:=seq[i+1];
  end if;
 elsif p_action='shipment'then
  if nullif(btrim(p_data->>'recipient'),'')is null or nullif(btrim(p_data->>'contents'),'')is null or nullif(p_data->>'sent_on','')is null or p_data->>'method'not in('郵寄','親送','電子郵件','其他')then raise exception '請填寫寄送日期、收件人、方式與資料內容';end if;perform(p_data->>'sent_on')::date;if length(p_data::text)>6000 then raise exception '寄送內容過長';end if;
 else raise exception '不支援的事故操作';end if;
 update public.accident_cases set driver_id=c.driver_id,driver_name=c.driver_name,occurred_at=c.occurred_at,mode=c.mode,status=c.status,details=c.details,revision=case when p_action='create'then 1 else c.revision+1 end,updated_at=clock_timestamp()where id=c.id returning * into c;
 insert into public.accident_audit(case_id,action,actor,before_data,after_data,note)values(c.id,p_action,actor,before_case,case when p_action='shipment'then p_data else to_jsonb(c)end,coalesce(p_data->>'note',''));
 insert into public.accident_requests values(p_request,c.id,p_staff,fingerprint);return public.accident_read(c.id);
end;$$;

create function public.accident_file_record(p_case uuid,p_id uuid,p_category text,p_name text,p_path text,p_mime text,p_size integer,p_sha text,p_staff text)returns jsonb language plpgsql security definer set search_path='' as $$declare actor jsonb:=public.accident_actor(p_staff);f public.accident_files;c public.accident_cases;begin
 select * into c from public.accident_cases where id=p_case for update;if not found then raise exception '找不到事故案件';end if;
 select * into f from public.accident_files where id=p_id;if found then if f.case_id<>p_case or f.sha256<>p_sha or f.category<>p_category or f.created_by->>'id'<>p_staff then raise exception '附件識別碼已使用';end if;return to_jsonb(f)-'storage_path';end if;
 if c.status in('closed','cancelled')then raise exception '案件已結束，不能上傳';end if;
 if p_category not in('evidence','documents')or length(p_name)not between 1 and 200 or p_mime not in('image/jpeg','image/png','application/pdf')or p_size not between 1 and 2097152 or p_sha!~'^[a-f0-9]{64}$'or p_path<>('r2://accident-files/'||p_case||'/'||p_id||case p_mime when 'image/jpeg'then '.jpg'when 'image/png'then '.png'else '.pdf'end)then raise exception '事故附件格式錯誤';end if;
 if p_category='evidence'and p_mime='application/pdf'then raise exception '事發照片請上傳圖片';end if;
 insert into public.accident_files values(p_id,p_case,p_category,p_name,p_path,p_mime,p_size,p_sha,actor,clock_timestamp())returning * into f;
 insert into public.accident_audit(case_id,action,actor,after_data)values(c.id,'file',actor,to_jsonb(f)-'storage_path');return to_jsonb(f)-'storage_path';end;$$;

revoke all on function public.accident_actor(text),public.accident_read(uuid,integer,text,text,text),public.accident_directory(text,text,uuid,date),public.accident_write(text,uuid,integer,jsonb,uuid,text),public.accident_file_record(uuid,uuid,text,text,text,text,integer,text,text)from public,anon,authenticated;
grant execute on function public.accident_actor(text),public.accident_read(uuid,integer,text,text,text),public.accident_directory(text,text,uuid,date),public.accident_write(text,uuid,integer,jsonb,uuid,text),public.accident_file_record(uuid,uuid,text,text,text,text,integer,text,text)to service_role;
notify pgrst,'reload schema';
