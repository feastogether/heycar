export const mailPrintStaffActions=['mail_print_list','mail_print_create','mail_print_rename','mail_print_remove','mail_print_revoke','mail_print_enqueue','mail_print_cancel','mail_print_resolve'];
export const mailPrintDeviceActions=['mail_print_pull','mail_print_ack'];
export const mailPrintActions=[...mailPrintStaffActions,...mailPrintDeviceActions];
const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(x);
export function createMailPrintHandler({db,adminCan}){return async(body,session)=>{
 const fail=(error,status=400)=>({status,body:{error}}),device=mailPrintDeviceActions.includes(body.action);
 if(!mailPrintActions.includes(body.action))return fail('ACTION_NOT_ALLOWED',403);
 if(device){if(!uuid(body.station_id)||!/^[a-f0-9]{64}$/.test(body.station_secret||'')||!uuid(body.agent_id))return fail('列印站驗證失敗',403);}
 else if(session?.session_type!=='admin'||!await adminCan(session,'mailManagement'))return fail('沒有寄信管理權限',403);
 const op=body.action.slice('mail_print_'.length),staff=device?null:session.is_super_admin?'super-admin':session.admin_user_id;
 if(['create','rename','remove','revoke','resolve'].includes(op)&&!session?.is_super_admin)return fail('僅最高管理員可管理列印站',403);
 if(['create','enqueue'].includes(op)&&!uuid(body.request_id)||['rename','remove','revoke','enqueue'].includes(op)&&!uuid(body.station_id))return fail('列印識別碼錯誤');
 if(op==='create'&&(!/^[a-f0-9]{64}$/.test(body.station_secret||'')||typeof body.name!=='string'||!body.name.trim()||body.name.length>80))return fail('請填列印站名稱與配對資料');
 if(op==='rename'&&(typeof body.name!=='string'||!body.name.trim()||body.name.trim().length>80))return fail('請輸入 1 至 80 字的列印站名稱');
 if(op==='enqueue'&&(!uuid(body.shipment_id)||!['100x150','150x100'].includes(body.paper)))return fail('請選寄件資料與紙張尺寸');
 if(['ack','cancel','resolve'].includes(op)&&!uuid(body.job_id)||op==='ack'&&!uuid(body.claim_token))return fail('列印工作格式錯誤');
 if(op==='pull'&&(typeof body.printer_name!=='string'||!body.printer_name.trim()||body.printer_name.length>200))return fail('請選擇印表機');
 if(typeof(body.reason??'')!=='string'||(body.reason||'').length>500||typeof(body.error??'')!=='string'||(body.error||'').length>500)return fail('說明過長');
 const data={};for(const key of ['name','agent_id','printer_name','label_format','shipment_id','paper','reason','job_id','claim_token','outcome','error'])if(Object.hasOwn(body,key))data[key]=body[key];
 try{const r=await db.rpc('mail_print_command',{p_op:op,p_staff:staff,p_station:body.station_id||null,p_secret:device||op==='create'?body.station_secret:null,p_request:body.request_id||null,p_data:data});if(r.error)throw r.error;return {status:200,body:r.data};}
 catch(e){if(e.code==='P0002'&&op==='ack')return {status:409,body:{error:'列印工作已由管理員核對',code:'PRINT_JOB_SETTLED'}};return fail(e.code==='42P01'||e.code==='42883'||e.code==='PGRST202'?'遠端列印尚未啟用，請先完成部署設定':e.message||'列印服務暫時無法使用',e.code==='42501'?403:400);}
};}
