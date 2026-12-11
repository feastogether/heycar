export const serviceManagementActions=['bom_quick_create','driver_cancel_maintenance','admin_complete_maintenance','service_today_pending','review_service_exception'];
const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(x);
export function createServiceManagementHandler({db,adminCan,driverCan=async()=>true}){return async(body,session)=>{
 const fail=(error,status=400)=>({body:{error},status}),admin=session.session_type==='admin',driver=session.session_type==='driver',staff=admin?(session.is_super_admin?'super-admin':session.admin_user_id):null;
 if(body.action==='driver_cancel_maintenance'){if(!driver||!await driverCan(session,'maintenance'))return fail('沒有取消保養通知權限',403);}else if(!admin)return fail('沒有管理權限',403);
 if(body.action==='review_service_exception'&&!await adminCan(session,'maintenanceExceptionReview'))return fail('沒有保養異況審核權限',403);
 if(body.action!=='service_today_pending'&&body.action!=='driver_cancel_maintenance'&&!await adminCan(session,body.action==='bom_quick_create'?'serviceRecords':'maintenanceNotifications'))return fail('沒有管理權限',403);
 try{
  if(body.action==='service_today_pending'){if(!Number.isInteger(body.page??1)||(body.page??1)<1||(body.page??1)>10000)return fail('頁碼錯誤');const manage=body.management===true&&await adminCan(session,'maintenanceNotifications');const r=await db.rpc('service_exception_page',{p_staff:staff,p_page:body.page??1,p_management:manage});if(r.error)throw r.error;return {body:r.data,status:200};}
  if(!uuid(body.request_id))return fail('操作識別碼錯誤');let kind,data;
  if(body.action==='bom_quick_create'){
   const p=body.record;if(!p||typeof p!=='object'||Array.isArray(p)||!['supplier','part_no','name'].every(k=>typeof p[k]==='string'&&p[k].trim())||!Number.isFinite(Number(p.unit_price))||Number(p.unit_price)<0)return fail('請填寫保養廠、料號、名稱及單價');kind='bom_quick';data={supplier:p.supplier.trim(),part_no:p.part_no.normalize('NFKC').trim(),name:p.name.trim(),unit_price:String(p.unit_price)};
  }else{
   if(!uuid(body.id)||!Object.hasOwn(body,'expected_updated_at')||body.expected_updated_at!==null&&!Number.isFinite(Date.parse(body.expected_updated_at)))return fail('請重新開啟通知',409);
   if(body.action==='driver_cancel_maintenance'){if(typeof body.reason!=='string'||!body.reason.trim()||body.reason.length>500)return fail('請填寫取消原因（500字以內）');kind='driver_cancel';data={reason:body.reason.trim()};}
   else if(body.action==='review_service_exception'){
    const reason=typeof body.reason==='string'?body.reason.trim():'';
    if(!['approve','reject','acknowledge'].includes(body.decision)||reason.length>500||body.decision!=='approve'&&!reason)return fail('請確認審核結果並填寫說明（500字以內）');
    if(body.decision==='acknowledge'){
     if(!['calendar','notice'].includes(body.source))return fail('查核來源錯誤');
     kind='acknowledge_unreported';data={source:body.source,reason};
    }else{kind='review_cancel';data={decision:body.decision,reason};}
   }
   else if(body.action==='admin_complete_maintenance'){if(body.confirmed!==true||!Number.isFinite(body.odometer)||body.odometer<0||body.odometer>10000000||!Array.isArray(body.photos)||body.photos.length>6||body.photos.some(x=>!uuid(x)))return fail('請確認完成里程與照片');kind='admin_complete';data={odometer:body.odometer,photos:body.photos,record:Object.fromEntries(['driver_id','vehicle_id','service_date','service_time','vendor','content'].filter(k=>Object.hasOwn(body.record||{},k)).map(k=>[k,body.record[k]]))};}else return fail('ACTION_NOT_ALLOWED',403);
  }
  const r=await db.rpc('service_management_action',{p_kind:kind,p_id:body.id||null,p_expected:body.expected_updated_at??null,p_data:data,p_request:body.request_id,p_staff:staff,p_driver:driver?session.driver_id:null});if(r.error)throw r.error;return {body:r.data,status:200};
 }catch(e){return fail(e.message||'保養作業失敗',e.code==='42501'?403:e.code==='40001'?409:400);}
};}
