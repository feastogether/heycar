// Always isolated memory database. Never uses production credentials or persistent preview data.
const assert=require('node:assert/strict'),fs=require('node:fs'),{PGlite}=require('../.fleet-preview/node_modules/@electric-sql/pglite');
(async()=>{const db=new PGlite();try{
await db.exec(`create role anon;create role authenticated;create role service_role;
create table admin_users(id uuid primary key,name text,active boolean,permissions jsonb,permission_mode text,department_id uuid);
create table staff_departments(id uuid primary key,name text,permissions jsonb,deleted_at timestamptz);
insert into staff_departments(id,permissions,deleted_at) values('00000000-0000-4000-8000-000000000099','{"adminUsers":true}',null);
insert into admin_users values('00000000-0000-4000-8000-000000000001','Editor',true,'{"adminUsers":true}','personal',null),('00000000-0000-4000-8000-000000000002','Reader',true,'{}','personal',null),('00000000-0000-4000-8000-000000000003','Department Editor',true,'{}','department','00000000-0000-4000-8000-000000000099');`);
const source=fs.readFileSync('supabase/migrations/20261203010000_service_management.sql','utf8');await db.exec(source.slice(source.indexOf('create function public.service_management_actor'),source.indexOf('create or replace function public.hey_require_service_photos')));
const before=(await db.query('select jsonb_agg(to_jsonb(u)) data from admin_users u')).rows[0].data;
await db.exec(fs.readFileSync('supabase/migrations/20261210060000_shared_office_space.sql','utf8'));
const {initialSeats}=await import('../assets/office-3d.mjs'),{createOfficeSpaceHandler}=await import('../supabase/functions/data-api/office-space.mjs');
const handle=createOfficeSpaceHandler({db:{rpc:async(fn,p)=>{try{const keys=Object.keys(p),r=await db.query('select public.'+fn+'('+keys.map((k,i)=>k+'=> $'+(i+1)).join(',')+') data',keys.map(k=>k==='p_layout'?JSON.stringify(p[k]):p[k]));return{data:r.rows[0].data};}catch(e){return{error:e};}}},adminCan:async(s)=>s.admin_user_id?.endsWith('001')||s.admin_user_id?.endsWith('003')});
const root={session_type:'admin',is_super_admin:true},reader={session_type:'admin',admin_user_id:'00000000-0000-4000-8000-000000000002'};
let loaded=await handle({action:'office_space_load'},reader);assert.equal(loaded.status,200,JSON.stringify(loaded));assert.equal(loaded.body.layout,null);assert.equal(loaded.body.can_edit,false);
const layout={version:4,seats:initialSeats()},id='00000000-0000-4000-8000-000000000010';layout.seats[0].person_id=reader.admin_user_id;
const payload={action:'office_space_save',layout,revision:0,request_id:id};assert.equal((await handle(payload,reader)).status,403);assert.equal((await handle(payload,{session_type:'driver'})).status,403);
const saved=await handle(payload,root);assert.equal(saved.status,200,JSON.stringify(saved));assert.equal(saved.body.revision,1);assert.equal((await handle(payload,root)).body.revision,1,'lost response retry idempotent');
loaded=await handle({action:'office_space_load'},reader);assert.equal(loaded.body.layout.seats[0].person_id,reader.admin_user_id,'other employee sees identical assignment');
assert.equal((await handle({...payload,request_id:'00000000-0000-4000-8000-000000000011'},root)).status,409,'stale manager cannot overwrite');
const dup=structuredClone(layout);dup.seats[1].person_id=reader.admin_user_id;assert.equal((await handle({...payload,layout:dup,revision:1,request_id:'00000000-0000-4000-8000-000000000012'},root)).status,400);
const bad=structuredClone(layout);bad.seats[0].x=500;assert.equal((await handle({...payload,layout:bad,revision:1,request_id:'00000000-0000-4000-8000-000000000013'},root)).status,400);
const dept=await handle({...payload,revision:1,request_id:'00000000-0000-4000-8000-000000000014'},{session_type:'admin',admin_user_id:'00000000-0000-4000-8000-000000000003'});assert.equal(dept.status,200,JSON.stringify(dept));
await assert.rejects(db.query("select public.office_space_save($1,$2,2,$3)",[reader.admin_user_id,JSON.stringify(layout),'00000000-0000-4000-8000-000000000015']),/授權人員/);
await db.exec('set role anon');await assert.rejects(db.exec("select public.office_space_read('super-admin')"),/permission denied/);await assert.rejects(db.exec('select * from public.office_space_layout'),/permission denied/);await db.exec('reset role');
assert.deepEqual((await db.query('select jsonb_agg(to_jsonb(u)) data from admin_users u')).rows[0].data,before);assert.equal((await db.query('select count(*) n from office_space_audit')).rows[0].n,2);
console.log('PASS: shared seats, all staff read, root/department edit, denied driver/reader/anon, canonical layout, idempotent save, stale revision protection, audit and original employee data unchanged');
}finally{await db.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
