import {officeSpaceActions,createOfficeSpaceHandler}from './office-space.mjs';
import {navigationKeys}from './office-operations.mjs';
export const officeFeatureActions=[...officeSpaceActions,'favorites_load','favorites_save','quick_loan_directory','quick_loan_parking','quick_loan_write','payment_notice_save','payment_workflow','payment_receipt_ticket','payment_receipt','payment_receipts'];
const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(x);
export function createOfficeFeatureHandler({db,adminCan,driverCan=async()=>true,media=null}){return async(body,session)=>{
 if(officeSpaceActions.includes(body.action))return createOfficeSpaceHandler({db,adminCan})(body,session);
 const fail=(error,status=400)=>({status,body:{error}}),admin=session.session_type==='admin',driver=session.session_type==='driver',staff=admin?(session.is_super_admin?'super-admin':session.admin_user_id):null,driverId=driver?session.driver_id:null;
 if(!officeFeatureActions.includes(body.action))return fail('ACTION_NOT_ALLOWED',403);
 if(body.action.startsWith('favorites')||body.action.startsWith('quick_loan')){if(!admin)return fail('僅內部員工可使用',403);}else if(admin){if(!await adminCan(session,'payments'))return fail('沒有費用管理權限',403);}else if(!driver||!await driverCan(session,'payments'))return fail('沒有費用功能權限',403);
 const rpc=async(name,args)=>{const r=await db.rpc(name,args);if(r.error)throw r.error;return r.data;};
 try{
  if(body.action==='favorites_load')return {status:200,body:await rpc('office_favorites_read',{p_staff:staff})};
  if(body.action==='favorites_save'){
   if(!uuid(body.request_id)||!Number.isInteger(body.revision)||!Array.isArray(body.items)||body.items.length>3||new Set(body.items).size!==body.items.length)return fail('最多三個不同的我的最愛');
   for(const k of body.items)if(!navigationKeys.includes(k)||!['home','vehicleLoans'].includes(k)&&!await adminCan(session,k))return fail('只能加入有權限的系統功能',403);
   return {status:200,body:await rpc('office_favorites_save',{p_staff:staff,p_items:body.items,p_revision:body.revision,p_request:body.request_id})};
  }
  if(body.action==='quick_loan_parking'){
   // Validate the active employee with the same authoritative actor as quick borrowing.
   const directory=await rpc('office_quick_directory',{p_staff:staff,p_digits:'',p_people:null,p_page:1});
   const result=await db.from('vehicles')
    .select('id,plate_no,brand,model,status,lease_status,assigned_driver_names')
    .or('status.eq.公務車,assigned_driver_names.ilike.%公務車%').order('plate_no').order('id');
   if(result.error)throw result.error;
   const vehicles=(result.data||[]).filter(vehicle=>{
    if(vehicle.lease_status==='出售'||['出售','報廢'].includes(vehicle.status))return false;
    const names=String(vehicle.assigned_driver_names||'').split(/[\s、,，/／;；]+/);
    return vehicle.status==='公務車'||names.includes('公務車');
   }).map(({assigned_driver_names,...vehicle})=>vehicle);
   const loans=vehicles.length?await db.from('vehicle_loans').select('id,vehicle_id,requested_by_name,requested_by_admin_id,borrow_at,status,actual_return_at,updated_at,is_quick').in('vehicle_id',vehicles.map(v=>v.id)).neq('status','completed'):{data:[]};if(loans.error)throw loans.error;
   return {status:200,body:{actor:directory.actor,vehicles:vehicles.map(v=>({...v,loans:(loans.data||[]).filter(l=>l.vehicle_id===v.id).map(l=>({id:l.id,name:l.requested_by_name,borrower:l.requested_by_admin_id||'super-admin',borrow_at:l.borrow_at,status:l.status,actual_return_at:l.actual_return_at,updated_at:l.updated_at,is_quick:l.is_quick}))}))}};
  }
  if(body.action==='quick_loan_directory'){if(!/^[0-9]{0,4}$/.test(body.digits??'')||!Number.isInteger(body.page??1)||(body.page??1)<1||typeof(body.search??'')!=='string'||(body.search||'').length>80)return fail('搜尋格式錯誤');return {status:200,body:await rpc('office_quick_directory',{p_staff:staff,p_digits:body.digits||'',p_people:body.people===false?null:body.search||'',p_page:body.page||1})};}
  if(!uuid(body.request_id)&&!['payment_receipts','payment_receipt_ticket'].includes(body.action))return fail('操作識別碼錯誤');
  if(body.action==='quick_loan_write'){
   if(!['borrow','return'].includes(body.operation)||body.operation==='borrow'&&!uuid(body.vehicle_id)||body.operation==='return'&&(!uuid(body.loan_id)||!Object.hasOwn(body,'expected_updated_at')))return fail('請重新選擇借還車輛');
   return {status:200,body:await rpc('office_quick_loan',{p_staff:staff,p_action:body.operation,p_vehicle:body.vehicle_id||null,p_loan:body.loan_id||null,p_employee:body.employee_id||staff,p_expected:body.expected_updated_at??null,p_request:body.request_id})};
  }
  if(body.action==='payment_notice_save'){
   if(!admin)return fail('僅後台可發起費用',403);const p=body.record||{},record={};for(const k of ['driver_id','fee_type','amount','due_date','content','attachment_url','attachment_name','status','report_required','settlement_mode'])if(Object.hasOwn(p,k))record[k]=p[k];
   if(!uuid(p.driver_id)||typeof p.fee_type!=='string'||!p.fee_type.trim()||p.fee_type.length>80||!Number.isFinite(Number(p.amount))||Number(p.amount)<0||String(p.content||'').length>5000||p.report_required!==undefined&&typeof p.report_required!=='boolean'||p.attachment_url&&!/^https:\/\/[^\s]+$/.test(p.attachment_url)||body.id&&!uuid(body.id)||body.id&&!Object.hasOwn(body,'expected_updated_at'))return fail('請核對司機與費用欄位');record.amount=String(p.amount);if(body.id){const old=await db.from('payment_notices').select('driver_id,driver_reported_at,receipt_id').eq('id',body.id).maybeSingle();if(old.error)throw old.error;if(old.data&&(old.data.driver_reported_at||old.data.receipt_id)&&old.data.driver_id!==p.driver_id)return fail('已有繳費回報的費用不能改派，請另建費用通知',403);}
   return {status:200,body:await rpc('office_payment_save',{p_staff:staff,p_id:body.id||null,p_expected:body.expected_updated_at??null,p_data:record,p_request:body.request_id})};
  }
  if(!uuid(body.id))return fail('費用編號錯誤');
  if(body.action==='payment_workflow'){
   if(!Object.hasOwn(body,'expected_updated_at')||body.confirmed!==true||typeof(body.reason??'')!=='string'||(body.reason||'').length>500)return fail('請確認費用操作與版本');
   if(admin&&!['approve_report','reject_report','request_deduction','deduct_complete','confirm_notice'].includes(body.operation)||driver&&!['report','agree_deduction'].includes(body.operation))return fail('沒有此費用操作權限',403);
   if(body.operation==='report'&&!uuid(body.photo_id))return fail('請先拍攝收據');return {status:200,body:await rpc('office_payment_action',{p_staff:staff,p_driver:driverId,p_id:body.id,p_action:body.operation,p_expected:body.expected_updated_at??null,p_photo:body.photo_id||null,p_reason:body.reason||null,p_request:body.request_id})};
  }
  if(body.action==='payment_receipts'){
   const rows=(await rpc('office_receipts_read',{p_payment:body.id,p_staff:staff,p_driver:driverId})).filter(r=>admin||r.driver_id===driverId);const signed=await media.bucket('driver-operations').createSignedUrls(rows.map(r=>r.storage_path),600);if(signed.error)throw signed.error;return {status:200,body:{photos:rows.map((r,i)=>({id:r.id,created_at:r.created_at,url:signed.data[i]?.signedUrl||''}))}};
  }
  if(!driver)return fail('僅本人可上傳繳費收據',403);if(!uuid(body.request_id))return fail('照片編號錯誤');if(!media)return fail('照片服務尚未啟用',503);
  const n=await db.from('payment_notices').select('id,driver_id,payment_state,fee_type').eq('id',body.id).maybeSingle();if(n.error)throw n.error;if(n.data?.driver_id!==driverId||n.data?.payment_state!=='awaiting_payment'||n.data?.fee_type==='薪資')return fail('此費用不接受本人收據上傳',403);
  const claims={bucket:'driver-operations',driver_id:driverId,reference_id:body.id,request_id:body.request_id,purpose:'payment_receipt',slot:'receipt'},path=driverId+'/'+body.request_id+'.jpg';
  if(body.action==='payment_receipt_ticket')return {status:200,body:await media.issue({...claims,path})};
  let proof=body.receipt?await media.receipt(body.receipt,claims):null;
  if(!proof){if(typeof body.base64!=='string'||body.base64.length>2796204)return fail('請選擇2MB以內的照片');const bytes=Uint8Array.from(atob(body.base64),c=>c.charCodeAt(0));if(bytes[0]!==255||bytes[1]!==216||bytes.length>2097152)return fail('請上傳壓縮後JPEG照片');const uploaded=await media.bucket('driver-operations').upload(path,bytes,{contentType:'image/jpeg',upsert:false});if(uploaded.error)throw uploaded.error;proof={size:bytes.length,sha:Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join(''),path};}
  if(proof.path!==path||proof.mime&&proof.mime!=='image/jpeg')return fail('收據憑證不符',403);
  const photo=await rpc('office_receipt_record',{p_id:body.request_id,p_payment:body.id,p_driver:driverId,p_path:media.pathFor('driver-operations',path),p_size:proof.size,p_sha:proof.sha});return {status:200,body:{photo:{id:photo.id}}};
 }catch(e){return fail(e.message||'操作失敗',e.code==='42501'?403:e.code==='40001'?409:400);}
};}
