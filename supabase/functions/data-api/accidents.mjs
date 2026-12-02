export const accidentActions=['accident_list','accident_detail','accident_directory','accident_write','accident_files','accident_upload_ticket','accident_upload'];
const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(x);
export function createAccidentHandler({db,adminCan,media}){return async(body,session)=>{
 const fail=(error,status=400)=>({body:{error},status});
 if(session.session_type!=='admin'||!await adminCan(session,'accidentManagement'))return fail('沒有事故管理權限',403);
 const staff=session.is_super_admin?'super-admin':session.admin_user_id;
 const rpc=async(name,args)=>{const r=await db.rpc(name,args);if(r.error)throw r.error;return r.data;};
 try{
  await rpc('accident_actor',{p_staff:staff});
  if(body.action==='accident_list'){
   if(!Number.isInteger(body.page??1)||(body.page??1)<1||(body.page??1)>10000||typeof(body.search??'')!=='string'||String(body.search||'').length>100||!['','reported','evidence','decision','claim','documents','assessment','negotiation','repair','settlement','closed','cancelled'].includes(body.status||'')||!['','undecided','insured','selfpay'].includes(body.mode||''))return fail('查詢格式錯誤');
   return {body:{data:await rpc('accident_read',{p_case:null,p_page:body.page??1,p_search:body.search||'',p_status:body.status||'',p_mode:body.mode||''})},status:200};
  }
  if(body.action==='accident_directory'){
   if(!['vehicles','drivers','insurance_company','repair_shop'].includes(body.kind)||typeof(body.search??'')!=='string'||String(body.search||'').length>100||body.vehicle_id&&!uuid(body.vehicle_id)||body.day&&!/^\d{4}-\d{2}-\d{2}$/.test(body.day))return fail('搜尋格式錯誤');
   return {body:{data:await rpc('accident_directory',{p_kind:body.kind,p_search:body.search||'',p_vehicle:body.vehicle_id||null,p_day:body.day||new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Taipei'}).format(new Date())})},status:200};
  }
  if(body.action==='accident_write'){
   if(!['create','save','advance','cancel','reset_plan','shipment'].includes(body.operation)||!uuid(body.request_id)||!body.data||Array.isArray(body.data)||typeof body.data!=='object'||JSON.stringify(body.data).length>30000)return fail('操作格式錯誤');
   if(body.operation==='create'&&!uuid(body.data.vehicle_id))return fail('請從搜尋結果選擇車牌');
   if(body.data.driver_id!=null&&body.data.driver_id!==''&&!uuid(body.data.driver_id))return fail('駕駛識別碼錯誤');
   if(body.data.driver_name!=null&&(typeof body.data.driver_name!=='string'||body.data.driver_name.length>100))return fail('駕駛姓名限100字');
   if(Object.hasOwn(body.data,'occurred_at')&&(typeof body.data.occurred_at!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(body.data.occurred_at)||!Number.isFinite(Date.parse(body.data.occurred_at))))return fail('事故時間格式錯誤');
   if(body.operation!=='create'&&(!uuid(body.id)||!Number.isInteger(body.revision)||body.revision<1))return fail('請重新開啟案件',409);
   if(['advance','cancel','reset_plan'].includes(body.operation)&&body.confirmed!==true)return fail('請確認本次操作');
   return {body:{data:await rpc('accident_write',{p_action:body.operation,p_case:body.operation==='create'?null:body.id,p_revision:body.revision||0,p_data:body.data,p_request:body.request_id,p_staff:staff})},status:200};
  }
  if(!uuid(body.id))return fail('案件編號錯誤');
  if(body.action==='accident_detail')return {body:{data:await rpc('accident_read',{p_case:body.id})},status:200};
  if(body.action==='accident_files'){
   const r=await db.from('accident_files').select('id,category,name,storage_path,mime,size,created_at').eq('case_id',body.id).order('created_at');if(r.error)throw r.error;
   if(!media)return fail('附件服務尚未啟用',503);const rows=r.data||[],signed=await media.bucket('accident-files').createSignedUrls(rows.map(f=>f.storage_path),600);if(signed.error)throw signed.error;
   return {body:{files:rows.map(({storage_path,...f},i)=>({...f,url:signed.data[i]?.signedUrl||''}))},status:200};
  }
  if(!['accident_upload_ticket','accident_upload'].includes(body.action))return fail('ACTION_NOT_ALLOWED',403);
  if(!media)return fail('附件直傳服務尚未啟用',503);
  if(!uuid(body.request_id)||!['evidence','documents'].includes(body.category)||typeof body.name!=='string'||!body.name.trim()||body.name.length>200||!['image/jpeg','image/png','application/pdf'].includes(body.mime)||body.category==='evidence'&&body.mime==='application/pdf')return fail('請選擇照片或 PDF，單檔限2 MB');
  const c=await db.from('accident_cases').select('id,status').eq('id',body.id).maybeSingle();if(c.error)throw c.error;if(!c.data)return fail('找不到事故案件',404);if(['closed','cancelled'].includes(c.data.status))return fail('案件已結束，不能上傳',409);
  const expected={bucket:'accident-files',staff_id:staff,reference_id:body.id,request_id:body.request_id,category:body.category,name:body.name.trim(),mime:body.mime},ext=body.mime==='application/pdf'?'.pdf':body.mime==='image/png'?'.png':'.jpg',path=body.id+'/'+body.request_id+ext;
  if(body.action==='accident_upload_ticket')return {body:await media.issue({...expected,path}),status:200};
  const receipt=await media.receipt(body.receipt,expected);if(receipt.path!==path)return fail('附件路徑錯誤',403);
  const data=await rpc('accident_file_record',{p_case:body.id,p_id:body.request_id,p_category:body.category,p_name:body.name.trim(),p_path:media.pathFor('accident-files',path),p_mime:receipt.mime,p_size:receipt.size,p_sha:receipt.sha,p_staff:staff});
  return {body:{data},status:200};
 }catch(e){return fail(e.message||'事故作業失敗',e.code==='42501'?403:e.code==='40001'||e.code==='23505'?409:400);}
};}
