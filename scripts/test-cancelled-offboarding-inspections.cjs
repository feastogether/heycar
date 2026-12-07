process.env.INSPECTION_PREVIEW_DB='memory';process.env.REPORTING_PREVIEW_DB='memory';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{randomUUID}=require('node:crypto'),{fixture,today}=require('./test-local-fixture.cjs');
(async()=>{
 const f=structuredClone(fixture),driver=f.drivers[0],folder=path.resolve('.fleet-preview/cancelled-offboard-'+process.pid);
 const inspections=require('./preview-inspections-db.cjs')({vehicles:f.vehicles,drivers:f.drivers,directory:f.dealers,port:4000,filesPath:folder}),off=require('./preview-offboarding-db.cjs')(inspections);
 const admin={session_type:'admin',is_super_admin:true,admin_name:'合成測試'},ok=r=>{assert.equal(r.status,200,JSON.stringify(r.body));return r.body.data;};
 const write=(operation,c,data={})=>off.handle({action:'offboarding_write',operation,id:c?.id,revision:c?.revision,data,confirmed:true},admin);
 try{
  await off.ready;const before=(await off.query('select to_jsonb(v) as row from vehicles v order by id')).rows;
  let c=ok(await write('create',null,{request_id:randomUUID(),driver_id:driver.id,leave_on:today,reason:'狀態同步測試'}));c=ok(await write('approve',c));assert(c.vehicles.length);
  const task=c.vehicles[0].task;
  // Reproduce the old release: parent cancellation left the task pending.
  await off.query('alter table vehicle_inspection_batches disable trigger inspection_sync_batch_cancellation');
  c=ok(await write('cancel',c,{reason:'合成舊版取消'}));assert.equal(c.vehicles[0].task.status,'pending');
  const response=await inspections.handle({action:'inspection_review',task_id:task.id,revision:Number(task.revision),status:'cancelled',reason:'再次取消',slots:[]},admin);
  assert.notEqual(response.status,200);assert.match(response.body.error,/取消|停止/);
  await off.query('alter table vehicle_inspection_batches enable trigger inspection_sync_batch_cancellation');
  const migration=fs.readFileSync(path.join(__dirname,'../supabase/migrations/20261207010000_cancelled_offboarding_inspections.sql'),'utf8');
  await inspections.db.exec(migration.slice(migration.indexOf('-- Reconcile')));
  c=ok(await off.handle({action:'offboarding_detail',id:c.id},admin));const fixed=c.vehicles[0].task;
  assert.equal(fixed.status,'cancelled');assert.equal(Number(fixed.revision),Number(task.revision)+1);
  assert.equal(fixed.submitted_at,task.submitted_at);assert.equal(fixed.odometer,task.odometer);
  let batch=(await off.query('select * from vehicle_inspection_batches where id=$1',[fixed.batch_id])).rows[0];
  const remove={action:'inspection_batch_action',operation:'delete',batch_id:batch.id,revision:Number(batch.revision),reason:'合成可復原移除',confirmed:true};
  assert.equal((await inspections.handle(remove,{session_type:'driver',driver_id:driver.id})).status,403);
  ok(await inspections.handle(remove,admin));ok(await inspections.handle(remove,admin));
  assert.equal((await off.query('select count(*)::int n from vehicle_inspection_audit where batch_id=$1 and action=$2',[batch.id,'batch_delete'])).rows[0].n,1);
  batch=(await off.query('select * from vehicle_inspection_batches where id=$1',[batch.id])).rows[0];
  ok(await inspections.handle({...remove,operation:'restore',revision:Number(batch.revision)},admin));
  assert.equal((await off.query('select status from vehicle_inspection_tasks where id=$1',[fixed.id])).rows[0].status,'cancelled','restore never reopens a cancelled task');
  const revision=(await off.query('select revision from vehicle_inspection_tasks where id=$1',[fixed.id])).rows[0].revision;
  await inspections.db.exec(migration.slice(migration.indexOf('-- Reconcile')));assert.equal((await off.query('select revision from vehicle_inspection_tasks where id=$1',[fixed.id])).rows[0].revision,revision,'repair is idempotent');
  c=ok(await write('create',null,{request_id:randomUUID(),driver_id:driver.id,leave_on:today,reason:'新版取消測試'}));c=ok(await write('approve',c));
  const activeId=c.id,approvedTask=c.vehicles[0].task.id;
  await off.query("update vehicle_inspection_tasks set status='approved' where id=$1",[approvedTask]);
  c=ok(await write('cancel',c,{reason:'新版同步取消'}));assert.equal(c.vehicles.find(x=>x.task.id===approvedTask).task.status,'approved','approved results preserved');
  assert(c.vehicles.every(x=>['approved','cancelled'].includes(x.task.status)));
  assert.equal((await off.query('select status from driver_offboarding_cases where id=$1',[activeId])).rows[0].status,'cancelled');
  assert.deepEqual((await off.query('select to_jsonb(v) as row from vehicles v order by id')).rows,before,'no vehicle assignment/history/document changes');
  console.log('PASS: legacy cancellation reproduced/repaired, reversible removal/idempotency/driver denial, future cancellation synchronized, approved results and vehicle records preserved');
 }finally{await inspections.close();if(!folder.startsWith(path.resolve('.fleet-preview')+path.sep))throw Error('Unsafe cleanup');fs.rmSync(folder,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});

