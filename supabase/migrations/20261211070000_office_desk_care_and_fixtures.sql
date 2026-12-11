-- Start the care clock for existing aquariums at migration time.
alter table public.office_desk_decorations add column fish_since date;
update public.office_desk_decorations
 set fish_since=(clock_timestamp() at time zone 'Asia/Taipei')::date
 where fish is not null;

create or replace function public.office_desk_decor_write_v2(p_staff text,p_seat text,p_revision integer,p_operation text,p_item text,p_positions jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 live_layout jsonb;
 current_row public.office_desk_decorations;
 today date := (clock_timestamp() at time zone 'Asia/Taipei')::date;
 next_toy text;
 next_plant text;
 next_water date;
 next_fish text;
 next_fed date;
 next_since date;
 next_positions jsonb;
 position_kind text;
 point jsonb;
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
 next_fish := current_row.fish;
 next_fed := current_row.fed_on;
 next_since := current_row.fish_since;
 next_positions := coalesce(current_row.positions,'{}'::jsonb);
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
 when 'fish' then
  if p_item is not null and p_item not in ('goldfish','betta','tetra') then
   raise exception '找不到這種魚';
  end if;
  if p_item is distinct from current_row.fish then
   next_fish := p_item;
   next_fed := null;
   next_since := case when p_item is null then null else today end;
  end if;
 when 'feed','restock' then
  if current_row.fish is null then raise exception '請先放置魚缸'; end if;
  if p_operation='restock' then
   if coalesce(today-greatest(current_row.fed_on,current_row.fish_since),0)<2 then
    raise exception '魚仍可繼續照顧';
   end if;
   next_since := today;
   next_fed := null;
  else
   if today-greatest(current_row.fed_on,current_row.fish_since)>=2 then
    raise exception '魚已死亡，請重新養魚';
   end if;
   next_fed := today;
  end if;
 when 'placement' then
  if jsonb_typeof(p_positions) is distinct from 'object' or octet_length(p_positions::text)>1000 then
   raise exception '桌面位置格式錯誤';
  end if;
  for position_kind,point in select key,value from jsonb_each(p_positions) loop
   if position_kind not in ('toy','plant','fish','monitor','keyboard','mouse','phone','notes','files','mug','lamp','laptop') or jsonb_typeof(point) is distinct from 'object'
      or jsonb_typeof(point->'x') is distinct from 'number' or jsonb_typeof(point->'z') is distinct from 'number' then
    raise exception '桌面位置格式錯誤';
   end if;
   if point - array['x','z'] <> '{}'::jsonb
      or abs((point->>'x')::numeric)>(case when p_seat like 'E%' then 1.05 else .81 end)
      or abs((point->>'z')::numeric)>(case when p_seat like 'E%' then .55 else .45 end) then
    raise exception '擺設位置超出桌面';
   end if;
  end loop;
  next_positions := p_positions;
 else raise exception '未知的桌面操作';
 end case;
 if row(next_toy,next_plant,next_water,next_fish,next_fed,next_since,next_positions) is not distinct from row(current_row.toy,current_row.plant,current_row.watered_on,current_row.fish,current_row.fed_on,current_row.fish_since,coalesce(current_row.positions,'{}'::jsonb)) then
  return jsonb_build_object('owner_id',p_staff,'toy',next_toy,'plant',next_plant,'watered_on',next_water,'fish',next_fish,'fed_on',next_fed,'fish_since',next_since,'positions',next_positions,'revision',p_revision);
 end if;
 insert into public.office_desk_decorations(owner_id,toy,plant,watered_on,fish,fed_on,fish_since,positions,revision)
 values(p_staff,next_toy,next_plant,next_water,next_fish,next_fed,next_since,next_positions,p_revision+1)
 on conflict(owner_id) do update set toy=excluded.toy,plant=excluded.plant,watered_on=excluded.watered_on,fish=excluded.fish,fed_on=excluded.fed_on,fish_since=excluded.fish_since,positions=excluded.positions,revision=excluded.revision
 returning * into current_row;
 return to_jsonb(current_row);
end;
$$;

revoke all on function public.office_desk_decor_write_v2(text,text,integer,text,text,jsonb) from public,anon,authenticated;
grant execute on function public.office_desk_decor_write_v2(text,text,integer,text,text,jsonb) to service_role;
