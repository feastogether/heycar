const uuid=value=>typeof value==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
export const benefitActions=['points_load','points_award','reward_save','points_redeem','redemption_process','equipment_load','equipment_item_history','equipment_qr_info','equipment_qr_action','equipment_borrower_info','equipment_borrower_change','equipment_borrower_assign','equipment_save','equipment_remove','equipment_borrow','equipment_return','operation_photo','operation_photo_ticket','operation_photos','operation_storage'];
export function createBenefitsHandler({db,adminCan,cryptoApi=globalThis.crypto,media=null,driverCan=async()=>true}){
 return async(body,session)=>{
  const fail=(error,status=400)=>({body:{error},status}),isAdmin=session.session_type==='admin';let driver=session.session_type==='driver'?session.driver_id:null;
  if(!benefitActions.includes(body.action)||!isAdmin&&!uuid(driver))return fail('沒有功能權限',403);
  const points=/^(points_|reward_|redemption_)/.test(body.action),permission=points?'heyPoints':body.action==='operation_storage'?'storage':body.action==='operation_photos'||['operation_photo','operation_photo_ticket'].includes(body.action)&&body.purpose==='service'?'maintenanceNotifications':'equipmentManagement';
  if(isAdmin&&body.action!=='operation_photos'&&!await adminCan(session,permission))return fail('沒有管理權限',403);
  if(driver&&body.action!=='operation_photos'&&!await driverCan(session,points?'heyPoints':body.purpose==='service'?'maintenance':'equipmentLoans'))return fail('所屬車商未開放此功能',403);
  const actor={role:session.session_type,id:driver||(session.is_super_admin?'super-admin':session.admin_user_id),name:session.admin_name||'司機'};
  const rpc=async(name,args)=>{const result=await db.rpc(name,args);if(result.error)throw result.error;return result.data;};
  const sign=async rows=>{for(const bucketName of new Set(rows.map(row=>row.bucket||'driver-operations'))){const group=rows.filter(row=>(row.bucket||'driver-operations')===bucketName);for(let i=0;i<group.length;i+=100){const chunk=group.slice(i,i+100),result=await (media?.bucket(bucketName)||db.storage.from(bucketName)).createSignedUrls(chunk.map(row=>row.storage_path||row.path),600);if(result.error)throw result.error;chunk.forEach((row,j)=>row.url=result.data[j]?.signedUrl||'');}}return rows;};
  try{
   if(body.action==='equipment_item_history'){
    if(!isAdmin)return fail('僅授權後台可查看完整用品歷史',403);
    if(!uuid(body.item_id)||!Number.isSafeInteger(body.page??1)||(body.page??1)<1||(body.page??1)>10000)return fail('用品編號或頁碼錯誤');
    return {body:{data:await rpc('equipment_item_history',{p_item:body.item_id,p_page:body.page??1})},status:200};
   }
   if(['equipment_qr_info','equipment_qr_action'].includes(body.action)){
    if(isAdmin||!driver)return fail('請使用司機帳號掃碼借還',403);
    if(!uuid(body.item_id))return fail('用品QR Code格式錯誤');
    if(body.action==='equipment_qr_info')return {body:{data:await rpc('equipment_qr_info',{p_item:body.item_id,p_driver:driver})},status:200};
    if(body.confirmed!==true||!['borrow','return'].includes(body.operation)||!uuid(body.request_id)||!Number.isSafeInteger(body.revision)||body.revision<1||(body.operation==='return'&&!uuid(body.loan_id))||(body.operation==='borrow'&&body.loan_id!=null))return fail('請確認用品狀態後再借還');
    return {body:{data:await rpc('equipment_qr_action',{p_driver:driver,p_item:body.item_id,p_operation:body.operation,p_loan:body.loan_id??null,p_revision:body.revision,p_request:body.request_id})},status:200};
   }
   if(['equipment_borrower_info','equipment_borrower_change','equipment_borrower_assign'].includes(body.action)){
    if(!isAdmin)return fail('僅授權後台可更正借用人',403);
    if(!uuid(body.item_id))return fail('用品編號錯誤');
    if(body.action==='equipment_borrower_info'){
     const data=await rpc('equipment_borrower_info',{p_item:body.item_id}),drivers=await rpc('selectable_driver_directory',{});
     return {body:{data:{...data,drivers:drivers.map(d=>({id:d.id,name:d.name}))}},status:200};
    }
    if(body.confirmed!==true||(body.action==='equipment_borrower_change'&&!uuid(body.loan_id))||!uuid(body.driver_id)||!uuid(body.request_id)||!Number.isSafeInteger(body.revision)||body.revision<1||typeof body.reason!=='string'||!body.reason.trim()||body.reason.length>500)return fail('請確認借用人與更正原因');
    if(body.action==='equipment_borrower_assign')return {body:{data:await rpc('equipment_borrower_assign',{p_staff:session.is_super_admin?'super-admin':session.admin_user_id,p_item:body.item_id,p_driver:body.driver_id,p_revision:body.revision,p_request:body.request_id,p_reason:body.reason})},status:200};
    return {body:{data:await rpc('equipment_borrower_change',{p_staff:session.is_super_admin?'super-admin':session.admin_user_id,p_item:body.item_id,p_loan:body.loan_id,p_driver:body.driver_id,p_revision:body.revision,p_request:body.request_id,p_reason:body.reason})},status:200};
   }
   if(body.action==='operation_storage'){
    if(!isAdmin)return fail('沒有儲存空間權限',403);
    return {body:{files:await sign(await rpc('hey_storage_photos',{}))},status:200};
   }
   if(body.action==='operation_photos'){
    if(!uuid(body.reference_id))return fail('照片關聯編號錯誤');
    if(isAdmin&&!await adminCan(session,'maintenanceNotifications')&&!await adminCan(session,'equipmentManagement'))return fail('沒有查看照片權限',403);
    const rows=await rpc('hey_photo_list',{p_reference:body.reference_id,p_driver:driver,p_admin:isAdmin});
    for(const row of rows)if(driver&&!await driverCan(session,row.purpose==='service'?'maintenance':'equipmentLoans'))return fail('所屬車商未開放此功能',403);
    for(const row of rows)if(isAdmin&&!await adminCan(session,row.purpose==='service'?'maintenanceNotifications':'equipmentManagement'))return fail('沒有查看此類照片權限',403);
    const pending=rows.some(row=>row.purpose==='service')?await rpc('service_work_order_status',{p_reference:body.reference_id,p_driver:driver,p_admin:isAdmin}):false;return {body:{photos:await sign(rows),work_order_pending:pending},status:200};
   }
   if(body.action==='operation_photo'||body.action==='operation_photo_ticket'){
    const staff=isAdmin?(session.is_super_admin?'super-admin':session.admin_user_id):null;
    if(isAdmin&&body.purpose==='service'){const target=await rpc('service_admin_photo_target',{p_id:body.reference_id,p_staff:staff});driver=target.driver_id;}
    if(!driver)return fail('僅司機可上傳作業照片',403);
    if(!uuid(body.request_id)||!uuid(body.reference_id)||!['service','equipment_borrow','equipment_return'].includes(body.purpose)||typeof body.slot!=='string'||(!body.receipt&&body.action!=='operation_photo_ticket'&&(typeof body.base64!=='string'||body.base64.length>2796204)))return fail('照片用途或內容錯誤');
    const expected={bucket:'driver-operations',driver_id:driver,request_id:body.request_id,reference_id:body.reference_id,purpose:body.purpose,slot:body.slot,...(isAdmin?{staff_id:staff}:{})};
    if(body.action==='operation_photo_ticket'){
     if(!media)return fail('照片直傳服務尚未啟用',503);
     await rpc('hey_photo_preflight',{p_driver:driver,p_purpose:body.purpose,p_reference:body.reference_id,p_slot:body.slot});
     return {body:await media.issue({...expected,path:driver+'/'+body.request_id+'.jpg'}),status:200};
    }
    const receipt=body.receipt?await media?.receipt(body.receipt,expected):null;if(body.receipt&&!receipt)return fail('照片直傳憑證無效',403);
    let bytes;try{bytes=receipt?new Uint8Array():Uint8Array.from(atob(body.base64),c=>c.charCodeAt(0));}catch{return fail('照片編碼錯誤');}
    const jpeg=receipt?receipt.mime==='image/jpeg':bytes[0]===255&&bytes[1]===216&&bytes[2]===255,png=[137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v);
    if(!receipt&&(!bytes.length||bytes.length>2097152||!jpeg&&!png))return fail('請上傳壓縮後2 MB以內的有效照片');
    const sha=receipt?.sha||Array.from(new Uint8Array(await cryptoApi.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join(''),logicalPath=driver+'/'+body.request_id+(jpeg?'.jpg':'.png'),path=media?media.pathFor('driver-operations',logicalPath):logicalPath,bucket=media?.bucket('driver-operations')||db.storage.from('driver-operations');
    if(receipt&&receipt.path!==logicalPath)return fail('照片路徑錯誤',403);
    // Ownership is checked by SQL. A failed attempt only removes its own uncommitted object.
    const existing=await db.from('hey_operation_photos').select('*').eq('id',body.request_id).maybeSingle();if(existing.error)throw existing.error;
    if(existing.data){if(isAdmin&&existing.data.uploaded_by?.id!==staff)return fail('照片已由其他人建立',409);if(existing.data.driver_id!==driver||existing.data.sha256!==sha||existing.data.reference_id!==body.reference_id||existing.data.purpose!==body.purpose||existing.data.slot!==body.slot)return fail('照片識別碼已使用',409);return {body:{photo:(await sign([existing.data]))[0]},status:200};}
    if(!receipt){const uploaded=await bucket.upload(logicalPath,bytes,{contentType:jpeg?'image/jpeg':'image/png',upsert:false});if(uploaded.error)throw uploaded.error;}
    let photo;
    try{photo=await rpc(isAdmin?'service_admin_record_photo':'hey_record_photo',{p_id:body.request_id,p_driver:driver,p_purpose:body.purpose,p_reference:body.reference_id,p_slot:body.slot,p_path:path,p_mime:jpeg?'image/jpeg':'image/png',p_size:receipt?.size||bytes.length,p_sha:sha,...(isAdmin?{p_staff:staff}:{})});}
    catch(error){const check=await db.from('hey_operation_photos').select('storage_path').eq('id',body.request_id).maybeSingle();if(!check.error&&!check.data)await bucket.remove([path]);throw error;}
    return {body:{photo:(await sign([photo]))[0]},status:200};
   }
   const data=body.record||{};
   if(typeof data!=='object'||Array.isArray(data)||JSON.stringify(data).length>6000)return fail('操作資料錯誤');
   if(!['points_load','equipment_load'].includes(body.action)&&body.confirmed!==true)return fail('請先確認操作');
   if(body.action==='points_award')await rpc('driver_selection_check',{p_ids:[data.driver_id]});const result=await rpc('hey_operations',{p_action:body.action,p_data:data,p_driver:driver,p_actor:actor,p_admin:isAdmin});
   if(body.action==='points_load'&&isAdmin){const directory=await rpc('selectable_driver_directory',{}),ids=new Set(directory.map(d=>d.id));result.accounts=(result.accounts||[]).map(row=>({...row,selectable:ids.has(row.driver_id)}));}return {body:{data:result},status:200};
  }catch(error){return fail(error.message||'作業處理失敗',/權限|本人|僅司機/.test(error.message||'')?403:/42P01|42883|PGRST202/.test(error.code||'')?503:409);}
 };
}
