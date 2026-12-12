const fs=require('fs'),path=require('path'),assert=require('assert/strict'),{spawn}=require('child_process'),{chromium,webkit}=require('playwright');
async function enterSpace(page){const entry=page.locator('[data-office-design]');await entry.waitFor({state:'attached'});if(!await entry.isVisible())await page.locator('[data-action=toggle-admin-sidebar]').first().click();await entry.click();}
(async()=>{const root=path.resolve(__dirname,'..'),folder=path.join(root,'.fleet-preview','office-ui-'+process.pid),url='http://127.0.0.1:4251',fixture=structuredClone(require('./test-local-fixture.cjs').fixture);fixture.staff_users[0].avatar_url='./assets/heycar-icon-32.png';fixture.mail_shipments=[{id:'10000000-0000-4000-8000-000000000081',contact_name:'測試收件人',address:'測試寄件地址',item_title:'測試寄件文件',created_at:new Date().toISOString()}];fixture.mail_recipients=[{id:'10000000-0000-4000-8000-000000000082',contact_name:'測試地址簿',address:'測試地址簿地址',active:true}];const today=require('./test-local-fixture.cjs').today;fixture.staff_announcements=[{id:'office-announcement',title:'首頁公告連動測試',content:'synthetic office announcement',created_at:today+'T01:00:00Z'}];fixture.staff_calendar_events=[{id:'office-event',title:'首頁行程連動測試',event_date:today,start_time:'09:00'}];fs.mkdirSync(folder,{recursive:true});fs.writeFileSync(folder+'/data.json',JSON.stringify(fixture));const child=spawn(process.execPath,['scripts/preview-fleet-workspace.cjs'],{cwd:root,env:{...process.env,FLEET_PREVIEW_PORT:'4251',FLEET_PREVIEW_DATA:folder+'/data.json',REPORTING_PREVIEW_DB:'memory',INSPECTION_PREVIEW_DB:'memory'},stdio:['ignore','pipe','pipe']});let logs='',browser;child.stderr.on('data',x=>logs+=x);try{
for(let i=0;i<150;i++){try{if((await fetch(url)).ok)break;}catch{}if(child.exitCode!==null)throw Error(logs);await new Promise(r=>setTimeout(r,100));}
for(const engine of [chromium,webkit]){browser=await engine.launch(engine===chromium?{channel:'msedge',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{headless:true});const p=await browser.newPage({viewport:{width:1440,height:960}}),errors=[],requests=[];p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>requests.push({url:r.url(),method:r.method()}));await p.route(url+'/office-3d.html',async route=>{const r=await route.fetch();await route.fulfill({response:r,body:(await r.text()).replace("    mount(document.getElementById('office3d')","    window.officeHarness=await mount(document.getElementById('office3d')")});});await p.goto(url+'/office-3d.html');await p.locator('[data-o-seat=A5]').waitFor();assert.equal(await p.locator('[data-o-seat]').count(),26);await p.waitForFunction(()=>document.querySelector('.o-stage canvas')||document.querySelector('.o-error'));const webgl=await p.locator('.o-stage canvas').count();if(webgl){await p.waitForFunction(()=>window.officeHarness?.getSceneInfo());const state=await p.evaluate(()=>window.officeHarness.getSceneInfo());assert.match(state.clock.text,/\d{2}:\d{2}/);assert.equal(state.copier.replacedCabinet,'C01');assert.deepEqual(state.copier.position,[-5.48,0,-5.78]);}if(engine===chromium){assert.equal(webgl,1,'actual Chromium WebGL render required');assert.equal(await p.locator('.o-error').count(),0);await p.waitForFunction(()=>window.officeHarness?.getSceneInfo()?.seats===26);}assert(!requests.some(r=>r.method!=='GET'),'design never writes to APIs');assert(requests.every(r=>r.url.startsWith(url)),'no CDN/textures/API egress');
await p.locator('[data-o-edit]').click();await p.locator('[data-o-person]').selectOption('design-andy');await p.locator('[data-o-angle]').fill('90');await p.locator('[data-o-coordinate=x]').fill('-2.2');await p.locator('[data-o-save]').click();assert.match(await p.locator('.o-status').innerText(),/已儲存/);await p.reload();await p.waitForFunction(()=>document.querySelector('.o-stage canvas')||document.querySelector('.o-error'));if(webgl){assert.equal((await p.evaluate(()=>window.officeHarness.getSceneInfo())).mode,'overview','assigned staff reload into overview');await p.waitForFunction(()=>[...document.querySelectorAll('.o-seat-label small')].every(badge=>badge.hidden));}await p.locator('[data-o-edit]').click();await p.locator('[data-o-seat=A4]').click();await p.locator('[data-o-person]').selectOption('design-andy');assert.match(await p.locator('.o-status').innerText(),/已安排於 A05/);assert.equal(await p.locator('[data-o-person]').inputValue(),'');await p.locator('[data-o-seat=A5]').click();await p.locator('[data-o-angle]').fill('0');await p.locator('[data-o-restore]').click();await p.locator('[data-o-save]').click();await p.locator('[data-o-edit]').click();await p.locator('[data-o-view=overview]').click();
for(const width of [320,390,768,1440]){await p.setViewportSize({width,height:960});await p.waitForTimeout(100);assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'viewport overflow '+width);assert(await p.locator('.o-stage').evaluate(e=>e.clientHeight>350));if(width===390){await p.locator('[data-o-seats]').click();assert(await p.locator('.o-sidebar').isVisible());await p.locator('[data-o-seats]').click();}if(engine===chromium&&[390,1440].includes(width)){await p.waitForTimeout(700);await p.screenshot({path:path.join(root,'.fleet-preview/office-design/office-'+width+'.png')});}}
await p.locator('[data-o-import]').click();await p.locator('[data-o-file]').setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from('{"version":1,"seats":[]}')});await p.locator('.o-status').filter({hasText:'26 席'}).waitFor();await p.locator('[data-o-mine]').click();if(webgl)await p.getByText('座位視角 · A05',{exact:true}).waitFor();if(engine===chromium){await p.waitForTimeout(800);await p.screenshot({path:path.join(root,'.fleet-preview/office-design/office-seat.png')});}
// Walls use the same feed and have keyboard-accessible hotspots.
await p.locator('[data-o-view=overview]').click();await p.waitForTimeout(700);
await p.locator('[data-o-feature=calendar]').press('Enter');await p.getByRole('dialog',{name:'亞菲得行事曆'}).waitFor();assert((await p.locator('.o-feature-body').innerText()).includes('團隊會議'));await p.locator('[data-of-month="1"]').click();await p.locator('[data-of-month="-1"]').click();await p.locator('.o-feature-dialog [data-of-close]').first().click();
await p.locator('[data-o-feature=announcements]').press('Enter');await p.locator('.o-notice summary').click();assert((await p.locator('.o-feature-body').innerText()).includes('現有內部公告'));await p.locator('.o-feature-dialog [data-of-close]').first().click();
await p.locator('[data-o-seat=E1]').click();await p.locator('[data-o-desk=notes]').click();assert.equal(await p.locator('[data-of-note]').count(),0,'other seat cannot expose personal notes');await p.locator('.o-feature-dialog [data-of-close]').first().click();
if(webgl){
 if((await p.locator('[data-o-edit]').getAttribute('aria-pressed'))!=='true')await p.locator('[data-o-edit]').click();
 await p.locator('[data-o-view=fuzhong]').click();
 await p.waitForFunction(()=>window.officeHarness.getSceneInfo().mode==='fuzhong'&&!window.officeHarness.getSceneInfo().animating);
 assert.equal((await p.evaluate(()=>window.officeHarness.getSceneInfo())).fuzhongFootprint.length,5);
 await p.locator('[data-o-seat=E1]').click();
 const occupant=await p.locator('[data-o-person]').inputValue();
 assert(occupant);await p.locator('[data-o-person]').selectOption('');
 await p.locator('[data-o-seat=F1]').click();
 await p.locator('[data-o-person]').selectOption(occupant);
 assert.deepEqual((await p.evaluate(()=>window.officeHarness.getSceneInfo())).laptops,['F1']);
 await p.locator('[data-o-person]').selectOption('');
 assert.deepEqual((await p.evaluate(()=>window.officeHarness.getSceneInfo())).laptops,[]);
 await p.locator('[data-o-view=dayuan]').click();
 await p.waitForFunction(()=>window.officeHarness.getSceneInfo().mode==='dayuan'&&!window.officeHarness.getSceneInfo().animating);
 for(const id of ['G1','G2']){
  await p.locator('[data-o-seat='+id+']').click();
  await p.locator('[data-o-person]').selectOption(occupant);
  const occupied=await p.evaluate(()=>window.officeHarness.getSceneInfo());
  assert(occupied.figures.includes(id));
  assert(occupied.laptops.includes(id));
  await p.locator('[data-o-look]').click();
  await p.waitForFunction(()=>window.officeHarness.getSceneInfo().mode==='seat'&&!window.officeHarness.getSceneInfo().animating);
  assert((await p.evaluate(()=>window.officeHarness.getSceneInfo())).dayuan.visible,'own reception view keeps Dayuan room visible');
  await p.locator('[data-o-person]').selectOption('');
  await p.locator('[data-o-view=dayuan]').click();
 }
 await p.locator('[data-o-seat=E1]').click();await p.locator('[data-o-person]').selectOption(occupant);
 await p.locator('[data-o-view=overview]').click();
}
await p.locator('[data-o-seat=A5]').click();await p.locator('[data-o-desk=notes]').click();await p.locator('[data-of-note]').fill('local-only note');await p.locator('[data-of-note-save]').click();assert.match(await p.locator('[data-of-message]').innerText(),/已儲存/);await p.locator('.o-feature-dialog [data-of-close]').first().click();await p.locator('[data-o-desk=notes]').click();assert.equal(await p.locator('[data-of-note]').inputValue(),'local-only note');await p.locator('.o-feature-dialog [data-of-close]').first().click();
if(webgl){
 await p.locator('[data-o-my-desk]').click();
 const drawer=p.getByRole('dialog',{name:/桌面抽屜/});
 assert.equal(await drawer.locator('[data-desk-operation=toy][data-item]:not([data-item=""])').count(),6);
 assert.equal(await drawer.locator('[data-desk-operation=plant][data-item]:not([data-item=""])').count(),4);
 assert((await p.evaluate(()=>officeHarness.getSceneInfo().desks.find(row=>row.id==='A5'))).drawerOpen);
 await drawer.getByRole('button',{name:'歪牙怪',exact:true}).click();
 await drawer.getByRole('button',{name:'月光抱抱貓',exact:true}).click();
 await drawer.getByRole('button',{name:'小雛菊',exact:true}).click();
 await drawer.getByText('今天已澆水',{exact:true}).waitFor();
 await drawer.getByRole('button',{name:'小金魚',exact:true}).click();
 await drawer.getByRole('button',{name:'餵魚',exact:true}).click();
 await drawer.getByText('今天已餵食',{exact:true}).waitFor();
 await drawer.getByRole('button',{name:'調整擺放位置',exact:true}).click();
 const oldX=await p.evaluate(()=>officeHarness.getSceneInfo().desks.find(d=>d.id==='A5').positions.fish.x);
 await drawer.locator('[data-desk-marker=fish]').press('ArrowLeft');
 await drawer.getByRole('button',{name:'儲存位置',exact:true}).click();
 await drawer.getByText('已儲存位置',{exact:true}).waitFor();
 assert.equal(await p.evaluate(()=>officeHarness.getSceneInfo().desks.find(d=>d.id==='A5').positions.fish.x),oldX-.025);

 assert(await p.evaluate(()=>{const desk=officeHarness.getSceneInfo().desks.find(row=>row.id==='A5');return desk.toy==='moon-cat'&&desk.plant==='daisy'&&desk.health==='fresh'&&desk.drawerOpen;}));
 await drawer.getByRole('button',{name:'完成',exact:true}).click();
 await p.waitForFunction(()=>!officeHarness.getSceneInfo().desks.find(row=>row.id==='A5').drawerOpen);
 await p.locator('[data-o-view=plan]').click();await p.waitForFunction(()=>!window.officeHarness.getSceneInfo().animating);await p.locator('[data-o-avatar-seat=A5] small').waitFor({timeout:5000});let state=await p.evaluate(()=>window.officeHarness.getSceneInfo());const lamp=state.deskTargets.find(t=>t.id==='A5'&&t.action==='lamp'),rect=await p.locator('.o-stage canvas').boundingBox();assert.deepEqual(state.lamps.find(l=>l.id==='A5'),{id:'A5',on:true,litShade:true,litDesk:true});
await p.mouse.click(rect.x+lamp.x,rect.y+lamp.y);
assert.deepEqual((await p.evaluate(()=>window.officeHarness.getSceneInfo())).lamps.find(l=>l.id==='A5'),{id:'A5',on:false,litShade:false,litDesk:false},'click actual lamp mesh to switch off both the shade and desk glow');
await p.reload();
await p.waitForFunction(()=>window.officeHarness?.getSceneInfo());
let lamps=await p.evaluate(()=>window.officeHarness.getSceneInfo().lamps);
assert.deepEqual(lamps.find(l=>l.id==='A5'),{id:'A5',on:false,litShade:false,litDesk:false});
assert(lamps.find(l=>l.id==='A4').on,'other desks keep their own lamp state');
assert.equal(await p.evaluate(()=>officeHarness.getSceneInfo().desks.find(row=>row.id==='A5').toy),'moon-cat','desktop decoration survives reload');
await p.locator('[data-o-seat=A5]').click();
await p.locator('[data-o-desk=lamp]').click();
assert.deepEqual((await p.evaluate(()=>window.officeHarness.getSceneInfo())).lamps.find(l=>l.id==='A5'),{id:'A5',on:true,litShade:true,litDesk:true});
await p.locator('[data-o-view=plan]').click();
await p.waitForFunction(()=>!window.officeHarness.getSceneInfo().animating);
state=await p.evaluate(()=>window.officeHarness.getSceneInfo());const phone=state.deskTargets.find(t=>t.id==='A5'&&t.action==='phone');await p.mouse.click(rect.x+phone.x,rect.y+phone.y);await p.getByRole('dialog',{name:'撥給同事'}).waitFor({timeout:6000});assert.equal(await p.locator('[data-of-person]').count(),2);await p.locator('.o-feature-dialog [data-of-close]').first().click();
await p.mouse.move(rect.x+rect.width*.5,rect.y+rect.height*.5);await p.mouse.down();await p.mouse.move(rect.x+rect.width*.5,rect.y+rect.height*.95,{steps:10});await p.mouse.up();state=await p.evaluate(()=>window.officeHarness.getSceneInfo());assert(state.position[1]>=.35);assert.equal(state.ceiling,false,'overview ceiling never covers seats');assert.equal(state.chairs.length,26,'one chair for each seat');assert.deepEqual(state.figures,await p.evaluate(()=>window.officeHarness.getLayout().seats.filter(seat=>seat.person_id).map(seat=>seat.id)),'only assigned seats have a person');assert.equal(new Set(state.chairs.map(c=>c.id)).size,26);for(let i=0;i<state.chairs.length;i++)for(let j=i+1;j<state.chairs.length;j++){const a=state.chairs[i].position,b=state.chairs[j].position;assert(Math.hypot(a[0]-b[0],a[2]-b[2])>.5,'chairs do not overlap');}await p.locator('[data-o-view=overview]').click();await p.waitForTimeout(700);}
await p.locator('[data-o-light]').selectOption('warm');await p.locator('[data-o-light]').selectOption('day');
assert.deepEqual(errors,[]);await p.addInitScript(()=>{if(location.pathname==='/'&&!localStorage.getItem('afide-view-state'))localStorage.setItem('afide-view-state',JSON.stringify({type:'admin',adminView:'home'}));});await p.route('**/assets/office-3d.mjs?v=20261212-spaceperf2',async route=>{
 const response=await route.fetch();
 await route.fulfill({response,body:(await response.text()).replace('return {dispose,close,refreshParking,','return window.officeAppHarness={dispose,close,refreshParking,')});
 });
await p.goto(url+'/?review=admin');await p.locator('[data-office-design]').waitFor({state:'attached'});assert(await p.locator('[data-office-design]').evaluate(e=>e.nextElementSibling?.dataset.adminView==='home'),'Space sits immediately above sidebar Home');assert.equal(await p.locator('.staff-welcome [data-office-design]').count(),0);assert(!requests.slice(requests.findLastIndex(r=>r.url===url+'/?review=admin')).some(r=>r.url.includes('office-three')),'homepage does not preload renderer');await enterSpace(p);await p.locator('#officeSpacePage .o-stage canvas,#officeSpacePage .o-error').waitFor();assert.equal(await p.locator('dialog.office3d-dialog').count(),0,'office uses normal workspace, no fullscreen modal');assert(await p.locator('#adminSidebar').isVisible());await p.locator('[data-o-feature=calendar]').press('Enter');assert((await p.locator('.o-feature-body').innerText()).includes('首頁行程連動測試'));await p.locator('[data-of-source]').click();await p.locator('#officeSpacePage').waitFor({state:'detached'});
await enterSpace(p);
await p.waitForFunction(()=>window.officeAppHarness?.getSceneInfo());
await p.locator('[data-o-seat=A5]').click();
await p.locator('[data-o-desk=lamp]').click();
assert.equal(await p.evaluate(()=>officeAppHarness.getSceneInfo().lamps.find(l=>l.id==='A5').on),false);
await p.locator('[data-admin-view=home]').first().evaluate(element=>element.click());
await p.locator('#officeSpacePage').waitFor({state:'detached'});
await p.evaluate(()=>{window.officeAppHarness=null;});
await enterSpace(p);
await p.waitForFunction(()=>window.officeAppHarness?.getSceneInfo());
assert.deepEqual(await p.evaluate(()=>officeAppHarness.getSceneInfo().lamps.find(l=>l.id==='A5')),{id:'A5',on:false,litShade:false,litDesk:false});
await p.locator('[data-o-feature=announcements]').press('Enter');assert((await p.locator('.o-feature-body').innerText()).includes('首頁公告連動測試'));await p.locator('.o-feature-dialog [data-of-close]').first().click();
await p.locator('[data-o-feature=mailTray]').evaluate(el=>el.click());
const tray=p.getByRole('dialog',{name:'送件托盤'});
await tray.locator('[data-office-mail-tab=pending][aria-pressed=true]').waitFor();
await tray.locator('[data-office-mail-close]').click();
await p.locator('[data-o-feature=keys]').evaluate(el=>el.click());
await p.getByRole('dialog',{name:'公務車鑰匙櫃'}).getByRole('button',{name:'關閉',exact:true}).click();
await p.locator('[data-o-edit]').click();await p.locator('[data-o-seat=E1]').click();await p.locator('[data-o-angle]').fill(engine===chromium?'15':'30');await p.locator('[data-o-person]').selectOption(fixture.staff_users[0].id);await p.evaluate(()=>window.testOfficeCanvas=document.querySelector('#officeSpacePage canvas'));await p.locator('[data-action=toggle-admin-sidebar]').first().click();assert(await p.evaluate(()=>window.testOfficeCanvas===document.querySelector('#officeSpacePage canvas')),'sidebar toggle keeps canvas and draft');assert.equal(await p.locator('[data-o-person]').inputValue(),fixture.staff_users[0].id);await p.locator('[data-action=toggle-admin-sidebar]').first().click();await p.locator('[data-o-save]').click();await p.locator('.o-status').filter({hasText:'已更新共用座位表'}).waitFor();const second=await browser.newPage({viewport:{width:1440,height:960}});await second.route(url+'/__preview_api',async route=>{if(route.request().postDataJSON()?.action!=='office_space_load')return route.continue();const response=await route.fetch();const data=await response.json();await route.fulfill({response,json:{...data,can_edit:false}});});await second.goto(url+'/?review=admin');await second.locator('#officeSpacePage canvas,.o-error').waitFor();assert.equal(await second.locator('[data-office-design] .nav-label').innerText(),'空間');await enterSpace(second);await second.locator('.o-stage canvas,.o-error').waitFor();assert.equal(await second.locator('[data-o-edit]').count(),0);assert.equal(await second.locator('[data-o-export]').count(),0);assert.equal(await second.locator('.o-sidebar').isVisible(),false);assert.equal(await second.locator('.o-head').isVisible(),false);assert(await second.locator('.o-stage').evaluate(e=>Math.abs(e.clientHeight-document.getElementById('officeSpacePage').clientHeight)<2),'floating controls leave full stage height');assert.equal(await second.locator('[data-o-seats]').count(),0);assert(await second.locator('.o-stage').evaluate(e=>e.clientWidth>=document.getElementById('officeSpacePage').clientWidth-2),'viewer gets full-width office');assert((await second.locator('[data-o-seat=E1]').innerText()).includes(fixture.staff_users[0].name));assert.equal(await second.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('heycar-office-design-v1')).length),0,'shared layout never falls back to per-browser draft');await second.close();await p.locator('[data-o-edit]').click();await p.locator('[data-o-view=plan]').click();const avatar=p.locator('[data-o-avatar-seat=E1] img');await avatar.waitFor({state:'attached'});await avatar.evaluate(img=>img.complete?Promise.resolve():new Promise(r=>img.onload=r));assert(await avatar.evaluate(img=>img.naturalWidth>0));assert.equal(await p.locator('[data-o-avatar-seat=E1] small').innerText(),fixture.staff_users[0].name);
await p.locator('[data-o-feature=board]').press('Enter');await p.locator('#officeSpacePage').waitFor({state:'detached'});await p.locator('#boardManagementRoot').waitFor();await enterSpace(p);await p.locator('#officeSpacePage canvas').waitFor();await p.locator('[data-o-edit]').click();await p.locator('[data-o-angle]').fill('45');await p.evaluate(()=>window.testPhoneCanvas=document.querySelector('#officeSpacePage canvas'));await p.locator('[data-o-desk=phone]').click();await p.locator('[data-of-person="'+fixture.staff_users[0].id+'"]').click();await p.locator('#adminChatForm').waitFor();assert.equal(await p.locator('#officeSpacePage canvas').count(),1,'phone keeps office scene');assert(await p.evaluate(()=>window.testPhoneCanvas===document.querySelector('#officeSpacePage canvas')));assert.equal(await p.locator('[data-o-angle]').inputValue(),'45','phone retains unsaved seat draft');await p.locator('[data-o-my-status]').click();
await p.locator('[data-of-status=busy]').click();
await p.locator('[data-of-status=busy][aria-pressed=true]').waitFor();
await p.locator('.o-feature-dialog [data-of-close]').first().click();
await p.route(url+'/__preview_api',route=>route.request().postDataJSON()?.action==='mail_print_list'?route.fulfill({json:{stations:[{active:true,last_seen_at:new Date().toISOString()}],jobs:[{status:'queued'}]}}):route.continue());
await p.locator('[data-o-feature=printer]').press('Enter');await p.getByRole('dialog',{name:'寄信管理',exact:true}).waitFor();await p.locator('.office-mail-row').waitFor();await p.locator('[data-office-print-health]').filter({hasText:'1／1 在線'}).waitFor();assert.equal(await p.locator('.office-mail-row').count(),1);await p.locator('[data-office-mail-search]').fill('不存在');assert.equal(await p.locator('.office-mail-row').count(),0);await p.locator('[data-office-mail-search]').fill('測試');await p.locator('[data-office-mail-tab=recipients]').click();assert((await p.locator('.office-mail-row').innerText()).includes('測試地址簿'));await p.locator('[data-office-mail-tab=shipments]').click();await p.evaluate(()=>{window.open=()=>({document:{open(){},write(s){window.testMailHTML=s;},close(){}}});});await p.locator('[data-office-mail-print=label]').click();await p.waitForFunction(()=>window.testMailHTML?.includes('測試收件人'));assert(await p.evaluate(()=>window.testPhoneCanvas===document.querySelector('#officeSpacePage canvas')),'print chooser keeps office');await p.locator('[data-office-mail-close]').click();assert.deepEqual(errors,[]);console.log((engine===chromium?'Edge':'WebKit')+': WebGL='+!!webgl+', local seat save/reload/own view, duplicate guard, import rejection, four widths, local home entry and cleanup PASS');await browser.close();browser=null;
}
}finally{if(browser)await browser.close();child.kill();await new Promise(r=>setTimeout(r,300));if(!folder.startsWith(path.join(root,'.fleet-preview')+path.sep))throw Error('Unsafe cleanup');fs.rmSync(folder,{recursive:true,force:true});}})().catch(e=>{console.error(e);process.exitCode=1;});
