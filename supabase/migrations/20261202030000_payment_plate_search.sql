-- Read-only payment search. Resolve only effective assignments, without downloading vehicle attachments.
create function public.office_payment_links()returns table(driver_id uuid,plate_no text)language sql stable security definer set search_path='' set jit='off' as $$
 select distinct d.id,v.plate_no from public.vehicles v
 cross join lateral jsonb_array_elements(public.vehicle_assignment_records(jsonb_build_object('driver_history',v.driver_history,'current_driver_id',v.current_driver_id,'assigned_driver_names',v.assigned_driver_names),(statement_timestamp()at time zone 'Asia/Taipei')::date))h
 join public.drivers d on public.vehicle_assignment_matches(h,d.id)
$$;
revoke all on function public.office_payment_links()from public,anon,authenticated;
grant execute on function public.office_payment_links()to service_role;

create or replace function public.office_payment_page(p_filters jsonb default '{}'::jsonb,p_page integer default 1,p_directory boolean default false)
returns jsonb language sql stable security invoker set search_path='' set jit='off' as $$
 with links as materialized(select * from public.office_payment_links()),
 plates as materialized(select driver_id,array_agg(plate_no order by plate_no)as plates from links group by driver_id),
 query as(select lower(coalesce(p_filters->>'query',''))as text,upper(regexp_replace(translate(coalesce(p_filters->>'query',''),'ＡＢＣＤＥＦＧＨＩＪＫＬＭＮＯＰＱＲＳＴＵＶＷＸＹＺａｂｃｄｅｆｇｈｉｊｋｌｍｎｏｐｑｒｓｔｕｖｗｘｙｚ０１２３４５６７８９','ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'),'[^a-zA-Z0-9]','','g'))as plate),
 filtered as materialized (
  select p.*,d.name as driver_name,d.phone as driver_phone,c.name as dealer_name,coalesce(v.plates,array[]::text[])as plates
  from public.payment_notices p left join public.drivers d on d.id=p.driver_id left join public.insurance_partners c on c.id=d.dealer_partner_id left join plates v on v.driver_id=p.driver_id cross join query q
  where (coalesce(p_filters->>'status','')=''or p.status=p_filters->>'status')
   and(coalesce(p_filters->>'type','')=''or p.fee_type=p_filters->>'type')
   and(coalesce(p_filters->>'dealer','')=''or d.dealer_partner_id=nullif(p_filters->>'dealer','')::uuid)
   and(coalesce(p_filters->>'from','')=''or p.due_date>=nullif(p_filters->>'from','')::date)
   and(coalesce(p_filters->>'to','')=''or p.due_date<=nullif(p_filters->>'to','')::date)
   and(q.text=''or strpos(lower(concat_ws(' ',d.name,d.phone,p.fee_type,p.content)),q.text)>0 or q.plate<>''and exists(select 1 from unnest(v.plates)plate where strpos(upper(regexp_replace(plate,'[^a-zA-Z0-9]','','g')),q.plate)>0))
 ),stats as(select count(*)as total,count(*)filter(where status='pending')as pending_count,coalesce(sum(amount)filter(where status='pending'),0)as pending_amount from filtered),
 page_rows as(select * from filtered order by coalesce(status='pending',false)desc,due_date asc nulls last,created_at desc,id limit 50 offset(greatest(1,least(p_page,greatest(1,ceil((select total from stats)/50.0)::integer)))-1)*50)
 select jsonb_build_object('rows',coalesce((select jsonb_agg(to_jsonb(r))from page_rows r),'[]'::jsonb),'total',total,'pending_count',pending_count,'pending_amount',pending_amount,'page',greatest(1,least(p_page,greatest(1,ceil(total/50.0)::integer))),'page_size',50,
 'types',coalesce((select jsonb_agg(fee_type order by fee_type)from(select distinct fee_type from public.payment_notices where fee_type is not null)t),'[]'::jsonb))
 ||case when p_directory then jsonb_build_object('drivers',coalesce((select jsonb_agg(jsonb_build_object('id',d.id,'name',d.name,'phone',d.phone,'driver_status',d.driver_status,'dealer_partner_id',d.dealer_partner_id,'plates',coalesce(v.plates,array[]::text[]))order by d.name)from public.drivers d left join plates v on v.driver_id=d.id),'[]'::jsonb),'dealers',coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',name)order by name)from public.insurance_partners where partner_type='dealer'),'[]'::jsonb))else '{}'::jsonb end from stats;
$$;
revoke all on function public.office_payment_page(jsonb,integer,boolean)from public,anon,authenticated;
grant execute on function public.office_payment_page(jsonb,integer,boolean)to service_role;
notify pgrst,'reload schema';
