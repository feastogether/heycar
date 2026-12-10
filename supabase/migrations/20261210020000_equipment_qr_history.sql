alter table public.equipment_loans drop constraint equipment_loans_borrow_source_check;
alter table public.equipment_loans add constraint equipment_loans_borrow_source_check check(borrow_source in('driver','admin','qr'));
alter table public.equipment_loans add column return_source text check(return_source in('qr'));
create table public.equipment_qr_requests(id uuid primary key,driver_id uuid not null references public.drivers(id),payload jsonb not null,result jsonb not null,created_at timestamptz not null default clock_timestamp());
alter table public.equipment_qr_requests enable row level security;
revoke all on public.equipment_qr_requests from public,anon,authenticated,service_role;
create index if not exists equipment_loans_item_history on public.equipment_loans(item_id,borrowed_at desc,id);
create index if not exists vehicle_loans_pending_count on public.vehicle_loans(status)where status in('pending_approval','return_pending');

create function public.equipment_item_history(p_item uuid,p_page integer default 1)returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare item public.equipment_items;begin
 if p_page is null or p_page not between 1 and 10000 then raise exception '頁碼錯誤';end if;
 select * into item from public.equipment_items where id=p_item;
 if not found then raise exception '用品不存在';end if;
 return jsonb_build_object('item',jsonb_build_object('id',item.id,'code',item.code,'kind',item.kind,'active',item.active,'deleted_at',item.deleted_at),'page',p_page,
 'total',(select count(*)from public.equipment_loans where item_id=p_item),
 'rows',coalesce((select jsonb_agg(to_jsonb(x)order by x.borrowed_at desc,x.id)from(select l.id,l.driver_id,d.name as driver_name,l.status,l.borrowed_at,l.returned_at,l.borrow_source,l.return_source,l.revision from public.equipment_loans l join public.drivers d on d.id=l.driver_id where l.item_id=p_item order by l.borrowed_at desc,l.id offset(p_page-1)*30 limit 30)x),'[]'));
end;$$;

create function public.equipment_qr_info(p_item uuid,p_driver uuid)returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare item public.equipment_items;loan public.equipment_loans;begin
 if p_driver is null or not exists(select 1 from public.drivers where id=p_driver)then raise exception '需要司機登入';end if;
 select * into item from public.equipment_items where id=p_item and deleted_at is null;
 if not found then raise exception '用品不存在或已移除';end if;
 select * into loan from public.equipment_loans where item_id=p_item and status='borrowed';
 return jsonb_build_object('item',jsonb_build_object('id',item.id,'code',item.code,'kind',item.kind,'active',item.active,'revision',item.revision),
 'available',loan.id is null,'borrowed_by',(select name from public.drivers where id=loan.driver_id),
 'borrowed_at',loan.borrowed_at,'own_loan',case when loan.driver_id=p_driver then jsonb_build_object('id',loan.id,'revision',loan.revision)else null end);
end;$$;
revoke all on function public.equipment_item_history(uuid,integer),public.equipment_qr_info(uuid,uuid)from public,anon,authenticated;
grant execute on function public.equipment_item_history(uuid,integer),public.equipment_qr_info(uuid,uuid)to service_role;

create function public.equipment_qr_action(p_driver uuid,p_item uuid,p_operation text,p_loan uuid,p_revision bigint,p_request uuid)returns jsonb
language plpgsql security definer set search_path='' as $$
declare item public.equipment_items;loan public.equipment_loans;before_loan jsonb;prior public.equipment_qr_requests;payload jsonb;result jsonb;actor jsonb;has_loan boolean;
begin
 if p_driver is null or p_item is null or p_request is null or p_operation is null or p_operation not in('borrow','return')or p_revision is null or p_revision<1 or(p_operation='borrow'and p_loan is not null)or(p_operation='return'and p_loan is null)then raise exception '掃碼借還內容錯誤';end if;
 select jsonb_build_object('id',id,'name',name,'role','driver')into actor from public.drivers where id=p_driver;
 if actor is null then raise exception '需要司機登入';end if;
 payload:=jsonb_build_object('item',p_item,'operation',p_operation,'loan',p_loan,'revision',p_revision);
 perform pg_advisory_xact_lock(hashtextextended(p_request::text,8174));
 select * into prior from public.equipment_qr_requests where id=p_request;
 if found then if prior.driver_id<>p_driver or prior.payload is distinct from payload then raise exception '掃碼識別碼已使用';end if;return prior.result;end if;
 select * into item from public.equipment_items where id=p_item for update;
 if not found then raise exception '用品不存在';end if;
 select * into loan from public.equipment_loans where item_id=p_item and status='borrowed'for update;has_loan:=found;
 before_loan:=case when has_loan then to_jsonb(loan)else null end;
 if p_operation='borrow'then
  if item.deleted_at is not null or not item.active then raise exception '用品已停用或移除';end if;
  if item.revision<>p_revision then raise exception '用品已更新，請重新讀取狀態';end if;
  if has_loan then raise exception '用品已有人借用，請重新讀取狀態';end if;
  perform public.driver_selection_check(array[p_driver]);
  insert into public.equipment_loans(id,item_id,driver_id,borrow_source)values(p_request,p_item,p_driver,'qr')returning * into loan;
 else
  if not has_loan then raise exception '用品已歸還，請重新讀取狀態';end if;
  if loan.driver_id<>p_driver then raise exception '僅借用本人可歸還';end if;
  if loan.id<>p_loan or loan.revision<>p_revision then raise exception '借用資料已更新，請重新讀取狀態';end if;
  update public.equipment_loans set status='returned',returned_at=clock_timestamp(),return_source='qr'where id=loan.id returning * into loan;
 end if;
 result:=jsonb_build_object('operation',p_operation,'item_code',item.code,'loan',to_jsonb(loan),'driver_name',actor->>'name');
 insert into public.hey_operation_audit(action,actor,details)values('equipment_qr_'||p_operation,actor,jsonb_build_object('request_id',p_request,'item_id',item.id,'loan_id',loan.id,'before',before_loan,'after',to_jsonb(loan),'mode','qr_confirmed'));
 insert into public.equipment_qr_requests(id,driver_id,payload,result)values(p_request,p_driver,payload,result);
 return result;
end;$$;
revoke all on function public.equipment_qr_action(uuid,uuid,text,uuid,bigint,uuid)from public,anon,authenticated;
grant execute on function public.equipment_qr_action(uuid,uuid,text,uuid,bigint,uuid)to service_role;
notify pgrst,'reload schema';
