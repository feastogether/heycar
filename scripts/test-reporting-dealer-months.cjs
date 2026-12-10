process.env.REPORTING_PREVIEW_DB='memory'; // Never use a persisted or production database.
const assert=require('node:assert/strict'),fs=require('node:fs'),{randomUUID}=require('node:crypto'),create=require('./preview-reporting-db.cjs');
(async()=>{
 const {makeDatabase,ids}=require('./test-driver-reporting.cjs'),legacy=await makeDatabase();
 try{
  const today=(await legacy.query("select (clock_timestamp()at time zone 'Asia/Taipei')::date::text d")).rows[0].d,m=today.slice(0,7)+'-01';
  await legacy.query("select driver_reporting_save_month($1,$2,0,$3)",[m,JSON.stringify({is_open:true,opens_on:today,closes_on:today,allowed_days:4,blocked_dates:[],range_rules:[]}),JSON.stringify({id:'super-admin',role:'admin',name:'測試督導'})]);
  await legacy.query('select driver_reporting_submit($1,$2,$3,1)',[m,ids.driver,[m]]);
  const before=(await legacy.query('select to_jsonb(s)j from driver_reporting_submissions s')).rows,months=(await legacy.query('select to_jsonb(m)j from driver_reporting_months m')).rows,audits=(await legacy.query('select to_jsonb(a)j from driver_reporting_audit a')).rows;
  await legacy.exec(fs.readFileSync('supabase/migrations/20261210070000_reporting_dealer_months.sql','utf8'));
  assert.deepEqual((await legacy.query('select to_jsonb(s)j from driver_reporting_submissions s')).rows,before);assert.deepEqual((await legacy.query('select to_jsonb(m)j from driver_reporting_months m')).rows,months);assert.deepEqual((await legacy.query('select to_jsonb(a)j from driver_reporting_audit a')).rows,audits);
  const configs=(await legacy.query('select dealer_id,is_open,revision from driver_reporting_dealer_months order by dealer_id')).rows;assert.equal(configs.find(c=>c.dealer_id===ids.dealer).is_open,true);assert.equal(configs.find(c=>c.dealer_id===ids.other).is_open,false);
  await assert.rejects(legacy.query('select driver_reporting_save_month($1,$2,1,$3)',[m,'{}','{}']),/指定車商/);
 }finally{await legacy.close();}
 const A=randomUUID(),B=randomUUID(),C=randomUUID(),people=[A,A,B].map((dealer,i)=>({id:randomUUID(),name:'測試司機'+i,dealer_partner_id:dealer,driver_status:i===1?'待上線':'跑趟中'}));
 const directory=[{id:A,name:'亞菲得股份有限公司',partner_type:'dealer',active:true},{id:B,name:'第二車商',partner_type:'dealer',active:true,frontend_permissions:{driverReporting:true}},{id:C,name:'未啟用車商',partner_type:'dealer',active:true}];
 const p=create(directory,people),root={session_type:'admin',is_super_admin:true},driver=i=>({session_type:'driver',driver_id:people[i].id});
 try{await p.ready;const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Taipei'}).format(new Date()),month=today.slice(0,7),date=n=>month+'-'+String(n).padStart(2,'0');
 const call=(action,body={},session=root)=>p.handle({action,month,...body},session),config={is_open:true,opens_on:today,closes_on:today,allowed_days:4,blocked_dates:[],range_rules:[]};
 assert.equal((await call('save_driver_reporting_month',{revision:0,config})).status,400,'no implicit all-company save');
 let a=await call('save_driver_reporting_month',{dealer_id:A,revision:0,config});assert.equal(a.status,200,JSON.stringify(a));
 assert.equal((await call('load_driver_reporting',{dealer_id:A})).body.data.config.dealer_id,A);
 assert.equal((await call('load_driver_reporting',{dealer_id:B})).body.data.config,null);
 assert.equal((await call('submit_driver_reporting',{dates:[date(1)],revision:1,confirmed:true},driver(2))).status,409,'company B is not opened by A');
 assert.equal((await call('save_driver_reporting_month',{dealer_id:C,revision:0,config})).status,409,'company feature gate remains required');
 let b=await call('save_driver_reporting_month',{dealer_id:B,revision:0,config:{...config,allowed_days:6}});assert.equal(b.status,200,JSON.stringify(b));const bBefore=(await p.query('select to_jsonb(m) j from driver_reporting_dealer_months m where dealer_id=$1',[B])).rows;
 const submitted=await call('submit_driver_reporting',{dates:[date(3)],revision:1,confirmed:true},driver(0));assert.equal(submitted.status,200,JSON.stringify(submitted));
 a=await call('save_driver_reporting_month',{dealer_id:A,revision:1,config:{...config,is_open:false,blocked_dates:[date(1)]}});assert.equal(a.status,200,JSON.stringify(a));
 assert.deepEqual((await p.query('select to_jsonb(m) j from driver_reporting_dealer_months m where dealer_id=$1',[B])).rows,bBefore,'other dealer policy/revision untouched');
 b=await call('submit_driver_reporting',{dealer_id:A,dates:[date(1)],revision:1,confirmed:true},driver(2));assert.equal(b.status,200,JSON.stringify(b));assert.equal(b.body.data.allowed_days,6,'driver uses own company, not posted company');
 assert.equal((await call('save_driver_reporting_month',{dealer_id:A,revision:1,config})).status,409,'stale own-company revision rejected');
 a=await call('save_driver_reporting_month',{dealer_id:A,revision:2,config:{...config,is_open:false,blocked_dates:[date(1)],range_rules:[{start_on:date(5),end_on:date(10),max_days:0}]}});assert.equal(a.status,200,JSON.stringify(a));
 const manual=await call('admin_set_driver_leave',{driver_id:people[1].id,revision:0,dates:Array.from({length:new Date(Number(month.slice(0,4)),Number(month.slice(5)),0).getDate()},(_,i)=>date(i+1)),confirmed:true});assert.equal(manual.status,200,JSON.stringify(manual));assert.equal(manual.body.data.status,'approved');assert.equal(manual.body.data.allowed_days,4);assert.equal((await call('load_driver_reporting',{dealer_id:A})).body.data.config.is_open,false,'manual override never opens company');
 const mine=(await call('load_driver_reporting',{dealer_id:A},driver(2))).body.data;assert.equal(mine.config.dealer_id,B);assert.equal(mine.rows.length,1);assert.deepEqual(mine.dealer_configs,[]);
 assert.equal((await call('save_driver_reporting_month',{dealer_id:A,revision:3,config},driver(2))).status,403);
 assert.equal((await p.query('select is_open from driver_reporting_months')).rows[0].is_open,false,'legacy catalog never opens all companies');
 await p.query('set role anon');await assert.rejects(p.query('select * from driver_reporting_dealer_months'),/permission denied/);await assert.rejects(p.query('select driver_reporting_month_config($1,$2)',[date(1),A]),/permission denied/);await p.query('reset role');
 console.log('PASS: legacy reports/months/audits preserved; scoped company opening, independent revisions/rules, disabled-company and spoof protection, driver isolation, unlimited admin leave and closed catalog, private RPCs.');
 }finally{await p.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
