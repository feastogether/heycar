const fs=require('fs'),path=require('path'),assert=require('assert/strict'),{spawn}=require('child_process'),{chromium,webkit}=require('playwright');
(async()=>{const root=path.resolve(__dirname,'..'),folder=path.join(root,'.fleet-preview','parking-ui-'+process.pid),port=4263,url='http://127.0.0.1:'+port,f=structuredClone(require('./test-local-fixture.cjs').fixture);f.vehicles=f.vehicles.slice(0,2).map(v=>({...v,status:'公務車'}));f.vehicles[0].status='正常';f.vehicles[0].assigned_driver_names='公務車';f.vehicle_loans=[];fs.mkdirSync(folder,{recursive:true});fs.writeFileSync(folder+'/data.json',JSON.stringify(f));const server=spawn(process.execPath,['scripts/preview-fleet-workspace.cjs'],{cwd:root,env:{...process.env,FLEET_PREVIEW_PORT:String(port),FLEET_PREVIEW_DATA:folder+'/data.json',REPORTING_PREVIEW_DB:'memory',INSPECTION_PREVIEW_DB:'memory'},stdio:'pipe'});let browser,logs='';server.stderr.on('data',b=>logs+=b);try{for(let i=0;i<150;i++){try{if((await fetch(url)).ok)break;}catch{}if(server.exitCode!==null)throw Error(logs);await new Promise(r=>setTimeout(r,100));}
for(const engine of [chromium,webkit]){browser=await engine.launch(engine===chromium?{channel:'msedge',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{headless:true});const p=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.route('**/assets/office-3d.mjs*',async route=>{const r=await route.fetch();await route.fulfill({response:r,body:(await r.text()).replace('return {dispose,close,refreshParking,','return window.parkingHarness={dispose,close,refreshParking,')});});await p.route('**/__preview_api',route=>{
 if(route.request().postDataJSON()?.action!=='office_moving_vehicles')return route.continue();
 return route.fulfill({json:{drivers:[],configured:true,parking:{official:{},sites:{huaxin:Array.from({length:4},(_,i)=>({id:'huaxin-extra-'+i,model:i%2?'VITO':'Sienna',driver:'華信測試 '+(i+1)})),dayuan:[{id:'dayuan-staria',model:'STARIA',driver:'測試司機甲'},{id:'dayuan-cc',model:'CC',driver:'測試司機乙',stale:true},...Array.from({length:8},(_,i)=>({id:'dayuan-extra-'+i,model:'CC',driver:'測試溢位 '+(i+1),stale:true}))]}}}});
});
await p.goto(url+'/?review=admin');await p.waitForFunction(()=>window.parkingHarness?.getSceneInfo()?.parking?.filter(s=>s.vehicle_id).length===6,{},{timeout:60000});let info=await p.evaluate(()=>parkingHarness.getSceneInfo());assert.equal(info.parking.length,8);assert.deepEqual(info.parking.map(row=>row.code),['1F-1','1F-2','1F-3','1F-4','2F-1','2F-2','2F-3','2F-4']);assert(info.dayuan.visible,'Dayuan appears in the overview beside Fuzhong');assert(info.dayuan.centerX-Math.max(...info.fuzhongFootprint.map(([x])=>x))<6);assert.equal(info.highwayBounds[0],-15.975,'road starts at the parking verge');assert(Math.max(...info.fuzhongFootprint.map(([x])=>x))>15,'expanded Fuzhong footprint');assert.equal(info.highwayBounds[1],info.dayuan.centerX+12.55,'highway reaches Dayuan parking');assert.equal(info.parking.filter(x=>x.parked).length,6);assert.equal(info.exteriorWindows,2);assert(info.removedRearWall);assert.equal(info.clock.position[0],-5.9);await p.locator('[data-o-view=parking]').click();await p.waitForFunction(()=>!parkingHarness.getSceneInfo().animating);assert.equal(await p.locator('[data-o-feature=calendar]').isVisible(),false,'office hidden in parking mode');
assert.equal(await p.locator('.o-parking-rack').count(),0,'no plate tray beneath the scene');assert.equal(await p.locator('.o-parking-level').count(),0,'vehicle label stays at the original format');await p.screenshot({path:root+'/.fleet-preview/parking-'+(engine===chromium?'edge':'webkit')+'.png'});
const car=f.vehicles[0],key='[data-o-feature="parking:'+car.id+'"]';
const plateCard=p.locator(key),fixedAt=await plateCard.boundingBox();
await p.locator('[data-o-zoom=in]').click();
await p.waitForTimeout(200);
const zoomed=await plateCard.boundingBox();
assert(zoomed&&Math.hypot(zoomed.x-fixedAt.x,zoomed.y-fixedAt.y)>1,'plate follows the camera with the bay');
await p.locator('[data-o-zoom=out]').click();
const mouseStage=p.locator('.o-stage'),mouseCanvas=await mouseStage.locator('canvas').boundingBox();
const startX=mouseCanvas.x+mouseCanvas.width*.42,startY=mouseCanvas.y+mouseCanvas.height*.34;
const startTarget=await p.evaluate(()=>parkingHarness.getSceneInfo().target);
await p.mouse.move(startX,startY);
const dragButton=engine===chromium?'middle':'right';
await p.mouse.down({button:dragButton});
await p.mouse.move(startX+70,startY+25,{steps:5});
await p.waitForFunction(()=>document.querySelector('.o-stage').hasAttribute('data-o-moving'));
await p.mouse.up({button:dragButton});
await p.waitForFunction(()=>!document.querySelector('.o-stage').hasAttribute('data-o-moving'));
const movedTarget=await p.evaluate(()=>parkingHarness.getSceneInfo().target);
assert(Math.hypot(...movedTarget.map((value,index)=>value-startTarget[index]))>0.25,'dragging with a pan button moves the camera target');
assert.equal(await p.locator('dialog[open]').count(),0);
for(const mode of ['huaxin','fuzhong','parking']){
 await p.locator('[data-o-view='+mode+']').click();
 await p.waitForFunction(mode=>parkingHarness.getSceneInfo().mode===mode&&!parkingHarness.getSceneInfo().animating,mode);
 assert.equal(await p.locator('[data-o-view='+mode+']').getAttribute('aria-pressed'),'true');
 assert.equal(await plateCard.isVisible(),mode==='parking');
}
await p.locator('[data-o-view=dayuan]').click();
await p.waitForFunction(()=>parkingHarness.getSceneInfo().mode==='dayuan'&&!parkingHarness.getSceneInfo().animating);
const dayuan=await p.evaluate(()=>parkingHarness.getSceneInfo().dayuan);
assert.equal(dayuan.seats,2);assert(dayuan.automaticDoor&&dayuan.reception&&dayuan.restaurant&&dayuan.island&&dayuan.kitchen);assert.equal(dayuan.diningTables,5);assert(dayuan.receptionPlaque);assert.equal(dayuan.meetingSeats,6);assert.equal(dayuan.bunkSets,3);assert.equal(dayuan.bunkPositions.filter(([,z])=>z<0).length,2);assert.equal(dayuan.bunkPositions.find(([,z])=>z>0)[0],Math.min(...dayuan.bunkPositions.map(([x])=>x)));assert.equal(dayuan.chairsPerDiningTable,4);assert(dayuan.diningTablesAgainstGlass&&dayuan.openKitchen);
assert.deepEqual(dayuan.parking.filter(row=>row.parked).map(row=>row.model).sort(),[...Array(7).fill('compact-suv'),'staria']);
assert.equal(await p.locator('span[data-o-feature="parking:dayuan:dayuan-staria"]').locator('strong').textContent(),'測試司機甲');
assert.equal(await p.locator('button[data-o-feature="parking:dayuan:dayuan-staria"]').count(),0);
const staleLabel=p.locator('span[data-o-feature="parking:dayuan:dayuan-cc"]');
assert.equal(await staleLabel.locator('strong').textContent(),'測試司機乙');
assert.equal(await staleLabel.locator('.o-parking-stale').getAttribute('title'),'定位待更新');
assert.match(await staleLabel.getAttribute('aria-label'),/定位待更新/);
const pager=p.getByRole('navigation',{name:'大園停車車輛'});
assert.match(await pager.innerText(),/10 台 · 1\/2/);
await pager.getByRole('button',{name:'下一頁停車車輛'}).click();
assert.match(await pager.innerText(),/10 台 · 2\/2/);
assert.equal(await p.locator('span[data-o-feature="parking:dayuan:dayuan-extra-7"]').count(),1);
assert.equal((await p.evaluate(()=>parkingHarness.getSceneInfo().dayuan.parking)).filter(row=>row.parked).length,2);
assert.equal((await p.evaluate(()=>parkingHarness.getSceneInfo().dayuan.parking)).filter(row=>row.level===2).length,4,'empty upper slots remain painted');
await pager.getByRole('button',{name:'上一頁停車車輛'}).click();
assert.match(await pager.innerText(),/10 台 · 1\/2/);
await p.setViewportSize({width:390,height:844});
await pager.getByRole('button',{name:'下一頁停車車輛'}).click();
assert.match(await pager.innerText(),/10 台 · 2\/2/);
const pagerBounds=await pager.boundingBox();
assert(pagerBounds.x>=0&&pagerBounds.x+pagerBounds.width<=390,'mobile parking controls fit without overflow');
await p.setViewportSize({width:1440,height:1000});
await p.locator('[data-o-view=parking]').click();
await p.waitForFunction(()=>!parkingHarness.getSceneInfo().animating);
const beforeBorrow=await plateCard.boundingBox();
await plateCard.click();await p.locator('[data-borrow="'+car.id+'"]').waitFor();assert.equal(await p.locator('[data-quick-digits]').inputValue(),car.plate_no.replace(/\D/g,'').slice(-4));await p.locator('[data-borrow="'+car.id+'"]').click();await p.waitForFunction(id=>parkingHarness.getSceneInfo().parking.some(s=>s.vehicle_id===id&&!s.parked&&s.borrower),car.id);await p.locator('.office-feature-dialog [data-close]').click();
assert.match(await plateCard.textContent(),/借用中/);
await p.waitForFunction(({selector,x})=>{const card=document.querySelector(selector);return card?.getClientRects().length&&Math.abs(card.getBoundingClientRect().x+card.getBoundingClientRect().width/2-x)<1;},{selector:key,x:beforeBorrow.x+beforeBorrow.width/2});
await plateCard.click();await p.locator('[data-return]').first().waitFor();await p.locator('[data-return]').first().click();await p.waitForFunction(id=>parkingHarness.getSceneInfo().parking.some(s=>s.vehicle_id===id&&s.parked),car.id);await p.locator('.office-feature-dialog [data-close]').click();for(const width of [390,768,1440]){await p.setViewportSize({width,height:1000});await p.locator('[data-o-view=parking]').click();await p.waitForFunction(()=>!parkingHarness.getSceneInfo().animating);assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));if(width===390){await plateCard.waitFor();const fonts=await plateCard.evaluate(card=>[...card.querySelectorAll('strong,span')].map(el=>getComputedStyle(el).fontSize));assert.deepEqual(fonts,['9px','9px'],'mobile plate and borrower name use the same font size');}}if(engine===chromium){
 await p.setViewportSize({width:390,height:844});
 await p.locator('[data-o-view=overview]').click();
 await p.waitForFunction(()=>!parkingHarness.getSceneInfo().animating);
 const canvas=await p.locator('.o-stage canvas').boundingBox();
 const cdp=await p.context().newCDPSession(p);
 await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5});
 const touch=(type,points=[])=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([x,y],id)=>({x,y,id}))});
 const {x,y}=await p.evaluate(rect=>{
  const x=Math.round(rect.x+rect.width*.49);
  for(let y=Math.round(rect.y+rect.height*.62);y<Math.min(innerHeight-30,rect.y+rect.height-30);y+=12){
   if([-43,-27,27,43,62].every(dx=>document.elementFromPoint(x+dx,y)?.tagName==='CANVAS'))return {x,y};
  }
  throw Error('No clear canvas area for touch gestures');
 },canvas);
 const camera=()=>p.evaluate(()=>{const {position,target,lastPick}=parkingHarness.getSceneInfo();return {position,target,lastPick};});
 const distance=({position,target})=>Math.hypot(...position.map((value,index)=>value-target[index]));
 const before=await camera();
 await touch('touchStart',[[x-27,y],[x+27,y]]);
 await p.waitForTimeout(65);
 await touch('touchMove',[[x-43,y],[x+43,y]]);
 await p.waitForTimeout(100);
 await touch('touchEnd');
 const zoomed=await camera();
 assert(distance(zoomed)<distance(before)*.9,'spreading two fingers zooms in: '+JSON.stringify({before,zoomed}));
 await touch('touchStart',[[x-27,y],[x+27,y]]);
 await p.waitForTimeout(65);
 await touch('touchMove',[[x+8,y+15],[x+62,y+15]]);
 await p.waitForTimeout(100);
 await touch('touchEnd');
 const panned=await camera();
 assert(Math.hypot(...panned.target.map((value,index)=>value-zoomed.target[index]))>1,'parallel finger movement pans the view');
 assert.deepEqual(panned.lastPick,before.lastPick,'gesture release never picks a model');
 assert.equal(await p.locator('dialog[open]').count(),0);
 await cdp.detach();
}
const after=JSON.parse(fs.readFileSync(folder+'/data.json')),assignment=v=>({id:v.id,current_driver_id:v.current_driver_id,assigned_driver_names:v.assigned_driver_names,driver_history:v.driver_history,vehicle_files:v.vehicle_files});assert.deepEqual(after.vehicles.map(assignment),f.vehicles.map(assignment),'quick borrowing never changes vehicle assignment/history');assert.deepEqual(errors,[]);console.log((engine===chromium?'Edge':'WebKit')+': four outdoor bays, two windows, wall relocation, live car removal/return, prefilled quick loan and no assignment changes PASS');await browser.close();browser=null;}
}finally{await browser?.close();server.kill();await new Promise(r=>setTimeout(r,200));if(!folder.startsWith(path.join(root,'.fleet-preview')+path.sep))throw Error('Unsafe cleanup');fs.rmSync(folder,{recursive:true,force:true});}})().catch(e=>{console.error(e);process.exitCode=1;});
