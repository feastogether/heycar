create table public.office_space_statuses (
  staff_id text primary key,
  availability text not null check (availability in ('available','busy','away')),
  expires_at timestamptz not null
);
alter table public.office_space_statuses enable row level security;
revoke all on public.office_space_statuses from public,anon,authenticated,service_role;

create function public.office_space_status(p_staff text,p_availability text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
  perform public.service_management_actor(p_staff);
  if p_availability = 'clear' then
    delete from public.office_space_statuses where staff_id=p_staff;
  elsif p_availability is not null then
    insert into public.office_space_statuses(staff_id,availability,expires_at)
    values(p_staff,p_availability,statement_timestamp()+interval '12 hours')
    on conflict(staff_id) do update set availability=excluded.availability,expires_at=excluded.expires_at;
  end if;
  return jsonb_build_object('statuses',coalesce((
    select jsonb_object_agg(s.staff_id,s.availability)
    from public.office_space_statuses s
    where s.expires_at>statement_timestamp()
      and (s.staff_id='super-admin' or exists(
        select 1 from public.admin_users u where u.id::text=s.staff_id and u.active))
  ),'{}'::jsonb));
end;
$$;
revoke all on function public.office_space_status(text,text) from public,anon,authenticated;
grant execute on function public.office_space_status(text,text) to service_role;
notify pgrst,'reload schema';
