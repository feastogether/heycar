const fs=require('fs'),path=require('path');
const {PGlite}=require('../.fleet-preview/node_modules/@electric-sql/pglite');
module.exports=function createOffice(fixture){
 const db=new PGlite(),ready=(async()=>{
 await db.exec(`create role anon;create role authenticated;create role service_role;
 create table vehicles(id uuid primary key,plate_no text,driver_history jsonb,current_driver_id uuid,assigned_driver_names text);
 create table drivers(id uuid primary key,name text,phone text,dealer_partner_id uuid,driver_status text);
 create table insurance_partners(id uuid primary key,name text,partner_type text);
 create table payment_notices(id uuid primary key,driver_id uuid,fee_type text,amount numeric,due_date date,content text,status text,created_at timestamptz,updated_at timestamptz,attachment_url text,attachment_name text,report_required boolean,settlement_mode text,payment_state text,driver_reported_at timestamptz,deduction_agreed_at timestamptz,settled_at timestamptz,settlement_actor jsonb,receipt_id uuid,report_note text);
 create table calendar_events(id uuid,plate_no text,completed_at timestamptz,service_record_id uuid,status text,event_type text,event_date date);
 create table insurance_requests(id uuid,plate_no text,status text);
 create table fleet_fines(id uuid,plate_no text,review_state text,due_date date,paid_date date,status text,archived_at timestamptz);
 `);
 for(const file of ['20261121010000_workspace_read_queries.sql','20261121020000_office_completion_timezone.sql'])await db.exec(fs.readFileSync(path.join(__dirname,'../supabase/migrations',file),'utf8'));
 const history=fs.readFileSync(path.join(__dirname,'../supabase/migrations/20261124020000_vehicle_assignment_timeline.sql'),'utf8');await db.exec(history.slice(history.indexOf('create function public.vehicle_assignment_day'),history.indexOf('create function public.driver_vehicle_links')));
 await db.exec(fs.readFileSync(path.join(__dirname,'../supabase/migrations/20261202030000_payment_plate_search.sql'),'utf8'));
 })();
 const columns={vehicles:['id','plate_no','driver_history','current_driver_id','assigned_driver_names'],drivers:['id','name','phone','dealer_partner_id','driver_status'],insurance_partners:['id','name','partner_type'],payment_notices:['id','driver_id','fee_type','amount','due_date','content','status','created_at','updated_at','attachment_url','attachment_name','report_required','settlement_mode','payment_state','driver_reported_at','deduction_agreed_at','settled_at','settlement_actor','receipt_id','report_note'],calendar_events:['id','plate_no','completed_at','service_record_id','status','event_type','event_date'],insurance_requests:['id','plate_no','status'],fleet_fines:['id','plate_no','review_state','due_date','paid_date','status','archived_at']};
 async function sync(){await ready;const source={vehicles:fixture.vehicles,drivers:fixture.drivers,insurance_partners:fixture.dealers,payment_notices:fixture.payment_notices,calendar_events:fixture.calendar,insurance_requests:fixture.insurance_requests,fleet_fines:fixture.fines};for(const [table,fields]of Object.entries(columns)){await db.exec('delete from '+table);const rows=(source[table]||[]).map(row=>Object.fromEntries(fields.map(key=>[key,row[key]??(key==='payment_state'?'legacy':key==='settlement_mode'?'payment':key==='report_required'?false:null)])));if(rows.length)await db.query('insert into '+table+' select '+fields.join(',')+' from jsonb_populate_recordset(null::'+table+',$1::jsonb)',[JSON.stringify(rows)]);}}
 return {db,ready,async rpc(name,args){await sync();if(name==='driver_selection_directory')return {data:fixture.drivers.map(({id,name,phone,driver_status})=>({id,name,phone,driver_status}))};try{return {data:(await db.query(name==='office_payment_page'?'select office_payment_page($1::jsonb,$2::integer,$3::boolean)as data':'select office_todo_summary($1::text[])as data',name==='office_payment_page'?[JSON.stringify(args.p_filters),args.p_page,args.p_directory]:[args.p_permissions])).rows[0].data};}catch(error){return {error};}},async close(){await ready;await db.close();}};
};
