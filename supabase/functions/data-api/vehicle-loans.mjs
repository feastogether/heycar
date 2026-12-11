export const vehicleLoanHistoryPermission = 'vehicleLoanHistoryAll';
export function withVehicleLoanHistoryPermission(permissions, departmentName) {
 if(Object.hasOwn(permissions,vehicleLoanHistoryPermission))return permissions;
 return {...permissions,[vehicleLoanHistoryPermission]:departmentName === '車輛事業部'};
}

export async function loadVehicleLoans(db,session,adminCan) {
 const canReadAll = await adminCan(session,vehicleLoanHistoryPermission);
 const occupancyColumns = 'id,vehicle_id,plate_no,requested_by_name,borrow_at,return_at,actual_return_at,status,is_quick';
 const rows = async (configure, columns) => {
  const pageSize = 500;
  const result = [];
  for (let offset = 0; ; offset += pageSize) {
   const query = configure(db.from('vehicle_loans').select(columns));
   const {data,error} = await query.order('borrow_at',{ascending:false}).order('id').range(offset,offset+pageSize-1);
   if(error)throw error;
   result.push(...data);
   if(data.length < pageSize)return result;
  }
 };
 const [history,occupancy] = await Promise.all([
  rows(query => canReadAll ? query : query.eq('requested_by_admin_id',session.admin_user_id),'*'),
  canReadAll ? [] : rows(query => query.neq('status','completed'),occupancyColumns)
 ]);
 return {history,occupancy};
}

export async function vehicleLoanPendingCount(db,session,adminCan){
 if(session.session_type!=='admin'||!await adminCan(session,'vehicleLoans'))return 0;
 const result=await db.from('vehicle_loans').select('id',{count:'exact',head:true}).in('status',['pending_approval','return_pending']);
 if(result.error)throw result.error;
 return result.count||0;
}
export function createLoanActionHandler({db}) {
 return async (body,session)=>{
  const fail=(error,status=400)=>({body:{error},status});
  if(session.session_type!=='admin')return fail('沒有車輛租借操作權限',403);
  if(!['approve','return','close'].includes(body.operation))return fail('不支援的租借操作');
  if(!session.is_super_admin&&body.operation!=='return')return fail('僅最高管理員可核准或結案',403);
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(body.id||''))return fail('租借編號錯誤');
  if(body.expected_updated_at!==null&&!Number.isFinite(Date.parse(body.expected_updated_at)))return fail('請重新整理租借紀錄',409);
  if(body.operation==='return'&&!Number.isFinite(Date.parse(body.actual_return_at)))return fail('請填寫實際還車時間');
  const result=await db.rpc('apply_vehicle_loan_action',{
   p_id:body.id,p_action:body.operation,p_expected:body.expected_updated_at,
   p_returned:body.operation==='return'?body.actual_return_at:null,
   p_actor:{id:session.admin_user_id||'super-admin',name:session.admin_name||'最高管理員'},p_super:session.is_super_admin===true
  });
  if(result.error){const message=result.error.message||'租借更新失敗';return fail(/PGRST202|42883|42P01/.test(result.error.code||'')?'本機尚未完成租借流程更新':message,/權限/.test(message)?403:/更新|狀態/.test(message)?409:400);}
  return {status:200,body:{data:result.data}};
 };
}
