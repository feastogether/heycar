const fs=require('fs'),path=require('path'),assert=require('assert/strict'),{spawn}=require('child_process'),{chromium,webkit}=require('playwright'),{fixture:source}=require('./test-local-fixture.cjs');
(async()=>{const root=path.resolve(__dirname,'..'),folder=path.join(root,'.fleet-preview','live-search-'+process.pid),port=4220,url='http://127.0.0.1:'+port;Object.assign(source.vehicles[0],{fuel_type:'95',lease_status:'租賃',insurance_company:'測試保險',roadside_assistance_phone:'0800123456',compulsory_insurance_expiry:'2030-05-13',voluntary_insurance_expiry:'2030-07-23',next_inspection_date:'2030-09-25'});
source.drivers[0].line_user_id='fixture-line-id';
fs.mkdirSync(folder,{recursive:true});const file=path.join(folder,'fixture.json');fs.writeFileSync(file,JSON.stringify(source));const child=spawn(process.execPath,['scripts/preview-fleet-workspace.cjs'],{cwd:root,env:{...process.env,FLEET_PREVIEW_PORT:String(port),FLEET_PREVIEW_DATA:file,REPORTING_PREVIEW_DB:'memory'},stdio:'ignore'});let browser;try{for(let i=0;i<150;i++){try{if((await fetch(url)).ok)break;}catch{}await new Promise(r=>setTimeout(r,100));}for(const engine of [chromium,webkit]){browser=await engine.launch(engine===chromium?{channel:'msedge',headless:true}:{headless:true});const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));let roadRequests=0;
await page.route('**/__preview_api',route=>{
 if(route.request().postDataJSON()?.action!=='office_moving_vehicles')return route.continue();
 roadRequests++;
 return route.fulfill({json:{configured:true,drivers:[{name:'小明'}]}});
});
await page.goto(url+'/?review=admin');await page.locator('[data-admin-view=drivers]').evaluate(el=>el.click());let input=page.locator('#driverSearchForm [name=search]');await input.waitFor();await input.fill('測試司機一');await page.waitForTimeout(350);assert.equal(await page.locator('[data-modal=driver][data-id]').count(),1);assert(await input.evaluate(el=>document.activeElement===el&&el.selectionStart===el.value.length),'focus and caret survive');await input.fill('');await page.waitForTimeout(350);assert.equal(await page.locator('[data-modal=driver][data-id]').count(),3);await input.evaluate(el=>{el.dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true}));el.value='測試司機二';el.dispatchEvent(new InputEvent('input',{bubbles:true,isComposing:true}));});await page.waitForTimeout(300);assert.equal(await page.locator('[data-modal=driver][data-id]').count(),3,'IME composition not interrupted');await input.evaluate(el=>el.dispatchEvent(new CompositionEvent('compositionend',{bubbles:true})));await page.waitForTimeout(350);assert.equal(await page.locator('[data-modal=driver][data-id]').count(),1);await page.locator('[data-admin-view=vehicles]').evaluate(el=>el.click());input=page.locator('#vehicleSearchForm [name=plate]');await input.waitFor();await page.evaluate(()=>{document.addEventListener('input',event=>{window.originalVehicleSearch=event.target;},{once:true,capture:true});});await input.fill('3203');await page.waitForFunction(()=>document.querySelectorAll('[data-modal=vehicle][data-id]').length===1);assert.deepEqual(await input.evaluate(el=>({same:el===window.originalVehicleSearch,focused:document.activeElement===el,value:el.value})),{same:true,focused:true,value:'3203'},'vehicle search keeps the original focused input');await input.fill('RFS-');await page.waitForFunction(()=>document.querySelectorAll('[data-modal=vehicle][data-id]').length===2);await page.locator('#vehicleSearchForm [name=dealer]').selectOption(source.dealers[1].id);await page.waitForTimeout(100);assert.equal(await page.locator('[data-modal=vehicle][data-id]').count(),0,'dropdown and live query combine');assert.deepEqual(errors,[]);
await page.setViewportSize({width:320,height:740});
await page.locator('[data-action=clear-vehicle-search]').click();
const toolbar=page.locator('#vehicleSearchForm');
const withinViewport=el=>[...el.querySelectorAll('input:not([type=hidden]),select,button')].filter(control=>control.getClientRects().length).every(control=>{
 const {left,right}=control.getBoundingClientRect();
 return left>=0&&right<=innerWidth+1;
});
assert(await toolbar.evaluate(withinViewport),'all vehicle filters and buttons are visible');
const vehicle=page.locator('.vehicle-mobile-card').first();
await vehicle.waitFor();
assert.deepEqual(await vehicle.locator('.vehicle-mobile-facts dt').allTextContents(),['油品','租賃狀態','強制險到期','任意險到期','下次定檢','保險公司','道路救援']);
for(const value of ['2030-05-13','測試保險','0800123456'])assert((await vehicle.innerText()).includes(value));
await page.locator('[data-vehicle-view=visual]').click();
assert((await vehicle.locator('.vehicle-art').boundingBox()).height<=73,'vehicle art is compact');
await vehicle.locator('[data-modal=vehicle]').click();
const editor=page.locator('.vehicle-editor-modal');
await editor.waitFor();
for(const width of [320,375,414]){
 await page.setViewportSize({width,height:780});
 assert(await editor.evaluate(el=>{
  const body=el.querySelector('.modal-form-body'),box=body.getBoundingClientRect();
  const inputs=[...body.querySelectorAll('input[type=date],input[data-driver-history-search],input[name=driver_history_notes],select')];
  const rects=inputs.filter(control=>control.getClientRects().length>0).map(control=>control.getBoundingClientRect());
  return el.getBoundingClientRect().width<=innerWidth&&body.scrollWidth<=body.clientWidth+1&&rects.every(rect=>rect.left>=box.left-1&&rect.right<=box.right+1)
   &&rects.every((a,i)=>rects.slice(i+1).every(b=>Math.min(a.right,b.right)-Math.max(a.left,b.left)<1||Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)<1));
 }),'vehicle editor fields fit without overlap at '+width);
 assert.equal(await editor.locator('[name=plate_no]').evaluate(el=>getComputedStyle(el).fontSize),'16px');
 assert.equal(await editor.locator('[name=compulsory_insurance_expiry]').inputValue(),'2030-05-13','native date shows stored value');
}
const history=editor.locator('[data-vehicle-driver-row]').first();
assert(await history.locator('[data-driver-history-suggestions]').isHidden());
await history.locator('[data-driver-history-search]').fill('測試');
const suggestions=history.locator('[data-driver-history-suggestions]');
await suggestions.waitFor();
assert(await suggestions.evaluate(el=>el.getBoundingClientRect().bottom<=el.closest('[data-vehicle-driver-row]').querySelector('[name=driver_history_notes]').getBoundingClientRect().top),'search suggestions keep notes unobstructed');
await editor.locator('[name=notes]').scrollIntoViewIfNeeded();
assert(await editor.locator('[name=notes]').isVisible());
await editor.locator('[data-close-modal]').click();
await page.locator('[data-vehicle-view=list]').click();
await page.locator('[data-admin-view=drivers]').evaluate(el=>el.click());
await page.locator('#driverSearchForm').waitFor();
await page.locator('[data-action=clear-driver-search]').click();
await page.locator('.driver-management-row').filter({hasText:'測試司機一'}).first().waitFor();
for(const width of [320,375,414]){
 await page.setViewportSize({width,height:780});
 assert(await page.locator('#driverSearchForm').evaluate(withinViewport),'driver toolbar fits '+width);
 assert(await page.locator('.driver-filter-bar').evaluate(withinViewport),'all status filters visible '+width);
 const row=page.locator('.driver-management-row').filter({hasText:'測試司機一'}).first();
 assert.equal(await row.locator('.driver-row-facts dt').count(),7);
 assert(await row.locator('.driver-row-facts').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length===2));
 assert(await row.locator('.driver-row-actions').evaluate(withinViewport),'driver controls fit '+width);
 assert(await row.locator('[data-line-test]').isVisible(),'bound-driver LINE action still visible');
}
await page.locator('.driver-management-row').filter({hasText:'測試司機一'}).first().locator('[data-modal=driver]').click();
const driverEditor=page.locator('.driver-editor-modal');
await driverEditor.waitFor();
assert((await driverEditor.locator('.modal-form-body label').count())>=34,'full original driver field list remains');
assert.equal(await driverEditor.locator('.driver-file-grid input[type=file]').count(),7,'all document inputs retained');
for(const width of [320,375,414]){
 await page.setViewportSize({width,height:780});
 const measured=await driverEditor.evaluate(el=>{
  const body=el.querySelector('.modal-form-body'),bounds=body.getBoundingClientRect();
  const inputs=[...body.querySelectorAll('input[type=date],input[type=file],select,textarea')];
  const buttons=[...el.querySelectorAll('.modal-actions button')].map(e=>e.getBoundingClientRect());
  const overflow=inputs.filter(input=>input.getClientRects().length).filter(input=>{const r=input.getBoundingClientRect();return r.left<bounds.left-1||r.right>bounds.right+1;}).map(input=>input.name||input.dataset.documentLabel||input.type);
  return {overlap:body.scrollWidth>body.clientWidth+1,overflow,footer:Math.abs(buttons[0].top-buttons[1].top)<1&&buttons[0].right<=buttons[1].left&&buttons[1].right<=innerWidth};
 });
 assert.deepEqual(measured,{overlap:false,overflow:[],footer:true},'driver editor fields and footer fit '+width);
}
await driverEditor.locator('[name=notes]').scrollIntoViewIfNeeded();
assert(await driverEditor.locator('[name=notes]').isVisible());
await driverEditor.locator('[data-close-modal]').click();
await page.locator('[data-admin-view=officeSpace]').evaluate(el=>el.click());
await page.locator('.o-road-driver').getByText('小明').waitFor();
const requestsAfterEntry=roadRequests;
await page.locator('[data-admin-view=vehicles]').evaluate(el=>el.click());
await page.locator('#vehicleSearchForm').waitFor();
await page.locator('[data-admin-view=officeSpace]').evaluate(el=>el.click());
await page.locator('.o-road-driver').getByText('小明').waitFor({state:'attached'});
assert.equal(roadRequests,requestsAfterEntry,'re-entering Space immediately reuses the cached summary');
const driver=await browser.newPage({viewport:{width:320,height:844}}),follows=[];driver.on('pageerror',e=>errors.push(e.message));await driver.route('**/api/preview*',route=>route.fulfill({json:{flights:new URL(route.request().url()).searchParams.get('direction')==='arrival'?[{flightNo:'CI123',airline:'測試航空',sourceType:'taoyuan',scheduledTime:new Date().toISOString(),direction:'arrival'}]:[]}}));await driver.route('**/api/flight-board',async route=>{follows.push(route.request().postDataJSON());await new Promise(r=>setTimeout(r,200));await route.fulfill({json:{ok:true}});});await driver.route('https://api.open-meteo.com/**',route=>route.fulfill({json:{current:{temperature_2m:23,weather_code:1,wind_speed_10m:4}}}));
let gpsClicks=0;
await driver.route('**/__preview_api',route=>{
 const request=route.request().postDataJSON();
 if(request?.action!=='driver_vehicle_location')return route.fallback();
 gpsClicks++;
 assert.equal(Object.keys(request).sort().join(','),'action,vehicle_id');
 return route.fulfill({json:{location:{lat:24.16,lng:120.67,address:'測試定位地址',recorded_at:'2026-12-13T02:00:00Z',stale:true}}});
});
await driver.goto(url+'/?review=driver');
await driver.locator('.is-driver-session #airportWeather').getByText('23°C 多雲').waitFor();
assert.equal(await driver.locator('.topbar-driver-name').count(),0);
assert(await driver.locator('[data-own-avatar] .avatar-placeholder').isVisible());
await driver.locator('[data-view=myVehicle]').click();
const gps=driver.locator('[data-driver-vehicle-location]').first();
await gps.waitFor();
assert.equal(gpsClicks,0,'opening My Vehicle does not fetch location');
await gps.click();
await driver.getByText('測試定位地址').waitFor();
assert.equal(gpsClicks,1);
assert.match(await driver.locator('[data-driver-location-result]').first().textContent(),/定位待更新/);
assert.match(await driver.getByRole('link',{name:'在地圖查看'}).getAttribute('href'),/24\.16%2C120\.67/);
await gps.click();
await driver.getByText('測試定位地址').waitFor();
assert.equal(gpsClicks,2);
assert(await driver.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'location card fits at 320px');
await driver.locator('[data-view=home]').first().click();
for(const key of ['maintenance','messagesCenter','driverHelper','emergency']){
 await driver.locator('[data-view='+key+']').click();
 assert(await driver.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),key+' fits a 320px viewport');
 await driver.locator('[data-view=home]').first().click();
}await driver.locator('[data-view=flights]').click();await driver.locator('[name=flight]').fill('CI123');await driver.locator('#flightSearchForm [type=submit]').click();await driver.locator('[data-announce-driver=false]').waitFor();assert.equal(await driver.locator('[data-flight-follow]').count(),2);await driver.locator('[data-announce-driver=false]').click();assert(await driver.locator('[data-announce-driver=true]').isDisabled());await driver.locator('[data-dialog-confirm]').click();assert.equal(follows[0].announce_driver,false);assert.equal(await driver.locator('[data-announce-driver=false]').getAttribute('aria-pressed'),'true');await driver.locator('[data-announce-driver=true]').click();await driver.locator('[data-dialog-confirm]').click();assert.equal(follows[1].announce_driver,true);assert(await driver.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'flight choices fit 320px');assert.deepEqual(errors,[]);await browser.close();browser=null;}console.log('PASS: Edge/WebKit live driver and vehicle filtering, clearing, unchanged IME input, full mobile vehicle and driver facts, search and actions at all widths, no vehicle editor overlaps, driver weather and page widths, and office highway cache');}finally{await browser?.close();child.kill();await new Promise(r=>child.exitCode!==null?r():child.once('exit',r));if(!path.resolve(folder).startsWith(path.join(root,'.fleet-preview')+path.sep))throw Error('Unsafe cleanup');fs.rmSync(folder,{recursive:true,force:true});}})().catch(e=>{console.error(e);process.exitCode=1;});