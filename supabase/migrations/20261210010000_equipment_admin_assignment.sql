-- Explicit back-office registration; driver borrowing still requires its photo.
alter table public.equipment_loans add column borrow_source text not null default 'driver' check(borrow_source in('driver','admin'));
create or replace function public.equipment_borrower_info(p_item uuid)returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare loan public.equipment_loans;item public.equipment_items;begin
 select * into item from public.equipment_items where id=p_item and deleted_at is null;
 if not found then raise exception '用品不存在或已移除，請重新整理';end if;
 select * into loan from public.equipment_loans where item_id=p_item and status='borrowed';
 return jsonb_build_object('item',jsonb_build_object('id',item.id,'code',item.code,'active',item.active,'revision',item.revision),
 'loan',case when loan.id is null then null else to_jsonb(loan)end,
 'driver_name',(select name from public.drivers where id=loan.driver_id),
 'changes',coalesce((select jsonb_agg(x.value order by x.created_at desc)from(select jsonb_build_object('actor',a.actor,'created_at',a.created_at,'reason',a.details->>'reason','before_name',a.details->>'before_name','after_name',a.details->>'after_name')as value,a.created_at from public.hey_operation_audit a where a.action in('equipment_borrower_assign','equipment_borrower_change')and a.details->>'item_id'=p_item::text order by a.created_at desc,a.id desc limit 20)x),'[]'));
end;$$;
create function public.equipment_borrower_assign(p_staff text,p_item uuid,p_driver uuid,p_revision bigint,p_request uuid,p_reason text)returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor jsonb;payload jsonb;prior public.equipment_borrower_changes;item public.equipment_items;loan public.equipment_loans;driver_name text;result jsonb;
begin
 if p_staff='super-admin'then actor:=jsonb_build_object('id',p_staff,'name','最高管理員','role','admin');
 else select jsonb_build_object('id',id,'name',name,'role','admin')into actor from public.admin_users where id::text=p_staff and active;
 if actor is null then raise exception '員工未啟用或不存在';end if;end if;
 if p_request is null or p_item is null or p_driver is null or p_revision is null or p_revision<1 or nullif(btrim(p_reason),'')is null or length(p_reason)>500 then raise exception '請選擇借用人並填寫登記原因';end if;
 payload:=jsonb_build_object('operation','assign','item',p_item,'driver',p_driver,'revision',p_revision,'reason',btrim(p_reason));
 perform pg_advisory_xact_lock(hashtextextended(p_request::text,8173));
 select * into prior from public.equipment_borrower_changes where id=p_request;
 if found then if prior.actor->>'id'is distinct from actor->>'id'or prior.request_data is distinct from payload then raise exception '登記識別碼已使用';end if;return prior.result;end if;
 perform public.driver_selection_check(array[p_driver]);
 select name into driver_name from public.drivers where id=p_driver;
 select * into item from public.equipment_items where id=p_item for update;
 if not found or item.deleted_at is not null or not item.active then raise exception '用品已停用或移除，請重新整理';end if;
 if item.revision<>p_revision then raise exception '用品已更新，請重新整理後再指定';end if;
 if exists(select 1 from public.equipment_loans where item_id=p_item and status='borrowed')then raise exception '用品已有人借用，請重新整理後編輯借用人';end if;
 insert into public.equipment_loans(id,item_id,driver_id,borrow_source)values(p_request,p_item,p_driver,'admin')returning * into loan;
 result:=jsonb_build_object('saved',true,'loan',to_jsonb(loan),'driver_name',driver_name);
 insert into public.hey_operation_audit(action,actor,details)values('equipment_borrower_assign',actor,
 jsonb_build_object('request_id',p_request,'loan_id',loan.id,'item_id',p_item,'reason',btrim(p_reason),'before',null,'after',to_jsonb(loan),'before_name',null,'after_name',driver_name,'registration_mode','admin'));
 insert into public.equipment_borrower_changes(id,loan_id,actor,request_data,result)values(p_request,loan.id,actor,payload,result);
 return result;
end;$$;
revoke all on function public.equipment_borrower_info(uuid),public.equipment_borrower_assign(text,uuid,uuid,bigint,uuid,text)from public,anon,authenticated;
grant execute on function public.equipment_borrower_info(uuid),public.equipment_borrower_assign(text,uuid,uuid,bigint,uuid,text)to service_role;
notify pgrst,'reload schema';
