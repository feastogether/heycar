alter table public.equipment_loans add column revision bigint not null default 1;
create function public.equipment_loan_revision()returns trigger language plpgsql set search_path='' as $$begin new.revision:=old.revision+1;return new;end;$$;
revoke all on function public.equipment_loan_revision()from public,anon,authenticated,service_role;
create trigger equipment_loan_revision before update on public.equipment_loans for each row execute function public.equipment_loan_revision();
create table public.equipment_borrower_changes(
 id uuid primary key,loan_id uuid not null references public.equipment_loans(id),
 actor jsonb not null,request_data jsonb not null,result jsonb not null,
 created_at timestamptz not null default clock_timestamp());
alter table public.equipment_borrower_changes enable row level security;
revoke all on public.equipment_borrower_changes from public,anon,authenticated,service_role;

create function public.equipment_borrower_info(p_item uuid)returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare loan public.equipment_loans;begin
 select * into loan from public.equipment_loans where item_id=p_item and status='borrowed';
 if not found then raise exception '用品已歸還或目前沒有借用人，請重新整理';end if;
 return jsonb_build_object('loan',to_jsonb(loan),'driver_name',(select name from public.drivers where id=loan.driver_id),
 'changes',coalesce((select jsonb_agg(x.value order by x.created_at desc)from(select jsonb_build_object('actor',a.actor,'created_at',a.created_at,'reason',a.details->>'reason','before_name',a.details->>'before_name','after_name',a.details->>'after_name')as value,a.created_at from public.hey_operation_audit a where a.action='equipment_borrower_change'and a.details->>'loan_id'=loan.id::text order by a.created_at desc,a.id desc limit 20)x),'[]'));
end;$$;

create function public.equipment_borrower_change(p_staff text,p_item uuid,p_loan uuid,p_driver uuid,p_revision bigint,p_request uuid,p_reason text)returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor jsonb;payload jsonb;prior public.equipment_borrower_changes;loan public.equipment_loans;before_loan jsonb;next_driver text;previous_driver text;result jsonb;
begin
 if p_staff='super-admin'then actor:=jsonb_build_object('id',p_staff,'name','最高管理員','role','admin');
 else select jsonb_build_object('id',id,'name',name,'role','admin')into actor from public.admin_users where id::text=p_staff and active;
 if actor is null then raise exception '員工未啟用或不存在';end if;end if;
 if p_request is null or p_item is null or p_loan is null or p_driver is null or p_revision is null or p_revision<1 or nullif(btrim(p_reason),'')is null or length(p_reason)>500 then raise exception '請選擇借用人並填寫更正原因';end if;
 payload:=jsonb_build_object('item',p_item,'loan',p_loan,'driver',p_driver,'revision',p_revision,'reason',btrim(p_reason));
 perform pg_advisory_xact_lock(hashtextextended(p_request::text,8173));
 select * into prior from public.equipment_borrower_changes where id=p_request;
 if found then if prior.actor->>'id'is distinct from actor->>'id'or prior.request_data is distinct from payload then raise exception '更正識別碼已使用';end if;return prior.result;end if;
 perform public.driver_selection_check(array[p_driver]);
 select name into next_driver from public.drivers where id=p_driver;
 perform 1 from public.equipment_items where id=p_item and deleted_at is null for update;
 if not found then raise exception '用品已移除，請重新整理';end if;
 select * into loan from public.equipment_loans where id=p_loan and item_id=p_item for update;
 if not found or loan.status<>'borrowed'then raise exception '用品已歸還或借用資料已變更，請重新整理';end if;
 if loan.revision<>p_revision then raise exception '借用人已更新，請重新整理後再修改';end if;
 if loan.driver_id=p_driver then raise exception '請選擇不同的借用人';end if;
 before_loan:=to_jsonb(loan);select name into previous_driver from public.drivers where id=loan.driver_id;
 update public.equipment_loans set driver_id=p_driver where id=loan.id returning * into loan;
 result:=jsonb_build_object('saved',true,'loan',to_jsonb(loan),'driver_name',next_driver);
 insert into public.hey_operation_audit(action,actor,details)values('equipment_borrower_change',actor,
 jsonb_build_object('request_id',p_request,'loan_id',p_loan,'item_id',p_item,'reason',btrim(p_reason),'before',before_loan,'after',to_jsonb(loan),'before_name',previous_driver,'after_name',next_driver));
 insert into public.equipment_borrower_changes(id,loan_id,actor,request_data,result)values(p_request,p_loan,actor,payload,result);
 return result;
end;$$;
revoke all on function public.equipment_borrower_info(uuid),public.equipment_borrower_change(text,uuid,uuid,uuid,bigint,uuid,text)from public,anon,authenticated;
grant execute on function public.equipment_borrower_info(uuid),public.equipment_borrower_change(text,uuid,uuid,uuid,bigint,uuid,text)to service_role;
notify pgrst,'reload schema';
