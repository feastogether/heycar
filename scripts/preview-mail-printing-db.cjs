const fs=require('fs'),path=require('path'),{PGlite}=require('../.fleet-preview/node_modules/@electric-sql/pglite'),{createMailPrintHandler}=require('../supabase/functions/data-api/mail-printing.mjs');
module.exports=function(fixture){const db=new PGlite(),root=path.resolve(__dirname,'..');const ready=(async()=>{
 await db.exec("create role anon;create role authenticated;create role service_role;create table staff_departments(id uuid primary key,name text,deleted_at timestamptz);create table admin_users(id uuid primary key,name text,active boolean,department_id uuid);");
 const actor=fs.readFileSync(root+'/supabase/migrations/20261203010000_service_management.sql','utf8');await db.exec(actor.slice(actor.indexOf('create function public.service_management_actor'),actor.indexOf('create or replace function public.hey_require_service_photos')));
 await db.exec(fs.readFileSync(root+'/supabase/migrations/20260806010000_mail_management.sql','utf8').split('alter table public.mail_recipients enable')[0]);
 for(const s of fixture.staff_users||[])await db.query('insert into admin_users values($1,$2,$3,$4)',[s.id,s.name,s.active!==false,s.department_id||null]);
 await db.exec(fs.readFileSync(root+'/supabase/migrations/20261210040000_mail_print_stations.sql','utf8'));
 await db.exec(fs.readFileSync(root+'/supabase/migrations/20261211020000_mail_print_landscape_and_stations.sql','utf8'));
 })();
 async function sync(){await ready;for(const s of fixture.mail_shipments||[])await db.query('insert into mail_shipments(id,company_name,contact_name,honorific,postal_code,address,phone,notes,printed_at)values($1,$2,$3,$4,$5,$6,$7,$8,$9)on conflict(id)do update set company_name=excluded.company_name,contact_name=excluded.contact_name,honorific=excluded.honorific,postal_code=excluded.postal_code,address=excluded.address,phone=excluded.phone,notes=excluded.notes',[s.id,s.company_name||'',s.contact_name||'',s.honorific||'敬收',s.postal_code||'',s.address||'',s.phone||'',s.notes||'',s.printed_at||null]);}
 const api={async rpc(name,args){try{await sync();return {data:(await db.query('select mail_print_command($1,$2,$3,$4,$5,$6::jsonb)as data',[args.p_op,args.p_staff,args.p_station,args.p_secret,args.p_request,JSON.stringify(args.p_data)])).rows[0].data};}catch(error){return {error};}}};
 return {ready,db,handle:(b,s)=>createMailPrintHandler({db:api,adminCan:async(s,k)=>s.is_super_admin||s.permissions?.[k]===true})(b,s),close:async()=>{await ready;await db.close();}};
};
