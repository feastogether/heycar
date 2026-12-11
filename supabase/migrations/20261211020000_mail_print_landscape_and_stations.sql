alter table public.mail_print_stations
  add column original_sticker boolean not null default false,
  add column archived_at timestamptz;

alter function public.mail_print_command(text,text,uuid,text,uuid,jsonb)
  rename to mail_print_command_internal;
revoke all on function public.mail_print_command_internal(text,text,uuid,text,uuid,jsonb)
  from public,anon,authenticated,service_role;

create function public.mail_print_command(p_op text,p_staff text,p_station uuid,p_secret text,p_request uuid,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' set jit='off' as $$
declare
  station public.mail_print_stations;
  response jsonb;
  actor jsonb;
  supports_sticker boolean := coalesce(p_data->>'label_format'='heycar-original-landscape',false);
  has_jobs boolean;
begin
  if p_op in ('rename','remove') then
    actor:=public.service_management_actor(p_staff);
    if p_staff<>'super-admin' then raise exception using errcode='42501',message='僅最高管理員可管理列印站'; end if;
    select * into station from public.mail_print_stations where id=p_station and archived_at is null for update;
    if not found then raise exception '找不到列印站'; end if;
    if p_op='rename' then
      if length(btrim(coalesce(p_data->>'name',''))) not between 1 and 80 then raise exception '請輸入 1 至 80 字的列印站名稱'; end if;
      update public.mail_print_stations set name=btrim(p_data->>'name') where id=p_station;
    else
      select exists(select 1 from public.mail_print_jobs where station_id=p_station) into has_jobs;
      if has_jobs then
        perform public.mail_print_command_internal('revoke',p_staff,p_station,null,null,'{}');
        update public.mail_print_stations set archived_at=now() where id=p_station;
      else
        delete from public.mail_print_stations where id=p_station;
      end if;
    end if;
    insert into public.mail_print_audit(station_id,action,actor) values(p_station,p_op,actor);
    return jsonb_build_object('ok',true);
  end if;

  if p_op='enqueue' and p_data->>'paper'='150x100' and p_request is not null then
    perform pg_advisory_xact_lock(hashtextextended(p_request::text,0));
  end if;
  if p_op='enqueue' and p_data->>'paper'='150x100'
    and not exists(select 1 from public.mail_print_jobs where request_id=p_request) then
    perform public.service_management_actor(p_staff);
    select * into station from public.mail_print_stations where id=p_station and active and archived_at is null for update;
    if not found then raise exception '此列印站已停用或移除'; end if;
    if station.last_seen_at is null or station.last_seen_at<now()-interval '90 seconds' then
      raise exception '列印站未連線，請在 Go 1 開啟程式並按開始接單';
    end if;
    if not station.original_sticker then raise exception '請先更新 Go 1 列印站至支援原版橫式貼紙的版本'; end if;
  end if;

  response:=public.mail_print_command_internal(p_op,p_staff,p_station,p_secret,p_request,p_data);
  if p_op='pull' then
    if not supports_sticker and response#>>'{job,paper}'='150x100' then
      raise exception '此工作使用原版橫式貼紙，請先更新列印站';
    end if;
    update public.mail_print_stations set original_sticker=supports_sticker
    where id=p_station and original_sticker is distinct from supports_sticker;
  elsif p_op='list' then
    response:=jsonb_set(response,'{stations}',(
      select coalesce(jsonb_agg(j.value||jsonb_build_object('original_sticker',s.original_sticker) order by j.ord),'[]')
      from jsonb_array_elements(response->'stations') with ordinality as j(value,ord)
      join public.mail_print_stations s on s.id=(j.value->>'id')::uuid
      where s.archived_at is null
    ));
  end if;
  return response;
end;
$$;
revoke all on function public.mail_print_command(text,text,uuid,text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.mail_print_command(text,text,uuid,text,uuid,jsonb) to service_role;
notify pgrst,'reload schema';
