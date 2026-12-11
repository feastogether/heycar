-- Personal office decorations follow the assigned employee, separate from seat layout.
create table public.office_desk_decorations (
 owner_id text primary key,
 toy text check (toy in ('grin','moon-cat','cream-cat','astronaut','penguin','robot')),
 plant text check (plant in ('succulent','monstera','cactus','daisy')),
 watered_on date,
 revision integer not null default 0,
 check ((plant is null) = (watered_on is null))
);
alter table public.office_desk_decorations enable row level security;
revoke all on public.office_desk_decorations from public,anon,authenticated,service_role;

create function public.office_desk_decor_read(p_staff text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 perform public.service_management_actor(p_staff);
 return coalesce((
  select jsonb_agg(to_jsonb(d) order by d.owner_id)
  from public.office_desk_decorations d
  join public.office_space_layout l on l.id
  where exists(select 1 from jsonb_array_elements(l.layout->'seats') s where s->>'person_id'=d.owner_id)
   and (d.owner_id='super-admin' or exists(select 1 from public.admin_users u where u.id::text=d.owner_id and u.active))
 ),'[]'::jsonb);
end;
$$;

create function public.office_desk_decor_write(p_staff text,p_seat text,p_revision integer,p_operation text,p_item text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 live_layout jsonb;
 current_row public.office_desk_decorations;
 today date := (clock_timestamp() at time zone 'Asia/Taipei')::date;
 next_toy text;
 next_plant text;
 next_water date;
begin
 perform public.service_management_actor(p_staff);
 select layout into live_layout from public.office_space_layout where id for share;
 if not exists(select 1 from jsonb_array_elements(live_layout->'seats') s where s->>'id'=p_seat and s->>'person_id'=p_staff) then
  raise exception using errcode='42501',message='只能布置自己的座位';
 end if;
 perform pg_advisory_xact_lock(hashtextextended('office-desk:'||p_staff,0));
 select * into current_row from public.office_desk_decorations where owner_id=p_staff;
 if coalesce(current_row.revision,0) is distinct from p_revision then
  raise exception using errcode='40001',message='桌面已更新，請重新整理後再試';
 end if;
 next_toy := current_row.toy;
 next_plant := current_row.plant;
 next_water := current_row.watered_on;
 case p_operation
 when 'toy' then
  if p_item is not null and p_item not in ('grin','moon-cat','cream-cat','astronaut','penguin','robot') then
   raise exception '找不到這款公仔';
  end if;
  next_toy := p_item;
 when 'plant' then
  if p_item is not null and p_item not in ('succulent','monstera','cactus','daisy') then
   raise exception '找不到這種盆栽';
  end if;
  if p_item is distinct from current_row.plant then
   next_plant := p_item;
   next_water := case when p_item is null then null else today end;
  end if;
 when 'water','replant' then
  if current_row.plant is null then raise exception '請先選一盆植物'; end if;
  if p_operation='water' and today-current_row.watered_on>=2 then
   raise exception '盆栽已枯死，請重新種植';
  elsif p_operation='replant' and today-current_row.watered_on<2 then
   raise exception '盆栽仍可繼續照顧';
  end if;
  next_water := today;
 else raise exception '未知的桌面操作';
 end case;
 if row(next_toy,next_plant,next_water) is not distinct from row(current_row.toy,current_row.plant,current_row.watered_on) then
  return jsonb_build_object('owner_id',p_staff,'toy',next_toy,'plant',next_plant,'watered_on',next_water,'revision',p_revision);
 end if;
 insert into public.office_desk_decorations(owner_id,toy,plant,watered_on,revision)
 values(p_staff,next_toy,next_plant,next_water,p_revision+1)
 on conflict(owner_id) do update set toy=excluded.toy,plant=excluded.plant,watered_on=excluded.watered_on,revision=excluded.revision
 returning * into current_row;
 return to_jsonb(current_row);
end;
$$;

revoke all on function public.office_desk_decor_read(text),public.office_desk_decor_write(text,text,integer,text,text) from public,anon,authenticated;
grant execute on function public.office_desk_decor_read(text),public.office_desk_decor_write(text,text,integer,text,text) to service_role;
