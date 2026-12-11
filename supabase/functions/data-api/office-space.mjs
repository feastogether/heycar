export const officeSpaceActions=['office_space_load','office_space_save','office_space_status'];
export function createOfficeSpaceHandler({db,adminCan}){return async(body,session)=>{
 const fail=(error,status=400)=>({status,body:{error}});
 if(session?.session_type!=='admin')return fail('僅內部員工可使用辦公室',403);
 const staff=session.is_super_admin?'super-admin':session.admin_user_id;
 if(!staff)return fail('員工身分無效',403);
 if(body.action==='office_space_status'){
  const value=body.availability??null;
  if(value!==null&&!['available','busy','away','clear'].includes(value))return fail('無效的聯絡狀態');
  const {data,error}=await db.rpc('office_space_status',{p_staff:staff,p_availability:value});
  if(error)return fail('聯絡狀態暫時無法更新',error.code==='42501'?403:503);
  return {status:200,body:data};
 }
 const canEdit=!!session.is_super_admin||await adminCan(session,'adminUsers');
 if(body.action==='office_space_save'&&!canEdit)return fail('沒有編輯座位的權限',403);
 let params={p_staff:staff},fn='office_space_read';
 if(body.action==='office_space_save'){
  if(!Number.isInteger(body.revision)||body.revision<0||typeof body.request_id!=='string'||!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(body.request_id)||!body.layout||JSON.stringify(body.layout).length>18000)return fail('座位表格式不正確');
  fn='office_space_save';params={...params,p_layout:body.layout,p_revision:body.revision,p_request:body.request_id};
 }else if(body.action!=='office_space_load')return fail('ACTION_NOT_ALLOWED',403);
 const {data,error}=await db.rpc(fn,params);
 if(error)return fail(error.code==='40001'?'座位表已被更新，請重新整理；您的草稿仍保留':error.code==='42501'?'沒有編輯座位的權限':error.message||'座位表儲存失敗',error.code==='40001'?409:error.code==='42501'?403:400);
 return {status:200,body:{...data,can_edit:canEdit}};
};}
