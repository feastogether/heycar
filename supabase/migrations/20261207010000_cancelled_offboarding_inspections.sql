-- A cancelled return batch must not leave an actionable pending inspection.
-- Keep all tasks, photos, assignments and resignation records; only reconcile status.
create function public.inspection_sync_batch_cancellation() returns trigger
language plpgsql security definer set search_path='' as $$
declare t public.vehicle_inspection_tasks;after_task public.vehicle_inspection_tasks;
begin
 if new.cancelled_at is null then return new;end if;
 for t in select * from public.vehicle_inspection_tasks
  where batch_id=new.id and status not in('approved','cancelled') order by id for update loop
  update public.vehicle_inspection_tasks set status='cancelled',
   review_notes='整批取消：'||coalesce(new.cancel_reason,''),
   reviewed_at=clock_timestamp(),reviewed_by=coalesce(new.cancelled_by,'{}'::jsonb),
   revision=revision+1,updated_at=clock_timestamp() where id=t.id returning * into after_task;
  insert into public.vehicle_inspection_audit(batch_id,task_id,action,actor,details)
   values(new.id,t.id,'cancelled',coalesce(new.cancelled_by,'{}'::jsonb),
   jsonb_build_object('reason',coalesce(new.cancel_reason,''),'before',to_jsonb(t),
    'after',to_jsonb(after_task),'batch_cancelled',true,'status_reconciled',true));
 end loop;
 return new;
end;$$;
revoke all on function public.inspection_sync_batch_cancellation() from public,anon,authenticated,service_role;
create trigger inspection_sync_batch_cancellation after update of cancelled_at
 on public.vehicle_inspection_batches for each row
 when(new.cancelled_at is not null) execute function public.inspection_sync_batch_cancellation();

-- Reconcile only already-cancelled offboarding cases; never cancel an active case.
update public.vehicle_inspection_batches b set cancelled_at=b.cancelled_at
 where b.cancelled_at is not null
 and exists(select 1 from public.driver_offboarding_vehicles x
  join public.driver_offboarding_cases c on c.id=x.case_id
  join public.vehicle_inspection_tasks t on t.id=x.task_id
  where t.batch_id=b.id and c.status='cancelled')
 and exists(select 1 from public.vehicle_inspection_tasks t
  where t.batch_id=b.id and t.status not in('approved','cancelled'));
notify pgrst,'reload schema';
