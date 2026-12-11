-- Additive only. No update to existing shipment records or printed_at.
create table public.mail_print_stations(
 id uuid primary key,name text not null check(length(name) between 1 and 80),secret_hash text not null,
 active boolean not null default true,agent_id uuid,printer_name text,last_seen_at timestamptz,
 created_by jsonb not null,created_at timestamptz not null default clock_timestamp());
create table public.mail_print_jobs(
 id uuid primary key default gen_random_uuid(),request_id uuid not null unique,station_id uuid not null references public.mail_print_stations(id),
 shipment_id uuid not null,actor jsonb not null,snapshot jsonb,
 paper text not null check(paper in('100x150','150x100')),status text not null default 'queued' check(status in('queued','claimed','spooled','failed','uncertain','cancelled')),
 created_at timestamptz not null default clock_timestamp(),claimed_at timestamptz,claim_token uuid,settled_at timestamptz,error text,reprint_reason text);
create index mail_print_jobs_pending on public.mail_print_jobs(station_id,created_at,id)where status in('queued','claimed');
create index mail_print_jobs_shipment_status on public.mail_print_jobs(shipment_id,status);
create table public.mail_print_audit(id bigint generated always as identity primary key,station_id uuid,job_id uuid,action text not null,actor jsonb not null,created_at timestamptz not null default clock_timestamp());
alter table public.mail_print_stations enable row level security;
alter table public.mail_print_jobs enable row level security;
alter table public.mail_print_audit enable row level security;
revoke all on public.mail_print_stations,public.mail_print_jobs,public.mail_print_audit from public,anon,authenticated,service_role;

create function public.mail_print_command(p_op text,p_staff text,p_station uuid,p_secret text,p_request uuid,p_data jsonb)returns jsonb
language plpgsql security definer set search_path='' set jit='off' as $$
declare actor jsonb;s public.mail_print_stations;j public.mail_print_jobs;prior public.mail_print_jobs;m jsonb;outcome text;token_hash text;stamp timestamptz:=clock_timestamp();begin
 if p_data is null or jsonb_typeof(p_data)<>'object'or octet_length(p_data::text)>12000 then raise exception '列印格式錯誤';end if;
 if p_op in('pull','ack')then
  if p_station is null or p_secret is null or p_secret!~'^[a-f0-9]{64}$'or coalesce(p_data->>'agent_id','')!~'^[a-f0-9-]{36}$'then raise exception using errcode='42501',message='列印站驗證失敗';end if;
  token_hash:=encode(sha256(convert_to(p_secret,'UTF8')),'hex');select * into s from public.mail_print_stations where id=p_station for update;
  if not found or not s.active or s.secret_hash<>token_hash or s.agent_id is not null and s.agent_id<>(p_data->>'agent_id')::uuid then raise exception using errcode='42501',message='列印站驗證失敗';end if;
  if p_op='ack'and s.agent_id is null then raise exception using errcode='42501',message='列印站尚未領件';end if;
  update public.mail_print_stations set agent_id=coalesce(agent_id,(p_data->>'agent_id')::uuid),last_seen_at=stamp,printer_name=case when p_op='pull'then left(p_data->>'printer_name',200)else printer_name end where id=s.id;
  actor:=jsonb_build_object('id',s.id,'name',s.name,'actor_type','print_station');
 else
  actor:=public.service_management_actor(p_staff);
 end if;
 if p_op='list'then
  -- Remove old delivered label bodies when the print center is read; retain metadata/audit.
  update public.mail_print_jobs set snapshot=null where settled_at<stamp-interval '1 day'and snapshot is not null and status in('spooled','failed','cancelled');
  return jsonb_build_object('stations',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name,'active',active,'printer_name',printer_name,'last_seen_at',last_seen_at)order by created_at),'[]')from public.mail_print_stations),
   'jobs',(select coalesce(jsonb_agg(to_jsonb(x)order by x.created_at desc),'[]')from(select id,station_id,shipment_id,paper,status,created_at,settled_at,error from public.mail_print_jobs order by created_at desc,id desc limit 50)x));
 end if;
 if p_op='create'then
  if p_staff<>'super-admin'then raise exception using errcode='42501',message='僅最高管理員可配對列印站';end if;
  if p_request is null or p_secret is null or p_secret!~'^[a-f0-9]{64}$'or nullif(btrim(p_data->>'name'),'')is null or length(p_data->>'name')>80 then raise exception '配對格式錯誤';end if;
  perform pg_advisory_xact_lock(hashtextextended(p_request::text,0));token_hash:=encode(sha256(convert_to(p_secret,'UTF8')),'hex');select * into s from public.mail_print_stations where id=p_request;
  if found then if s.secret_hash<>token_hash or s.name<>btrim(p_data->>'name')or not s.active then raise exception '配對識別碼已使用';end if;else
   insert into public.mail_print_stations(id,name,secret_hash,created_by)values(p_request,btrim(p_data->>'name'),token_hash,actor);
   insert into public.mail_print_audit(station_id,action,actor)values(p_request,'create',actor);
  end if;return jsonb_build_object('station_id',p_request);
 end if;
 if p_op='revoke'then
  if p_staff<>'super-admin'then raise exception using errcode='42501',message='僅最高管理員可停用列印站';end if;
  perform 1 from public.mail_print_stations where id=p_station for update;if not found then raise exception '列印站不存在';end if;
  update public.mail_print_stations set active=false where id=p_station;
  with changed as(update public.mail_print_jobs set status=case when status='queued'then 'cancelled'else 'uncertain'end,error='列印站已停用，請核對是否已出紙',settled_at=stamp where station_id=p_station and status in('queued','claimed')returning id)insert into public.mail_print_audit(station_id,job_id,action,actor)select p_station,id,'revoke_job',actor from changed;
  insert into public.mail_print_audit(station_id,action,actor)values(p_station,'revoke',actor);return jsonb_build_object('ok',true);
 end if;
 if p_op='enqueue'then
  if p_request is null or p_station is null or coalesce(p_data->>'paper','')not in('100x150','150x100')then raise exception '請選擇列印站與紙張';end if;
  perform pg_advisory_xact_lock(hashtextextended(p_request::text,0));select * into prior from public.mail_print_jobs where request_id=p_request;
  if found then if prior.station_id<>p_station or prior.shipment_id<>(p_data->>'shipment_id')::uuid or prior.paper<>p_data->>'paper'or prior.actor->>'id'<>actor->>'id'then raise exception '列印識別碼已使用';end if;return jsonb_build_object('job_id',prior.id,'status',prior.status);end if;
  perform 1 from public.mail_print_stations where id=p_station and active for update;if not found then raise exception '列印站未啟用';end if;
  perform pg_advisory_xact_lock(hashtextextended(p_data->>'shipment_id',1));
  if exists(select 1 from public.mail_print_jobs where shipment_id=(p_data->>'shipment_id')::uuid and status='queued')then raise exception '這筆寄件已有等待列印的工作';end if;
  if exists(select 1 from public.mail_print_jobs where shipment_id=(p_data->>'shipment_id')::uuid and status in('claimed','spooled','uncertain'))and length(btrim(coalesce(p_data->>'reason','')))<3 then raise exception '此寄件可能已列印，請填補印原因並確認';end if;
  select jsonb_build_object('company_name',company_name,'contact_name',contact_name,'honorific',honorific,'postal_code',postal_code,'address',address,'phone',phone,'notes',notes)into m from public.mail_shipments where id=(p_data->>'shipment_id')::uuid;
  if m is null or nullif(btrim(m->>'address'),'')is null then raise exception '寄件地址不完整';end if;
  insert into public.mail_print_jobs(request_id,station_id,shipment_id,actor,snapshot,paper,reprint_reason)values(p_request,p_station,(p_data->>'shipment_id')::uuid,actor,m,p_data->>'paper',left(p_data->>'reason',500))returning * into j;
  insert into public.mail_print_audit(station_id,job_id,action,actor)values(p_station,j.id,'enqueue',actor);return jsonb_build_object('job_id',j.id,'status',j.status);
 end if;
 if p_op in('cancel','resolve')then
  select * into j from public.mail_print_jobs where id=(p_data->>'job_id')::uuid for update;if not found then raise exception '列印工作不存在';end if;
  if p_op='cancel'and j.status<>'queued'then raise exception '只能取消等待中的工作';end if;
  if p_op='resolve'and(j.status<>'uncertain'or p_staff<>'super-admin'or length(btrim(coalesce(p_data->>'reason','')))<3 or coalesce(p_data->>'outcome','')not in('spooled','cancelled'))then raise exception '請由最高管理員核對結果並填寫原因';end if;
  update public.mail_print_jobs set status=case when p_op='cancel'then 'cancelled'else p_data->>'outcome'end,settled_at=stamp,error=left(p_data->>'reason',500)where id=j.id;
  insert into public.mail_print_audit(station_id,job_id,action,actor)values(j.station_id,j.id,p_op,actor);return jsonb_build_object('ok',true);
 end if;
 if p_op='pull'then
  if nullif(btrim(p_data->>'printer_name'),'')is null then raise exception '請先選擇本機印表機';end if;
  with expired as(update public.mail_print_jobs set status='uncertain',error='列印站回報逾時，請人工核對是否已出紙',settled_at=stamp where station_id=s.id and status='claimed'and claimed_at<stamp-interval '2 minutes'returning id)insert into public.mail_print_audit(station_id,job_id,action,actor)select s.id,id,'lease_expired',actor from expired;
  if exists(select 1 from public.mail_print_jobs where station_id=s.id and status='claimed')then return jsonb_build_object('job',null,'next_poll_ms',30000);end if;
  select * into j from public.mail_print_jobs where station_id=s.id and status='queued'order by created_at,id limit 1 for update skip locked;
  if not found then return jsonb_build_object('job',null,'next_poll_ms',30000);end if;
  update public.mail_print_jobs set status='claimed',claimed_at=stamp,claim_token=gen_random_uuid()where id=j.id returning * into j;
  insert into public.mail_print_audit(station_id,job_id,action,actor)values(s.id,j.id,'claim',actor);
  return jsonb_build_object('job',jsonb_build_object('id',j.id,'claim_token',j.claim_token,'paper',j.paper,'label',j.snapshot),'next_poll_ms',1000);
 end if;
 if p_op='ack'then
  outcome:=p_data->>'outcome';if coalesce(outcome,'')not in('spooled','failed','uncertain')then raise exception '列印回報格式錯誤';end if;
  select * into j from public.mail_print_jobs where id=(p_data->>'job_id')::uuid and station_id=s.id for update;
  if not found or j.claim_token is distinct from (p_data->>'claim_token')::uuid then raise exception using errcode='42501',message='列印領件不符';end if;
  if j.status=outcome then return jsonb_build_object('ok',true);end if;
  if j.status not in('claimed','uncertain')then raise exception using errcode='P0002',message='列印工作已結束';end if;
  update public.mail_print_jobs set status=outcome,settled_at=stamp,error=left(p_data->>'error',500)where id=j.id;
  insert into public.mail_print_audit(station_id,job_id,action,actor)values(s.id,j.id,outcome,actor);return jsonb_build_object('ok',true);
 end if;
 raise exception '不支援的列印操作';
end;$$;
revoke all on function public.mail_print_command(text,text,uuid,text,uuid,jsonb)from public,anon,authenticated;
grant execute on function public.mail_print_command(text,text,uuid,text,uuid,jsonb)to service_role;
notify pgrst,'reload schema';
