-- Company-wide office seating only. Never update employee, vehicle or business records.
create table public.office_space_layout (
 id boolean primary key default true check(id), revision integer not null default 0,
 layout jsonb, updated_at timestamptz not null default clock_timestamp(), updated_by jsonb
);
insert into public.office_space_layout(id) values(true);
create table public.office_space_audit (
 request_id uuid primary key, actor jsonb not null, fingerprint text not null,
 before_layout jsonb, after_layout jsonb not null, revision integer not null,
 created_at timestamptz not null default clock_timestamp()
);
alter table public.office_space_layout enable row level security;
alter table public.office_space_audit enable row level security;
revoke all on public.office_space_layout,public.office_space_audit from public,anon,authenticated,service_role;
create function public.office_space_read(p_staff text) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare r public.office_space_layout; people jsonb;
begin
 perform public.service_management_actor(p_staff);
 select * into strict r from public.office_space_layout where id;
 select coalesce(jsonb_agg(jsonb_build_object('id',u.id::text,'name',u.name,'active',u.active) order by u.name),'[]') into people
 from public.admin_users u where u.active or exists(select 1 from jsonb_array_elements(r.layout->'seats') s where s->>'person_id'=u.id::text);
 people:=people||jsonb_build_array(jsonb_build_object('id','super-admin','name','最高管理員','active',true));
 return jsonb_build_object('layout',r.layout,'revision',r.revision,'people',people,'updated_at',r.updated_at);
end;$$;
create function public.office_space_save(p_staff text,p_layout jsonb,p_revision integer,p_request uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare actor jsonb:=public.service_management_actor(p_staff); r public.office_space_layout; oldop public.office_space_audit;
 s jsonb; ids text[]:='{}'; assigned text[]:='{}'; pid text; sid text; nx numeric; nz numeric; angle numeric;
 canonical jsonb:='[]'; fp text:=md5(p_layout::text||':'||p_revision::text);
begin
 if p_request is null or p_revision is null or p_revision<0 then raise exception '缺少座位表版本或操作編號';end if;
 -- Defense in depth: employee management permission, including department inheritance.
 if p_staff<>'super-admin' and not exists(
  select 1 from public.admin_users u left join public.staff_departments d on d.id=u.department_id and d.deleted_at is null
  where u.id::text=p_staff and u.active and
  coalesce((case when u.permission_mode='department' then d.permissions else u.permissions end->>'adminUsers')::boolean,false)
 ) then raise exception using errcode='42501',message='只有最高管理員或員工管理授權人員可編輯座位';end if;
 select * into strict r from public.office_space_layout where id for update;
 select * into oldop from public.office_space_audit where request_id=p_request;
 if found then
  if oldop.actor->>'id'<>p_staff or oldop.fingerprint<>fp then raise exception '操作編號已用於不同配置';end if;
  return jsonb_build_object('layout',oldop.after_layout,'revision',oldop.revision);
 end if;
 if r.revision<>p_revision then raise exception using errcode='40001',message='座位表已被其他管理員更新，請先重新整理；您的草稿仍保留';end if;
 if jsonb_typeof(p_layout) is distinct from 'object' or p_layout->>'version' is distinct from '4' or jsonb_typeof(p_layout->'seats') is distinct from 'array' or jsonb_array_length(p_layout->'seats')<>20 then raise exception '需要完整20席座位表';end if;
 for s in select value from jsonb_array_elements(p_layout->'seats') loop
  sid:=s->>'id';pid:=coalesce(s->>'person_id','');
  if sid is null or sid<>all(array['A1','A2','A3','A4','A5','A6','B1','B2','B3','B4','C1','C2','C3','C4','C5','C6','D1','D2','E1','E2']) or sid=any(ids) then raise exception '座位編號不完整或重複';end if;
  if jsonb_typeof(s->'x') is distinct from 'number' or jsonb_typeof(s->'z') is distinct from 'number' or jsonb_typeof(s->'angle') is distinct from 'number' then raise exception '座位位置格式不正確';end if;
  nx:=(s->>'x')::numeric;nz:=(s->>'z')::numeric;angle:=(s->>'angle')::numeric;
  if nx<(case when sid like 'E%' then 4.2 else -4.8 end) or nx>(case when sid like 'E%' then 4.9 else 3 end) or nz < -5.3 or nz>5.3 or angle < -180 or angle>180 then raise exception '座位超出辦公區';end if;
  if pid<>'' then
   if pid=any(assigned) then raise exception '同一位員工不能占用兩個座位';end if;
   if pid<>'super-admin' and not exists(select 1 from public.admin_users u where u.id::text=pid and u.active) then raise exception '請重新指定已停用或不存在的員工';end if;
   assigned:=array_append(assigned,pid);
  end if;
  ids:=array_append(ids,sid);canonical:=canonical||jsonb_build_array(jsonb_build_object('id',sid,'x',nx,'z',nz,'angle',angle,'person_id',pid));
 end loop;
 canonical:=jsonb_build_object('version',4,'seats',canonical);
 update public.office_space_layout set layout=canonical,revision=r.revision+1,updated_at=clock_timestamp(),updated_by=actor where id;
 insert into public.office_space_audit(request_id,actor,fingerprint,before_layout,after_layout,revision)values(p_request,actor,fp,r.layout,canonical,r.revision+1);
 return jsonb_build_object('layout',canonical,'revision',r.revision+1);
end;$$;
revoke all on function public.office_space_read(text),public.office_space_save(text,jsonb,integer,uuid) from public,anon,authenticated;
grant execute on function public.office_space_read(text),public.office_space_save(text,jsonb,integer,uuid) to service_role;
