-- Keep the existing layout and audit rows. The browser adds two empty reception seats to older layouts.
create or replace function public.office_space_save(p_staff text,p_layout jsonb,p_revision integer,p_request uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare actor jsonb:=public.service_management_actor(p_staff); r public.office_space_layout; oldop public.office_space_audit;
 layout_version text:=p_layout->>'version'; bounds numeric[]; s jsonb; ids text[]:='{}'; assigned text[]:='{}'; pid text; sid text; nx numeric; nz numeric; angle numeric;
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
 if jsonb_typeof(p_layout) is distinct from 'object' or coalesce(layout_version,'') not in ('4','5','6') or jsonb_typeof(p_layout->'seats') is distinct from 'array' then raise exception '座位表格式不正確';end if;
 if coalesce(r.layout->>'version','4')::integer>layout_version::integer then
  raise exception '座位表已有新版席位，請重新整理後再儲存' using errcode='40001';
 end if;
 if jsonb_array_length(p_layout->'seats')<>(case layout_version when '6' then 26 when '5' then 24 else 20 end) then raise exception '座位表席位不完整';end if;
 for s in select value from jsonb_array_elements(p_layout->'seats') loop
  sid:=s->>'id';pid:=coalesce(s->>'person_id','');
  if sid is null or sid=any(ids) or not (
   sid=any(array['A1','A2','A3','A4','A5','A6','B1','B2','B3','B4','C1','C2','C3','C4','C5','C6','D1','D2','E1','E2'])
   or (layout_version in ('5','6') and sid=any(array['F1','F2','F3','F4']))
   or (layout_version='6' and sid=any(array['G1','G2']))
  ) then raise exception '座位編號不完整或重複';end if;
  if jsonb_typeof(s->'x') is distinct from 'number' or jsonb_typeof(s->'z') is distinct from 'number' or jsonb_typeof(s->'angle') is distinct from 'number' then raise exception '座位位置格式不正確';end if;
  nx:=(s->>'x')::numeric;nz:=(s->>'z')::numeric;angle:=(s->>'angle')::numeric;
  bounds:=case sid
   when 'G1' then array[-2.8,-2.15,-2.55,-1.95]
   when 'G2' then array[-2.8,-2.15,-1.17,-.57]
   when 'F1' then array[8.95,9.55,-1.25,-.65]
   when 'F2' then array[8.95,9.55,.65,1.25]
   when 'F3' then array[12.3,13.0,-1.25,-.65]
   when 'F4' then array[12.3,13.0,.65,1.25]
   else (case when sid like 'E%' then array[4.2,4.9,-5.3,5.3] else array[-4.8,3,-5.3,5.3] end)
  end;
  if nx<bounds[1] or nx>bounds[2] or nz<bounds[3] or nz>bounds[4] or angle < -180 or angle>180 then raise exception '座位超出辦公區';end if;
  if pid<>'' then
   if pid=any(assigned) then raise exception '同一位員工不能占用兩個座位';end if;
   if pid<>'super-admin' and not exists(select 1 from public.admin_users u where u.id::text=pid and u.active) then raise exception '請重新指定已停用或不存在的員工';end if;
   assigned:=array_append(assigned,pid);
  end if;
  ids:=array_append(ids,sid);canonical:=canonical||jsonb_build_array(jsonb_build_object('id',sid,'x',nx,'z',nz,'angle',angle,'person_id',pid));
 end loop;
 canonical:=jsonb_build_object('version',layout_version::integer,'seats',canonical);
 update public.office_space_layout set layout=canonical,revision=r.revision+1,updated_at=clock_timestamp(),updated_by=actor where id;
 insert into public.office_space_audit(request_id,actor,fingerprint,before_layout,after_layout,revision)values(p_request,actor,fp,r.layout,canonical,r.revision+1);
 return jsonb_build_object('layout',canonical,'revision',r.revision+1);
end;$$;
notify pgrst,'reload schema';
