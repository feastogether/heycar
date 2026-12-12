const assert=require('node:assert/strict'),{randomUUID}=require('node:crypto');
const {fixture:source}=require('./test-local-fixture.cjs');
const createPreview=require('./preview-office-features-db.cjs');

(async()=>{
 const {initialSeats}=await import('../assets/office-3d.mjs');
 const {deskDay,plantHealth,fishHealth}=await import('../assets/office-desk.mjs');
 const {fitsDesk,resolveDeskLayout}=await import('../assets/office-desk-layout.mjs');
 assert.equal(fitsDesk('A','plant',{x:.36,z:.18},resolveDeskLayout('A',{})),false,'occupied desk space cannot be reused');
 for(const zone of ['A','E','F','G']){
  const resolved=resolveDeskLayout(zone,{toy:'robot',plant:'monstera',fish:'betta'});
  for(const kind of ['toy','plant','fish',(zone==='F'||zone==='G')?'laptop':'phone'])assert(resolved[kind]);
  for(const [kind,point] of Object.entries(resolved))assert(fitsDesk(zone,kind,point,resolved));
 }

 assert.equal(deskDay(new Date('2026-12-11T16:00:00Z')),'2026-12-12');
 assert.equal(plantHealth('daisy','2026-12-10','2026-12-10'),'fresh');
 assert.equal(plantHealth('daisy','2026-12-10','2026-12-11'),'thirsty');
 assert.equal(plantHealth('daisy','2026-12-10','2026-12-12'),'dead');
 assert.equal(plantHealth(null,null,'2026-12-12'),'empty');

 const fixture=structuredClone(source),staff=fixture.staff_users[0];
 const root={session_type:'admin',is_super_admin:true};
 const member={session_type:'admin',admin_user_id:staff.id};
 const driver={session_type:'driver',driver_id:fixture.drivers[0].id};
 const helper=createPreview(fixture);
 const action=(session,params)=>helper.handle({action:'office_desk_decor',seat:'A1',revision:0,...params},session);
 const read=session=>helper.handle({action:'office_space_load'},session);
 const ok=result=>{assert.equal(result.status,200,JSON.stringify(result.body));return result.body;};

 try{
  await helper.ready;
  const before=ok(await read(root));
  assert.deepEqual(before.decorations,[]);
  assert.equal((await action(member,{operation:'toy',item:'grin'})).status,403,'unassigned employee cannot write');
  const seats=initialSeats();
  seats[0].person_id=staff.id;
  seats[1].person_id='super-admin';
  ok(await helper.handle({action:'office_space_save',layout:{version:6,seats},revision:before.revision,request_id:randomUUID()},root));
  const baseline=ok(await read(root));
  assert.equal((await action(root,{operation:'toy',item:'grin'})).status,403,'even root cannot edit another desk');
  assert.equal((await action(driver,{operation:'toy',item:'grin'})).status,403);
  assert.equal((await action(member,{operation:'toy',item:'unrecognized'})).status,400);
  let decor=ok(await action(member,{operation:'toy',item:'grin'})).decoration;
  assert.equal(decor.revision,1);
  assert.equal((await action(member,{operation:'toy',item:'robot'})).status,409);
  decor=ok(await action(member,{revision:1,operation:'plant',item:'daisy'})).decoration;
  assert.equal(decor.toy,'grin');
  assert.equal(decor.plant,'daisy');
  assert.equal(decor.watered_on,deskDay());
  assert.deepEqual(ok(await read(root)).decorations,[decor],'co-workers see the same desk');
  assert.equal(ok(await action(member,{revision:2,operation:'water'})).decoration.revision,2,'watering even twice in one day is idempotent');

  await helper.db.query("update office_desk_decorations set watered_on=(clock_timestamp() at time zone 'Asia/Taipei')::date-1 where owner_id=$1",[staff.id]);
  decor=ok(await action(member,{revision:2,operation:'water'})).decoration;
  assert.equal(decor.revision,3);
  assert.equal(decor.watered_on,deskDay());
  await helper.db.query("update office_desk_decorations set watered_on=(clock_timestamp() at time zone 'Asia/Taipei')::date-2 where owner_id=$1",[staff.id]);
  assert.equal((await action(member,{revision:3,operation:'water'})).status,400);
  decor=ok(await action(member,{revision:3,operation:'replant'})).decoration;
  assert.equal(decor.watered_on,deskDay());
  assert.equal(decor.revision,4);
  decor=ok(await action(member,{revision:4,operation:'plant',item:null})).decoration;
  assert.equal(decor.watered_on,null);
  decor=ok(await action(member,{revision:5,operation:'toy',item:null})).decoration;
  assert.deepEqual(ok(await read(member)).decorations,[decor],'empty desks retain their revision after reload');
  assert.equal(ok(await action(member,{revision:6,operation:'toy',item:'moon-cat'})).decoration.toy,'moon-cat');
  decor=ok(await action(member,{revision:7,operation:'fish',item:'goldfish'})).decoration;
  assert.equal(decor.fish,'goldfish');
  assert.equal(decor.fed_on,null,'can feed immediately after adding tank');
  decor=ok(await action(member,{revision:8,operation:'feed'})).decoration;
  assert.equal(decor.fed_on,deskDay());
  assert.equal(ok(await action(member,{revision:9,operation:'feed'})).decoration.revision,9);
  const positions={fish:{x:-.635,z:-.34},lamp:{x:.59,z:.09},keyboard:{x:-.04,z:.19}};
  assert.equal((await action(member,{revision:9,operation:'placement',positions:{fish:{x:12,z:0}}})).status,400);
  assert.equal((await action(member,{revision:9,operation:'placement',positions:{unknown:{x:0,z:0}}})).status,400);
  assert.equal((await action(root,{revision:9,operation:'placement',positions})).status,403);
  decor=ok(await action(member,{revision:9,operation:'placement',positions})).decoration;
  assert.deepEqual(decor.positions,positions);
  assert.equal(decor.fish,'goldfish');
  assert.equal(decor.toy,'moon-cat');
  assert.equal(decor.fed_on,deskDay());
  assert.deepEqual(ok(await read(root)).decorations,[decor]);


  assert.equal(fishHealth('goldfish',null,'2026-12-10','2026-12-12'),'dead');
  assert.equal(fishHealth('goldfish',null,'2026-12-10','2026-12-11'),'hungry');
  await helper.db.query("update office_desk_decorations set fed_on=null,fish_since=(clock_timestamp() at time zone 'Asia/Taipei')::date-2 where owner_id=$1",[staff.id]);
  assert.equal((await action(member,{revision:10,operation:'feed'})).status,400);
  decor=ok(await action(member,{revision:10,operation:'restock'})).decoration;
  assert.equal(decor.fish_since,deskDay());
  assert.equal(decor.fed_on,null);
  assert.deepEqual(decor.positions,positions);
  const after=ok(await read(root));
  assert.deepEqual(after.layout,baseline.layout);
  assert.equal(after.revision,baseline.revision);
  await helper.db.exec('set role authenticated');
  await assert.rejects(helper.db.query("select office_desk_decor_read('super-admin')"),/permission denied/);
  await assert.rejects(helper.db.query('select * from office_desk_decorations'),/permission denied/);
  await helper.db.exec('reset role');
  console.log('PASS: assigned-owner controls, shared read, time-zone rollover, watering, dead plants, replanting, empty state retries, fish feeding, layout positions and unchanged shared seating.');
 }finally{await helper.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
