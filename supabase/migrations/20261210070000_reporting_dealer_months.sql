-- Dealer-scoped reporting policy. Existing submissions, audits and legacy months are retained.
create table public.driver_reporting_dealer_months(
 like public.driver_reporting_months including defaults including constraints,
 dealer_id uuid not null,primary key(dealer_id,month)
);
create index driver_reporting_dealer_months_month on public.driver_reporting_dealer_months(month);
alter table public.driver_reporting_dealer_months enable row level security;
revoke all on public.driver_reporting_dealer_months from public,anon,authenticated,service_role;
-- Preserve currently enabled companies' existing windows; disabled companies stay closed.
insert into public.driver_reporting_dealer_months(dealer_id,month,is_open,opens_on,closes_on,allowed_days,blocked_dates,revision,updated_at,range_rules)
select p.id,m.month,m.is_open and coalesce(p.frontend_permissions->'driverReporting'='true'::jsonb,p.name='亞菲得股份有限公司'),m.opens_on,m.closes_on,m.allowed_days,m.blocked_dates,m.revision,m.updated_at,m.range_rules
from public.driver_reporting_months m cross join public.insurance_partners p where p.partner_type='dealer' and p.active;

-- Reject old in-flight/global writes instead of silently opening or changing unrelated companies.
create function public.driver_reporting_catalog_guard()returns trigger language plpgsql security definer set search_path=''as $$begin
 if TG_OP='INSERT' then if new.is_open then raise exception '請使用指定車商的月份設定，不可全車商開放';end if;
 elsif row(new.is_open,new.opens_on,new.closes_on,new.allowed_days,new.blocked_dates,new.range_rules)is distinct from row(old.is_open,old.opens_on,old.closes_on,old.allowed_days,old.blocked_dates,old.range_rules)then raise exception '請使用指定車商的月份設定，不可修改共用月份政策';end if;
 return new;end;$$;
create trigger driver_reporting_catalog_scope_guard before insert or update on public.driver_reporting_months for each row execute function public.driver_reporting_catalog_guard();
revoke all on function public.driver_reporting_catalog_guard()from public,anon,authenticated,service_role;

-- FUNCTIONS: preview can reload these after its legacy fixture setup without reseeding policies.
create or replace function public.driver_reporting_month_config(p_month date,p_dealer uuid)returns public.driver_reporting_months
language sql stable security definer set search_path='' as $$
 select (jsonb_populate_record(null::public.driver_reporting_months,to_jsonb(m))).* from public.driver_reporting_dealer_months m where m.month=p_month and m.dealer_id=p_dealer
$$;
create or replace function public.driver_reporting_save_dealer_month(p_month date,p_dealer uuid,p_config jsonb,p_revision bigint,p_actor jsonb)returns jsonb
language plpgsql security definer set search_path='' as $$
declare current_row public.driver_reporting_dealer_months;new_row public.driver_reporting_dealer_months;company public.insurance_partners;dates date[];day date;existing record;
begin
 if p_month is null or extract(day from p_month)<>1 or p_dealer is null or p_revision is null or p_revision<0 then raise exception '請選擇車商與有效月份';end if;
 if p_actor->>'role' is distinct from 'admin' then raise exception using errcode='42501',message='沒有報班管理權限';end if;
 perform pg_advisory_xact_lock(hashtextextended('driver-reporting:'||p_month::text,0));
 select * into company from public.insurance_partners where id=p_dealer and partner_type='dealer'and active for share;
 if not found then raise exception '請選擇有效車商';end if;
 if (p_config->>'is_open')::boolean and not coalesce(company.frontend_permissions->'driverReporting'='true'::jsonb,company.name='亞菲得股份有限公司')then raise exception '此車商尚未啟用司機報班權限，請先至廠商管理開啟';end if;
 select * into current_row from public.driver_reporting_dealer_months where month=p_month and dealer_id=p_dealer for update;
 if coalesce(current_row.revision,0) is distinct from p_revision then raise exception '此車商月份設定已更新，請重新整理後再儲存';end if;
 select coalesce(array_agg(distinct x::date order by x::date),'{}')into dates from jsonb_array_elements_text(coalesce(p_config->'blocked_dates','[]'))x;
 foreach day in array dates loop if day is null or day<p_month or day>=(p_month+interval '1 month')::date then raise exception '禁休日必須在所選月份內';end if;end loop;
 if exists(select 1 from public.driver_reporting_submissions s left join public.drivers d on d.id=s.driver_id where s.month=p_month and to_jsonb(s)->>'admin_edited_at' is null and s.off_dates&&dates and (s.dealer_name=company.name or d.dealer_partner_id=p_dealer or(d.dealer_partner_id is null and d.fleet_name=company.name)))then raise exception '禁休日與此車商已送出的休假重疊，請先核對現有報班；不會覆蓋司機資料';end if;
 p_config:=jsonb_set(p_config,'{range_rules}',coalesce(p_config->'range_rules',current_row.range_rules,'[]'::jsonb));
 perform public.check_driver_reporting_ranges(p_month,p_config->'range_rules',null);
 for existing in select s.off_dates from public.driver_reporting_submissions s left join public.drivers d on d.id=s.driver_id where s.month=p_month and to_jsonb(s)->>'admin_edited_at'is null and (s.dealer_name=company.name or d.dealer_partner_id=p_dealer or(d.dealer_partner_id is null and d.fleet_name=company.name))loop
  begin perform public.check_driver_reporting_ranges(p_month,p_config->'range_rules',existing.off_dates);exception when others then raise exception '條件限休與此車商已送出的報班衝突，請先核對既有資料';end;
 end loop;
 -- Legacy month remains a closed catalog/FK parent. Never open other companies implicitly.
 insert into public.driver_reporting_months(month,is_open,opens_on,closes_on,allowed_days)values(p_month,false,(p_config->>'opens_on')::date,(p_config->>'closes_on')::date,4)on conflict(month)do nothing;
 insert into public.driver_reporting_dealer_months(dealer_id,month,is_open,opens_on,closes_on,allowed_days,blocked_dates,range_rules)
 values(p_dealer,p_month,(p_config->>'is_open')::boolean,(p_config->>'opens_on')::date,(p_config->>'closes_on')::date,(p_config->>'allowed_days')::integer,dates,p_config->'range_rules')
 on conflict(dealer_id,month)do update set is_open=excluded.is_open,opens_on=excluded.opens_on,closes_on=excluded.closes_on,allowed_days=excluded.allowed_days,blocked_dates=excluded.blocked_dates,range_rules=excluded.range_rules,revision=driver_reporting_dealer_months.revision+1,updated_at=clock_timestamp()returning * into new_row;
 insert into public.driver_reporting_audit(month,actor,action,details)values(p_month,p_actor,'dealer_month_settings',jsonb_build_object('dealer_id',p_dealer,'dealer_name',company.name,'before',to_jsonb(current_row),'after',to_jsonb(new_row)));
 return to_jsonb(new_row);
end;$$;
create or replace function public.driver_reporting_save_month(p_month date,p_config jsonb,p_revision bigint,p_actor jsonb)returns jsonb language plpgsql security definer set search_path='' as $$begin raise exception '請指定車商，使用新版車商月份設定';end;$$;

create or replace function public.driver_reporting_load(p_month date, p_driver uuid default null) returns jsonb
language plpgsql security definer set search_path = '' set jit='off' as $$
declare result jsonb; begin
  if p_month is null or extract(day from p_month) <> 1 then raise exception '月份格式錯誤'; end if;
  if p_driver is not null and public.driver_reporting_dealer(p_driver) is null then raise exception '所屬車商尚未開放司機報班'; end if;
  select jsonb_build_object(
    'dealers',case when p_driver is null then public.driver_reporting_dealers()else '[]'::jsonb end,'month',p_month,'server_today',(clock_timestamp() at time zone 'Asia/Taipei')::date,
    'config',case when p_driver is null then null else(select to_jsonb(m)from public.driver_reporting_dealer_months m where m.month=p_month and m.dealer_id=public.driver_reporting_dealer(p_driver))end,
    'dealer_configs',case when p_driver is null then coalesce((select jsonb_agg(to_jsonb(m)order by m.dealer_id)from public.driver_reporting_dealer_months m where m.month=p_month),'[]')else '[]'::jsonb end,
    'months',coalesce((select jsonb_agg(to_char(m.month,'YYYY-MM') order by m.month desc)
      from public.driver_reporting_months m where p_driver is null or exists(select 1 from public.driver_reporting_dealer_months cm where cm.month=m.month and cm.dealer_id=public.driver_reporting_dealer(p_driver)and cm.is_open)
      or exists(select 1 from public.driver_reporting_submissions s where s.month=m.month and s.driver_id=p_driver)),'[]'),
    'rows',coalesce((select jsonb_agg(jsonb_build_object(
      'driver_id',d.id,'driver_name',d.name,'driver_status',d.driver_status,'dealer_name',coalesce(p.name,nullif(d.fleet_name,''),s.dealer_name,'未設定車商'),'dealer_id',p.id,
      'submission',case when s.id is null then null else to_jsonb(s) end) order by d.name,d.id)
      from public.drivers d
      left join public.insurance_partners p on(case when d.dealer_partner_id is not null then p.id=d.dealer_partner_id else p.name=d.fleet_name and(select count(*)from public.insurance_partners pp where pp.name=d.fleet_name)=1 end)
      left join public.driver_reporting_submissions s on s.driver_id=d.id and s.month=p_month
      where((p_driver is null and public.driver_reporting_admin_allowed(d.id))or d.id=p_driver)),'[]'),
    'audit',case when p_driver is null then coalesce((select jsonb_agg(to_jsonb(a) order by a.created_at desc,a.id desc)
      from (select * from public.driver_reporting_audit where month=p_month order by created_at desc,id desc limit 100) a),'[]') else '[]'::jsonb end
  ) into result;
  return result;
end; $$;

create or replace function public.driver_reporting_submit(p_month date,p_driver uuid,p_dates date[],p_revision bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare cfg public.driver_reporting_months; saved public.driver_reporting_submissions; dealer uuid; driver record; day date; begin
  if p_month is null or extract(day from p_month)<>1 then raise exception '月份格式錯誤'; end if;
  perform pg_advisory_xact_lock(hashtextextended('driver-reporting:'||p_month::text,0));
  dealer:=public.driver_reporting_dealer(p_driver);
  if dealer is null then raise exception '所屬車商尚未開放司機報班';end if;
  select * into cfg from public.driver_reporting_month_config(p_month,dealer);
  if cfg.month is null then raise exception '此車商本月尚未開放報班';end if;
  if cfg.revision is distinct from p_revision then raise exception '月份設定已變更，請重新整理後重新確認休假'; end if;
  if not cfg.is_open or (clock_timestamp() at time zone 'Asia/Taipei')::date not between cfg.opens_on and cfg.closes_on then
    raise exception '目前不在報班開放期間'; end if;
  -- Lock driver and dealer so a concurrent permission change cannot authorize a stale submit.
  select * into driver from public.drivers where id=p_driver for share;
  dealer := public.driver_reporting_dealer(p_driver);
  if dealer is null then raise exception '所屬車商尚未開放司機報班'; end if;
  perform 1 from public.insurance_partners where id=dealer for share;
  if public.driver_reporting_dealer(p_driver) is distinct from dealer then raise exception '車商權限已變更，請重新登入'; end if;
  if p_dates is null or cardinality(p_dates)>31 then raise exception '休假日期格式錯誤'; end if;
  if cardinality(p_dates)<>(select count(distinct x) from unnest(p_dates) x) then raise exception '休假日期不可重複或空白'; end if;
  foreach day in array p_dates loop
    if day<p_month or day>=(p_month+interval '1 month')::date or day=any(cfg.blocked_dates) then raise exception '包含禁休日或非本月日期'; end if;
  end loop;
  perform public.check_driver_reporting_ranges(p_month,cfg.range_rules,p_dates);
  insert into public.driver_reporting_submissions(month,driver_id,driver_name,dealer_name,off_dates,allowed_days,range_rules)
    select p_month,p_driver,driver.name,p.name,array(select x from unnest(p_dates) x order by x),cfg.allowed_days,cfg.range_rules
    from public.insurance_partners p where p.id=dealer
    on conflict(month,driver_id) do nothing returning * into saved;
  if saved.id is null then raise exception '本月已送出，不能重複送出或修改'; end if;
  insert into public.driver_reporting_audit(month,submission_id,actor,action,details)
    values(p_month,saved.id,jsonb_build_object('id',p_driver,'name',driver.name,'role','driver'),'submitted',
      jsonb_build_object('dates',saved.off_dates,'over_quota',cardinality(saved.off_dates)>cfg.allowed_days));
  return to_jsonb(saved);
end; $$;

do $install$begin if to_regprocedure('public.driver_reporting_admin_set(date,uuid,date[],bigint,text,jsonb)')is not null then execute $fn$create or replace function public.driver_reporting_admin_set(p_month date,p_driver uuid,p_dates date[],p_revision bigint,p_note text,p_actor jsonb)returns jsonb language plpgsql security definer set search_path='' as $$
declare saved public.driver_reporting_submissions;cfg public.driver_reporting_months;d public.drivers;dealer public.insurance_partners;day date;begin
 if p_month is null or extract(day from p_month)<>1 or p_revision is null or p_revision<0 or not public.driver_reporting_admin_allowed(p_driver) then raise exception '請確認月份與可報班司機';end if;
 if p_dates is null or cardinality(p_dates)>31 or cardinality(p_dates)<>(select count(distinct x)from unnest(p_dates)x)or array_position(p_dates,null)is not null then raise exception '休假日期不可重複、空白或超過31天';end if;
 foreach day in array p_dates loop if day<p_month or day>=(p_month+interval '1 month')::date then raise exception '只能編輯該月份的休假日期';end if;end loop;
 if length(coalesce(p_note,''))>1000 then raise exception '修改備註最多1000字';end if;
 perform pg_advisory_xact_lock(hashtextextended('driver-reporting:'||p_month::text,0));
 select * into saved from public.driver_reporting_submissions where month=p_month and driver_id=p_driver for update;
 if found then return public.driver_reporting_admin_edit(saved.id,p_dates,p_revision,p_note,p_actor);end if;
 if p_revision<>0 then raise exception '報班已更新，請重新整理';end if;
 select * into cfg from public.driver_reporting_months where month=p_month for update;
 if not found then
  insert into public.driver_reporting_months(month,is_open,opens_on,closes_on,allowed_days)values(p_month,false,p_month,p_month,4)returning * into cfg;
  insert into public.driver_reporting_audit(month,actor,action,details)values(p_month,p_actor,'month_settings',jsonb_build_object('after',to_jsonb(cfg),'reason','後台安排休假，月份仍未開放'));
 end if;
 select * into d from public.drivers where id=p_driver;select * into dealer from public.insurance_partners where id=d.dealer_partner_id or(d.dealer_partner_id is null and name=d.fleet_name)order by id limit 1;
 if exists(select 1 from public.driver_reporting_dealer_months where month=p_month and dealer_id=dealer.id)then select * into cfg from public.driver_reporting_month_config(p_month,dealer.id);end if;
 insert into public.driver_reporting_submissions(month,driver_id,driver_name,dealer_name,off_dates,allowed_days,range_rules,status,reviewed_at,reviewer_name,admin_edited_at,admin_editor_name,admin_edit_note)
 values(p_month,p_driver,d.name,coalesce(dealer.name,nullif(d.fleet_name,''),'未設定車商'),array(select x from unnest(p_dates)x order by x),cfg.allowed_days,cfg.range_rules,'approved',clock_timestamp(),p_actor->>'name',clock_timestamp(),p_actor->>'name',coalesce(p_note,''))returning * into saved;
 insert into public.driver_reporting_audit(month,submission_id,actor,action,details)values(p_month,saved.id,p_actor,'admin_created',jsonb_build_object('before',null,'after',to_jsonb(saved),'reason',coalesce(p_note,''),'constraints_overridden',true));return to_jsonb(saved);end;$$;$fn$;end if;end;$install$;

do $install$begin if to_regprocedure('public.driver_roster_stamp(date)')is not null then execute $fn$create or replace function public.driver_roster_stamp(p_month date)returns text language sql stable security definer set search_path='' set jit='off' as $$
select md5(coalesce(string_agg(value,'|'order by value),''))from(
select 'r:'||id::text||':'||revision::text as value from public.driver_reporting_submissions where month=p_month
union all select 'n:'||driver_id::text||':'||work_on::text||':'||revision::text from public.driver_roster_notes where work_on>=p_month and work_on<(p_month+interval '1 month')
union all select 's:'||driver_id::text||':'||revision::text from public.driver_roster_shifts where month=p_month
union all select 'p:'||driver_id::text||':'||revision::text from public.driver_roster_profiles
union all select 'd:'||id::text||':'||coalesce(d.name,'')||':'||coalesce(d.region,'')||':'||coalesce(driver_status,'')||':'||coalesce(dealer_partner_id::text,'')||':'||coalesce(fleet_name,'')from public.drivers d
union all select 'op:'||d.id::text||':'||coalesce(d.onboarding_completed_at::text,'')||':'||md5(coalesce(public.onboarding_roster_plan(d.onboarding_progress)::text,''))from public.drivers d where btrim(driver_status)in('待上線','跑趟中')
union all select 'v:'||(statement_timestamp()at time zone 'Asia/Taipei')::date::text||':'||md5(jsonb_build_object('id',v.id,'plate',v.plate_no,'assignment',public.vehicle_assignment_stamp(jsonb_build_object('driver_history',v.driver_history,'current_driver_id',v.current_driver_id,'assigned_driver_names',v.assigned_driver_names,'model',v.model)),'model',jsonb_build_object('driver_history',v.driver_history,'current_driver_id',v.current_driver_id,'assigned_driver_names',v.assigned_driver_names,'model',v.model)->>'model')::text)from public.vehicles v
union all select 'dealer-month:'||dealer_id::text||':'||month::text||':'||revision::text from public.driver_reporting_dealer_months where month=p_month
union all select 'month:'||month::text||':'||revision::text from public.driver_reporting_months where month=p_month
union all select 'partner:'||id::text||':'||md5(jsonb_build_object('name',name,'active',active,'type',partner_type,'reporting',frontend_permissions->'driverReporting')::text)from public.insurance_partners
union all select 'c:'||md5(to_jsonb(c)::text)from public.calendar_events c where event_date>=p_month and event_date<(p_month+interval '1 month')and event_type in('maintenance','repair','tires'))s
$$;$fn$;end if;end;$install$;

revoke all on function public.driver_reporting_month_config(date,uuid),public.driver_reporting_save_dealer_month(date,uuid,jsonb,bigint,jsonb)from public,anon,authenticated;
grant execute on function public.driver_reporting_month_config(date,uuid),public.driver_reporting_save_dealer_month(date,uuid,jsonb,bigint,jsonb)to service_role;
notify pgrst,'reload schema';
