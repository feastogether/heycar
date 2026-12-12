import {deskDay,openDeskDrawer,plantHealth,fishHealth} from './office-desk.mjs?v=20261213-stacker1';

const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const availabilityLabels={available:'可聯絡',busy:'忙碌',away:'暫離'};
const clone=v=>JSON.parse(JSON.stringify(v));
const icons={refresh:'M20 7v5h-5M4 17v-5h5M6 7a7 7 0 0 1 12-1l2 6M4 12l2 6a7 7 0 0 0 12-1',overview:'M3 9 12 4l9 5-9 5-9-5Zm0 5 9 5 9-5',plan:'M4 4h16v16H4Zm8 0v16M4 12h16',seat:'M7 4h10v9H7Zm-2 9h14v5H5Zm2 5v3m10-3v3',edit:'m4 16 11-11 4 4L8 20H4v-4Zm9-9 4 4',save:'M5 3h12l4 4v14H3V3h2Zm2 0v7h10V3M7 21v-7h10v7',close:'m6 6 12 12M6 18 18 6',plus:'M12 5v14M5 12h14',minus:'M5 12h14',list:'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01'};
const icon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[k]+'"/></svg>';
const layoutVersion=6;
const layoutSeatCounts={1:18,2:20,3:20,4:20,5:24,6:26};
const firstZoneVersion={E:2,F:5,G:6};
const officeZones=[['A','前排工作區'],['B','中間工作區'],['C','後排工作區'],['D','側邊工作區'],['E','主管辦公室'],['F','府中辦公室'],['G','大園櫃台']];
function seatBounds(seat){
 if(seat.zone==='G'){
  const front=seat.id==='G1';
  return {minX:-2.8,maxX:-2.15,minZ:front?-2.55:-1.17,maxZ:front?-1.95:-.57};
 }
 if(seat.zone==='F'){
  const left=seat.id==='F1'||seat.id==='F2',rear=seat.id==='F1'||seat.id==='F3';
  return {minX:left?8.95:12.3,maxX:left?9.55:13.0,minZ:rear?-1.25:.65,maxZ:rear?-.65:1.25};
 }
 return {minX:seat.zone==='E'?4.2:-4.8,maxX:seat.zone==='E'?4.9:3,minZ:-5.3,maxZ:5.3};
}
export function initialSeats(){
 const list=[];for(const [zone,z,cols]of [['A',3.6,3],['B',0,2],['C',-3.6,3]])for(let row=0;row<2;row++)for(let col=0;col<cols;col++){const n=row*cols+col+1;list.push({id:zone+n,code:zone+String(n).padStart(2,'0'),zone,x:-3.9+col*1.68,z:z+(row===0?-.47:.47),angle:row===0?180:0,person_id:'',name:zone==='A'&&n===5?'Andy（位置參考）':''});}
 for(let n=1;n<=2;n++)list.push({id:'D'+n,code:'D0'+n,zone:'D',x:1.55,z:n===1?-1.35:.2,angle:90,person_id:'',name:''});
 for(let n=1;n<=2;n++)list.push({id:'E'+n,code:'E0'+n,zone:'E',x:4.65,z:n===1?-1.55:1.55,angle:n===1?0:180,person_id:'',name:''});
 for(const [i,x,z,angle] of [[1,9.3,-.95,90],[2,9.3,.95,90],[3,12.65,-.95,-90],[4,12.65,.95,-90]]){
  list.push({id:'F'+i,code:'F0'+i,zone:'F',x,z,angle,person_id:'',name:''});
 }
 for(const [i,z] of [[1,-2.25],[2,-.87]]){
  list.push({id:'G'+i,code:'G0'+i,zone:'G',x:-2.60,z,angle:-90,person_id:'',name:''});
 }
 return list;
}
export function safeAvatarURL(value){const url=String(value||'');return /^https?:\/\//i.test(url)||url.startsWith('./assets/')||(url.startsWith('/')&&!url.startsWith('//'))||/^data:image\/(png|jpeg|webp);base64,/i.test(url)?url:'';}
export function validateLayout(value,people){
 const size=layoutSeatCounts[value?.version];
 if(!Number.isInteger(value?.version)||!size||!Array.isArray(value.seats)||value.seats.length!==size)throw Error('配置檔須包含完整 26 席，亦可匯入舊版 18、20 或 24 席。');
 const base=initialSeats(),incoming=new Map(),assigned=new Set(),personMap=new Map(people.map(p=>[p.id,p]));
 for(const seat of value.seats){
  const original=base.find(item=>item.id===seat?.id);
  if(!original||incoming.has(seat.id)||value.version<(firstZoneVersion[original.zone]??1))throw Error('座位編號不完整。');
  incoming.set(seat.id,seat);
 }
 return base.map(original=>{const s=incoming.get(original.id);if(!s&&value.version<(firstZoneVersion[original.zone]??1))return original;if(!s)throw Error('座位編號不完整。');for(const key of ['x','z','angle'])if(typeof s[key]!=='number'||!Number.isFinite(s[key]))throw Error('座位位置不正確。');let x=s.x,z=s.z,angle=s.angle;if(value.version<3){if(original.zone==='D'&&Math.abs(x-2.2)<.001)x=1.55;if(original.zone==='E'&&Math.abs(x-5.13)<.001)x=4.65;if(original.zone==='E'&&angle===0)angle=90;}if(value.version<4&&original.zone==='E'&&Math.abs(z-(original.id==='E1'?-3.12:3.12))<.001&&angle===90){z=original.id==='E1'?-1.55:1.55;angle=original.id==='E1'?0:180;}const bounds=seatBounds(original);if(x<bounds.minX||x>bounds.maxX||z<bounds.minZ||z>bounds.maxZ||s.angle< -180||s.angle>180)throw Error('座位位置超出辦公區。');const person=personMap.get(s.person_id);if(s.person_id&&!person)throw Error('配置含不在目前員工清單的人員，請重新指定。');if(person&&assigned.has(person.id))throw Error('同一位員工不能占用兩個座位。');if(person)assigned.add(person.id);return {...original,x,z,angle,person_id:person?.id||'',name:person?.name||(s.id==='A5'&&s.name==='Andy（位置參考）'?'Andy（位置參考）':'')};});
}
let sceneModule;
export function prepareScene(){
 return sceneModule??=import('./office-3d-scene.mjs?v=20261213-cartrial1').catch(error=>{sceneModule=null;throw error;});
}
export async function mount(root,options={}){
 const identity=String(options.identity||'standalone');
 const lampKey=id=>'heycar-office-lamps-v1:'+identity+':'+id;
 function lampIsOn(id){try{return localStorage.getItem(lampKey(id))!=='off';}catch{return true;}}
 function rememberLamp(id,on){try{
  if(on)localStorage.removeItem(lampKey(id));
  else localStorage.setItem(lampKey(id),'off');
 }catch{}}
 const people=(options.people||[]).filter(p=>p.active!==false&&p.id).map(p=>({id:String(p.id),name:String(p.name||'未命名員工'),avatar_url:safeAvatarURL(p.avatar_url)})),me=String(options.me||''),key='heycar-office-design-v1:'+identity,abort=new AbortController();let seats=initialSeats(),saved,editing=false,selected='A5',scene,dirty=false,dead=false;
 for(const [seatId,personId]of Object.entries(options.initialAssignments||{})){const seat=seats.find(s=>s.id===seatId),person=people.find(p=>p.id===personId);if(seat&&person&&!seats.some(s=>s.person_id===person.id)){seat.person_id=person.id;seat.name=person.name;}}
 if(options.designAndy&&people.some(p=>p.id===me)){seats.find(s=>s.id==='A5').person_id=me;seats.find(s=>s.id==='A5').name=people.find(p=>p.id===me).name;}
 let loadError='',revision=options.sharedRevision??0,saving=false,pendingSave=null;const shared=typeof options.onSaveShared==='function';if(shared){if(options.sharedLayout)seats=validateLayout(options.sharedLayout,people);else for(const seat of seats)seat.name='';}else try{const raw=localStorage.getItem(key);if(raw)seats=validateLayout(JSON.parse(raw),people);}catch{loadError='本機配置無法讀取，已使用原始草稿。';}saved=clone(seats);
 let decorAvailable=options.decorationsAvailable!==false;
 let decorations=new Map((options.sharedDecorations||[]).map(row=>[row.owner_id,row]));
 const decorKey='heycar-office-desk-v1:'+identity;
 if(!shared&&me){
  try{const row=JSON.parse(localStorage.getItem(decorKey));if(row)decorations.set(me,row);}catch{}
 }
 let deskDrawer=null,deskActionBusy=false,deskDate=deskDay();
 function refreshDesk(){
  deskDate=deskDay();
  scene?.updateDesk(decorations,deskDate);
  const shortcut=root.querySelector('[data-o-my-desk]');
  if(shortcut){
   shortcut.hidden=!seats.some(seat=>seat.person_id===me);
   const own=decorations.get(me),health=plantHealth(own?.plant,own?.watered_on,deskDate);
   shortcut.dataset.plantHealth=health;
   shortcut.title=health==='thirsty'?'今天還沒澆水':health==='dead'?'盆栽已枯死':'開啟我的桌面抽屜';
  }
  deskDrawer?.refresh();
 }
 async function changeDesk(seat,operation,value){
  const owner=seat.person_id;
  if(!me||owner!==me)throw Error('只能照顧自己的桌面擺設');
  if(deskActionBusy)throw Error('桌面正在儲存，請稍候');
  deskActionBusy=true;
  try{
   const current=decorations.get(owner)||{};
   let row;
   if(shared){
    if(!decorAvailable||!options.onSaveDecoration)throw Error('桌面資料暫時無法使用，請重新整理。');
    const payload=operation==='placement'?{positions:value}:{item:value};
    const result=await options.onSaveDecoration({seat:seat.id,revision:current.revision??0,operation,...payload});
    row=result.decoration;
   }else{
    row={...current,owner_id:owner};
    switch(operation){
     case 'toy':row.toy=value;break;
     case 'plant':row.plant=value;row.watered_on=value?deskDay():null;break;
     case 'fish':row.fish=value;row.fish_since=value?deskDay():null;row.fed_on=null;break;
     case 'restock':row.fish_since=deskDay();row.fed_on=null;break;
     case 'water':
     case 'replant':row.watered_on=deskDay();break;
     case 'feed':row.fed_on=deskDay();break;
     case 'placement':row.positions=value;break;
    }
    localStorage.setItem(decorKey,JSON.stringify(row));
   }
   if(dead)return;
   decorations.set(owner,row);
   refreshDesk();
   if(operation==='feed')scene?.feedFish(seat.id);
  }finally{deskActionBusy=false;}
 }
 function openDrawer(seat,waterFirst){
  if(deskDrawer||deskActionBusy)return;
  scene?.toggleDrawer(seat.id,true);
  deskDrawer=openDeskDrawer(shell,{
   name:seat.name,editable:Boolean(me&&seat.person_id===me),zone:seat.zone,waterFirst,
   read:()=>decorations.get(seat.person_id)||{},
   change:(operation,value)=>changeDesk(seat,operation,value),
   onClose:()=>{scene?.toggleDrawer(seat.id,false);deskDrawer=null;},
  });
 }
 async function careForDesk(seat,kind){
  if(!me||seat.person_id!==me){say('只能照顧自己桌上的盆栽和魚');return;}
  if(deskActionBusy)return;
  const decor=decorations.get(me)||{};
  const today=deskDay();
  const fish=kind==='fish';
  if(!decor[kind])return;
  if((fish?fishHealth(decor.fish,decor.fed_on,decor.fish_since,today):plantHealth(decor.plant,decor.watered_on,today))==='dead'){
   openDrawer(seat,kind);
   return;
  }
  if((fish?decor.fed_on:decor.watered_on)===today){say(fish?'今天已餵魚':'今天已澆水');return;}
  try{
   await changeDesk(seat,fish?'feed':'water');
   if(!dead)say(fish?'已餵魚':'已澆水');
  }catch(error){if(!dead)say(error.message||'照顧記錄無法儲存');}
 }
 const button=(attr,text,k='',cls='')=>'<button type="button" '+attr+' class="'+cls+'">'+(k?icon(k):'')+text+'</button>';
 root.innerHTML='<section class="office3d-shell"><header class="o-head"><div class="o-brand"><img src="./assets/heycar-icon.svg" alt="">HEYCAR</div><div class="o-heading"><h1>我們的辦公室</h1><small>以座位，連結每一位夥伴</small></div><span class="o-design-tag">互動辦公室</span>'+(options.onClose?button('data-o-close aria-label="關閉辦公室"','','close','o-icon'):'')+'</header><nav class="o-toolbar" aria-label="辦公室操作">'+button('data-o-view="overview" aria-pressed="true"','全景','overview')+button('data-o-view="parking" aria-pressed="false"','停車')+button('data-o-view="huaxin" aria-pressed="false"','華信')+button('data-o-view="fuzhong" aria-pressed="false"','府中')+button('data-o-view="dayuan" aria-pressed="false"','大園')+button('data-o-view="plan" aria-pressed="false"','平面','plan')+button('data-o-vehicle-detail aria-pressed="true"','擬真車模')+button('data-o-mine','我的座位','seat')+(me?button('data-o-my-desk hidden','桌面'):'')+(options.onStatus&&me?button('data-o-my-status','我的狀態'):'')+(shared?button('data-o-refresh aria-label="重新整理座位表"','','refresh','o-icon'):'')+'<span class="o-divider"></span>'+button('data-o-zoom="in" aria-label="放大"','','plus','o-icon')+button('data-o-zoom="out" aria-label="縮小"','','minus','o-icon')+'<span class="o-spacer"></span>'+(options.canEdit?button('data-o-seats','座位','list','o-mobile-seats'):'')+(options.canEdit?button('data-o-edit aria-pressed="false"','編輯座位','edit')+button('data-o-save disabled','儲存','save','o-primary'):'')+'<select data-o-light aria-label="燈光風格"><option value="day">日光</option><option value="warm">暖光</option><option value="evening">夜間</option></select>'+(options.canEdit?button('data-o-export','匯出'):'')+(options.canEdit?button('data-o-import','匯入'):'')+'<input class="o-file" type="file" accept="application/json,.json" data-o-file></nav><div class="o-main"><div class="o-stage"><div class="o-labels"></div><div class="o-overlay"><strong data-o-view-label>辦公室全景</strong><span>26 席 · 華信、府中、大園</span></div><div class="o-bottom"><span>比例待確認 · 右側兩間獨立辦公室</span><span class="o-status" role="status">'+esc(loadError||'拖曳旋轉 · 滾輪縮放')+'</span></div></div><aside class="o-sidebar" aria-label="座位配置"><div class="o-side-heading"><h2>座位配置</h2><span data-o-count></span></div><div class="o-selection" data-o-detail></div><div data-o-seat-list></div></aside></div></section>';
 const shell=root.querySelector('.office3d-shell'),stage=root.querySelector('.o-stage'),status=root.querySelector('.o-status'),detail=root.querySelector('[data-o-detail]');
 const roadModes=new Set(["overview","huaxin","plan","parking","dayuan"]);
 let roadRows=[],roadPending=false,presence=null;
 async function refreshRoad(){
  if(dead||document.hidden||roadPending||!options.onLoadRoad||!roadModes.has(stage.dataset.oSceneMode||"overview"))return;
  roadPending=true;
  try{
   const {drivers=[],parking}=await options.onLoadRoad();
   if(dead)return;
   roadRows=drivers;
   scene?.updateHighway(roadRows);
   if(parking!==undefined&&parking!==presence){presence=parking;paintParking();}
  }catch{if(!dead){presence=null;paintParking();say('行駛狀態暫無資料');}}finally{roadPending=false;}
 }
 if(options.onLoadRoad)void refreshRoad();
 const roadTimer=options.onLoadRoad?setInterval(refreshRoad,5*60_000):null;
 document.addEventListener('visibilitychange',refreshRoad,{signal:abort.signal});
 if(!options.canEdit){shell.classList.add('o-viewer');const sidebar=root.querySelector('.o-sidebar');sidebar.inert=true;sidebar.setAttribute('aria-hidden','true');}
 const say=text=>{status.textContent=text;root.querySelector('.o-bottom').classList.add('o-notice');};
 const personName=id=>people.find(p=>p.id===id)?.name||'';
 const avatar=p=>'<span class="o-person-avatar">'+(p?.avatar_url?'<img src="'+esc(p.avatar_url)+'" alt="'+esc(p.name)+'的頭像" referrerpolicy="no-referrer">':'<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="11" r="5"/><path d="M6 29v-4a10 10 0 0 1 20 0v4"/></svg>')+'</span>';
 function syncNames(){for(const s of seats)if(s.person_id)s.name=personName(s.person_id);}
 let listSignature='';
 function list(){const signature=selected+JSON.stringify(seats.map(s=>[s.id,s.person_id,s.name]));if(signature===listSignature)return;listSignature=signature;root.querySelector('[data-o-count]').textContent=seats.filter(s=>s.person_id).length+' / '+seats.length+' 已安排';root.querySelector('[data-o-seat-list]').innerHTML=officeZones.map(([zone,title])=>'<div class="o-room-title">'+esc(zone+' · '+title)+'</div><div class="o-seat-grid">'+seats.filter(s=>s.zone===zone).map(s=>'<button type="button" data-o-seat="'+s.id+'" aria-label="'+esc(s.code+' '+(s.name||'空位'))+'" class="'+(s.person_id?'is-occupied ':'')+(s.id===selected?'is-selected':'')+'">'+avatar(people.find(p=>p.id===s.person_id))+s.code+'<span>'+esc(s.name||'空位')+'</span></button>').join('')+'</div>').join('');}
 function changed(){dirty=JSON.stringify(seats)!==JSON.stringify(saved);root.querySelector('[data-o-save]')?.toggleAttribute('disabled',!dirty);scene?.update(seats,people);scene?.updateStatus(availability);refreshDesk();list();say(dirty?'配置尚未儲存':shared?'已載入共用座位表':'已載入本機配置');}
 let availability={},statusRequest=0,statusPending=false,statusMessage='';
 async function refreshAvailability(value){
  if(!options.onStatus||dead||statusPending)return false;
  const seq=++statusRequest;
  if(value)statusPending=true;
  try{
   const result=await options.onStatus(value);
   if(dead||seq!==statusRequest)return false;
   availability=result.statuses||{};scene?.updateStatus(availability);
   statusMessage=value?'已更新聯絡狀態':'';
   return true;
  }catch{
   if(!dead&&seq===statusRequest)statusMessage='聯絡狀態暫時無法使用';
   return false;
  }finally{if(value)statusPending=false;}
 }
 function renderDetail(){const s=seats.find(s=>s.id===selected);if(!s){detail.innerHTML='<div class="o-empty-detail">選取座位，查看夥伴。</div>';return;}const bounds=seatBounds(s);detail.innerHTML=avatar(people.find(p=>p.id===s.person_id))+'<h3>'+esc(s.code)+'</h3><p>'+esc(s.name||'尚未指定夥伴')+'</p>'+button('data-o-look','從這裡看出去','seat')+'<div class="o-desk-actions">'+[['computer','電腦'],['phone','電話'],['notes','便條'],['files','文件'],['lamp','桌燈'],['drawer','抽屜']].map(([key,label])=>button('data-o-desk="'+key+'"',label)).join('')+'</div>'+(editing?'<label>安排員工<select data-o-person aria-label="安排員工"><option value="">空位</option>'+people.map(p=>'<option value="'+esc(p.id)+'" '+(p.id===s.person_id?'selected':'')+'>'+esc(p.name)+'</option>').join('')+'</select></label><div class="o-fields"><label>左右位置<input data-o-coordinate="x" type="number" step="0.1" min="'+bounds.minX+'" max="'+bounds.maxX+'" value="'+s.x+'"></label><label>前後位置<input data-o-coordinate="z" type="number" step="0.1" min="'+bounds.minZ+'" max="'+bounds.maxZ+'" value="'+s.z+'"></label></div><label>面向 <span data-o-angle-label>'+s.angle+'°</span><input data-o-angle type="range" min="-180" max="180" step="15" value="'+s.angle+'"></label><div class="o-action-row">'+button('data-o-clear','清空座位')+button('data-o-restore','恢復位置')+'</div>':'')+(options.onChat&&!editing&&s.person_id&&s.person_id!==me?'<div class="o-action-row">'+button('data-o-chat','開啟對話')+'</div>':'')+'<p class="o-hint">'+(editing?''+(shared?'儲存後所有員工都能讀取相同座位表。':'位置與人員安排僅儲存於這台瀏覽器。')+'':'點選桌位查看；使用「我的座位」回到個人視角。')+'</p>';}
 function choose(id){selected=id;list();renderDetail();scene?.select(id);}
 function setView(mode,id){scene?.view(mode,id);if(roadModes.has(mode))void refreshRoad();scene?.labels(mode==='plan'||editing);root.querySelectorAll('[data-o-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.oView===mode)));root.querySelector('[data-o-view-label]').textContent=mode==='parking'?'公務車停車區':mode==='fuzhong'?'府中辦公室':mode==='dayuan'?'大園休息室':mode==='huaxin'?'華信辦公室':mode==='plan'?'座位平面':mode==='seat'?'座位視角 · '+seats.find(s=>s.id===id)?.code:'辦公室全景';}
 async function close(){if(saving)return false;if(dirty&&!window.confirm('有尚未儲存的座位配置，確定離開？'))return false;dispose();options.onClose?.();return true;}
 root.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b||saving)return;
  if(b.hasAttribute('data-o-close'))return close();
  if(b.dataset.oSeat)return choose(b.dataset.oSeat);
  if(b.dataset.oView)return setView(b.dataset.oView);
  if(b.hasAttribute('data-o-vehicle-detail')&&scene){
   const enabled=b.getAttribute('aria-pressed')!=='true';
   b.setAttribute('aria-pressed',String(enabled));
   scene.setVehicleDetail(enabled);
   return;
  }
  if(b.dataset.oDesk)return openDesk(b.dataset.oDesk,selected);
  if(b.hasAttribute('data-o-seats')){shell.classList.toggle('o-show-seats');return;}
  if(b.hasAttribute('data-o-my-desk')){const seat=seats.find(s=>s.person_id===me);if(seat)openDesk('drawer',seat.id);return;}
  if(b.hasAttribute('data-o-my-status'))return openFeature('person',me);
  if(b.hasAttribute('data-o-mine')){const s=seats.find(s=>s.person_id===me);if(!s){say('請先在編輯座位中指定自己的員工帳號。');return;}choose(s.id);setView('seat',s.id);return;}
  if(b.dataset.oZoom){scene?.zoom(b.dataset.oZoom==='in'?.8:1.2);return;}
  if(b.hasAttribute('data-o-edit')&&options.canEdit){editing=!editing;scene?.labels(editing);b.setAttribute('aria-pressed',String(editing));renderDetail();shell.classList.toggle('o-show-seats',editing);return;}
  if(b.hasAttribute('data-o-look')){setView('seat',selected);shell.classList.remove('o-show-seats');return;}
  if(b.hasAttribute('data-o-save')&&options.canEdit){try{const valid=validateLayout({version:layoutVersion,seats},people);if(shared){const layout={version:layoutVersion,seats:valid},signature=JSON.stringify(layout);if(!pendingSave||pendingSave.signature!==signature)pendingSave={signature,layout,revision,request_id:crypto.randomUUID()};saving=true;b.disabled=true;say('正在儲存共用座位表…');const result=await options.onSaveShared({layout:pendingSave.layout,revision:pendingSave.revision,request_id:pendingSave.request_id});revision=result.revision;pendingSave=null;}else localStorage.setItem(key,JSON.stringify({version:layoutVersion,seats:valid}));seats=valid;saved=clone(valid);changed();say(shared?'已更新共用座位表':'已儲存於本機瀏覽器');}catch(e){say(e.message);b.disabled=false;}finally{saving=false;}return;}
  if(b.hasAttribute('data-o-refresh')&&shared){if(dirty&&!window.confirm('重新整理會捨棄尚未儲存的配置，確定繼續？'))return;try{saving=true;say('正在更新座位表…');const result=await options.onLoadShared();decorAvailable=result.decorations_available!==false;decorations=new Map((result.decorations||[]).map(row=>[row.owner_id,row]));void refreshAvailability();const updatedPeople=(result.people||people).map(p=>({...p,avatar_url:people.find(old=>old.id===p.id)?.avatar_url||p.avatar_url||''}));const next=result.layout?validateLayout(result.layout,updatedPeople):initialSeats().map(s=>({...s,name:''}));people.splice(0,people.length,...updatedPeople);seats=next;saved=clone(next);revision=result.revision;pendingSave=null;changed();renderDetail();void refreshParking();}catch(error){say(error.message);}finally{saving=false;}return;}
  if(b.hasAttribute('data-o-clear')&&editing){Object.assign(seats.find(s=>s.id===selected),{person_id:'',name:''});changed();renderDetail();return;}
  if(b.hasAttribute('data-o-restore')&&editing){const s=seats.find(s=>s.id===selected),base=initialSeats().find(s=>s.id===selected);Object.assign(s,{x:base.x,z:base.z,angle:base.angle});changed();renderDetail();return;}
  if(b.hasAttribute('data-o-chat'))return options.onChat?.(seats.find(s=>s.id===selected)?.person_id);
  if(b.hasAttribute('data-o-export')){const blob=new Blob([JSON.stringify({version:layoutVersion,seats},null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='HEYCAR-office-design.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);return;}
  if(b.hasAttribute('data-o-import')&&options.canEdit)root.querySelector('[data-o-file]').click();
 },{signal:abort.signal});
 root.addEventListener('input',e=>{if(!editing)return;const s=seats.find(s=>s.id===selected),field=e.target;if(field.hasAttribute('data-o-angle')){s.angle=Number(field.value);detail.querySelector('[data-o-angle-label]').textContent=s.angle+'°';changed();}else if(field.dataset.oCoordinate){const n=Number(field.value);if(field.value===''||!Number.isFinite(n)||n<Number(field.min)||n>Number(field.max))return;s[field.dataset.oCoordinate]=n;changed();}},{signal:abort.signal});
 root.addEventListener('change',async e=>{const field=e.target;if(saving)return;if(field.hasAttribute('data-o-light')){scene?.lighting(field.value);return;}if(field.hasAttribute('data-o-person')&&editing){const s=seats.find(s=>s.id===selected),other=seats.find(s=>s.id!==selected&&field.value&&s.person_id===field.value);if(other){field.value=s.person_id;say(personName(other.person_id)+' 已安排於 '+other.code+'，請先清空原座位。');return;}s.person_id=field.value;s.name=personName(field.value);changed();renderDetail();}
  if(field.hasAttribute('data-o-file')&&options.canEdit&&field.files[0]){try{const f=field.files[0];if(f.size>100000)throw Error('配置檔不可超過 100 KB。');const next=validateLayout(JSON.parse(await f.text()),people);if(dead)return;if(dirty&&!window.confirm('以匯入的配置取代尚未儲存的草稿？'))return;seats=next;changed();renderDetail();say('已匯入草稿，按儲存保留。');}catch(e){say(e.message);}finally{field.value='';}}
 },{signal:abort.signal});
 const featureDialogs=new Set();
 function openDesk(action,id){choose(id);
  if(action==='drawer'||action==='plant'||action==='fish'){
   const seat=seats.find(s=>s.id===id);
   if(seat&&action==='drawer')openDrawer(seat);
   else if(seat)void careForDesk(seat,action);
   return;
  }
  if(action==='lamp'){scene?.toggleLamp(id);say('已切換 '+seats.find(s=>s.id===id)?.code+' 桌燈');return;}openFeature(action);}
 function openFeature(kind,personId){
  if(dead)return;if(kind.startsWith('parking:')){const vehicle=parkingRows.find(v=>v.id===kind.slice(8));if(vehicle&&options.onParkingOpen)void (async()=>{const opened=await options.onParkingOpen(vehicle,refreshParking);if(dead)opened?.close();else parkingDialog=opened;})();return;}if((kind==='printer'||kind==='mailTray')&&options.onPrinter){void options.onPrinter(status=>scene?.setPrinterStatus(status),kind==='mailTray');return;}if(kind==='board'&&options.onBoard){void (async()=>{if(await close())options.onBoard();})();return;}const calendarView=kind==='calendar',titles={person:personName(personId),announcements:'內部公布欄',calendar:'亞菲得行事曆',board:'看板管理',printer:'寄件標籤列印',mailTray:'送件托盤',keys:'公務車鑰匙櫃',phone:'撥給同事',computer:'常用功能',files:'文件功能',notes:'本機便條'},title=titles[kind]||'辦公桌',dialog=document.createElement('dialog');dialog.className='o-feature-dialog';dialog.setAttribute('aria-label',title);featureDialogs.add(dialog);shell.append(dialog);
  const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Taipei'}).format(new Date());let month=today.slice(0,7),selectedDay=today;
  const done=()=>{dialog.close();dialog.remove();featureDialogs.delete(dialog);};
  function content(){
   if(kind==='person'){
    const person=people.find(p=>p.id===personId);
    if(!person)return '<p class="o-feature-empty">未安排座位</p>';
    const current=availability[personId]||'';
    return '<div class="o-person-card">'+avatar(person)+'<strong>'+esc(availabilityLabels[current]||'未設定狀態')+'</strong></div>'+
      (personId===me&&options.onStatus?'<div class="o-presence-options" aria-label="設定個人聯絡狀態">'+Object.entries(availabilityLabels).map(([value,label])=>button('data-of-status="'+value+'" aria-pressed="'+(current===value)+'"',label)).join('')+button('data-of-status="clear"','清除')+'</div><p class="o-note-caption">手動設定，12 小時後解除。</p>'
        :personId!==me&&options.onChat?button('data-of-person="'+esc(person.id)+'"','開啟對話'):'')+'<p role="status" data-of-status-note>'+esc(statusMessage)+'</p>';
   }
   if(kind==='keys'){
    const buttons=parkingRows.map(vehicle=>{
     const loan=(vehicle.loans||[]).find(row=>row.status==='approved'&&!row.actual_return_at&&new Date(row.borrow_at)<=new Date());
     const status=loan?esc(loan.name)+' 借用中':vehicle.loans?.some(row=>row.status==='return_pending')?'待確認還車':vehicle.loans?.length?'已有預約':'可借用';
     return '<button type="button" data-of-key-car="'+esc(vehicle.id)+'"><strong>'+esc(vehicle.plate_no)+'</strong><span>'+status+'</span></button>';
    });
    return buttons.length?'<div class="o-key-cars">'+buttons.join('')+'</div>':'<p class="o-feature-empty">目前沒有公務車可顯示。</p>';
   }
   if(kind==='printer'||kind==='mailTray')return '<p class="o-feature-empty">請使用有寄信管理權限的員工帳號，從系統空間開啟寄件資料。</p>';
   if(kind==='board')return '<p class="o-feature-empty">請從系統首頁進入，並使用有看板管理權限的員工帳號。</p>';
   if(kind==='phone'){const rows=people.filter(p=>p.id!==me);return '<div class="o-contact-grid">'+rows.map(p=>'<button type="button" data-of-person="'+esc(p.id)+'" '+(!options.onChat?'disabled':'')+'>'+avatar(p)+'<strong>'+esc(p.name)+'</strong></button>').join('')+'</div>'+(options.onChat?'':'<p class="o-feature-empty">獨立預覽不發送訊息；由系統首頁進入可開啟同事對話。</p>');}
   if(kind==='computer'||kind==='files'){const rows=(options.shortcuts||[]).filter(([key])=>kind==='computer'||['storage','serviceRecords','fleetPolicies','vehicles','insuranceCenter'].includes(key));return rows.length?'<div class="o-shortcuts">'+rows.map(([key,label])=>'<button type="button" data-of-navigate="'+esc(key)+'">'+esc(label)+'</button>').join('')+'</div>':'<p class="o-feature-empty">從系統首頁進入，會顯示此帳號可用的功能。</p>';}
   if(kind==='notes'){const owner=seats.find(s=>s.id===selected)?.person_id;if(owner!==me||!me)return '<p class="o-feature-empty">只能在已指派給自己的座位開啟個人便條。</p>';let note='';try{note=localStorage.getItem(key+':notes:'+me)||'';}catch{}return '<label class="o-note-label">個人便條<textarea data-of-note maxlength="2000" rows="8">'+esc(note)+'</textarea></label><p class="o-note-caption">僅儲存在這台瀏覽器。</p><button type="button" data-of-note-save>儲存便條</button><p data-of-message role="status"></p>';}
   if(!calendarView){const rows=[...(options.announcements||[])].sort((a,b)=>Number(b.pinned)-Number(a.pinned)||String(b.created_at).localeCompare(String(a.created_at)));return rows.length?rows.map(n=>'<details class="o-notice"><summary>'+esc(n.title)+'</summary><p>'+esc(n.content||'')+'</p></details>').join(''):'<p class="o-feature-empty">目前沒有內部公告</p>';}
   const [year,m]=month.split('-').map(Number),first=new Date(Date.UTC(year,m-1,1)).getUTCDay(),count=new Date(Date.UTC(year,m,0)).getUTCDate(),events=options.calendar||[];let days='<span></span>'.repeat(first);for(let day=1;day<=count;day++){const date=month+'-'+String(day).padStart(2,'0'),amount=events.filter(e=>e.event_date===date).length;days+='<button type="button" data-of-day="'+date+'" aria-pressed="'+(date===selectedDay)+'">'+day+(amount?'<i>'+amount+'</i>':'')+'</button>';}
   const rows=events.filter(e=>e.event_date===selectedDay).sort((a,b)=>String(a.start_time||'').localeCompare(String(b.start_time||'')));return '<div class="o-calendar-head"><button type="button" data-of-month="-1" aria-label="上個月">‹</button><strong>'+year+' 年 '+m+' 月</strong><button type="button" data-of-month="1" aria-label="下個月">›</button></div><div class="o-calendar-days">'+['日','一','二','三','四','五','六'].map(d=>'<b>'+d+'</b>').join('')+days+'</div><h3>'+esc(selectedDay)+'</h3>'+ (rows.length?rows.map(e=>'<article class="o-calendar-event"><strong>'+esc(e.start_time?.slice(0,5)||'全天')+' · '+esc(e.title)+'</strong><p>'+esc(e.location||'')+'</p><p>'+esc(e.content||'')+'</p></article>').join(''):'<p class="o-feature-empty">當天沒有安排</p>');
  }
  function renderFeature(){dialog.innerHTML='<header><h2>'+esc(title)+'</h2><button type="button" data-of-close aria-label="關閉">×</button></header><div class="o-feature-body">'+content()+'</div><footer>'+((['calendar','announcements'].includes(kind)&&(calendarView?options.onCalendar:options.onAnnouncements))?'<button type="button" data-of-source>前往'+(calendarView?'公司行事曆':'內部公告')+'</button>':'')+'<button type="button" data-of-close>返回辦公室</button></footer>';}
  dialog.addEventListener('cancel',e=>{e.preventDefault();done();});dialog.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;if(b.hasAttribute('data-of-close'))return done();
   if(b.dataset.ofStatus){
    if(personId!==me||statusPending)return;
    const buttons=[...dialog.querySelectorAll('[data-of-status]')];buttons.forEach(item=>item.disabled=true);
    await refreshAvailability(b.dataset.ofStatus);
    if(dialog.open){renderFeature();dialog.querySelector('[data-of-status="'+b.dataset.ofStatus+'"]')?.focus();}
    return;
   }
   if(b.dataset.ofPerson){const id=b.dataset.ofPerson;if(!people.some(p=>p.id===id)||!options.onChat)return;done();options.onChat(id);return;}
   if(b.dataset.ofKeyCar){done();openFeature('parking:'+b.dataset.ofKeyCar);return;}
   if(b.dataset.ofNavigate){const id=b.dataset.ofNavigate;if(!(options.shortcuts||[]).some(([key])=>key===id)||!options.onNavigate)return;done();if(await close())options.onNavigate(id);return;}
   if(b.hasAttribute('data-of-note-save')){const owner=seats.find(s=>s.id===selected)?.person_id;if(owner!==me||!me)return;try{localStorage.setItem(key+':notes:'+me,dialog.querySelector('[data-of-note]').value.slice(0,2000));dialog.querySelector('[data-of-message]').textContent='已儲存本機便條';}catch{dialog.querySelector('[data-of-message]').textContent='儲存失敗，請匯出或複製保留內容。';}return;}if(b.dataset.ofDay){selectedDay=b.dataset.ofDay;renderFeature();}if(b.dataset.ofMonth){const [year,m]=month.split('-').map(Number),date=new Date(Date.UTC(year,m-1+Number(b.dataset.ofMonth),1));month=date.toISOString().slice(0,7);selectedDay=month+'-01';renderFeature();}if(b.hasAttribute('data-of-source')){done();if(await close())(calendarView?options.onCalendar:options.onAnnouncements)?.();}});renderFeature();dialog.showModal();
  if(kind==='keys')void refreshParking().then(()=>{if(dialog.open)renderFeature();});
 }
 let parkingRows=[],parkingQuery=0,parkingDialog;
 function paintParking(){
  const at=name=>[
   ...parkingRows.filter(vehicle=>{
    const official=presence?.official||{};
    if(Object.hasOwn(official,vehicle.id))return official[vehicle.id]===name;
    return name==='huaxin';
   }).map(vehicle=>{
    const stale=presence?.staleOfficial?.includes(vehicle.id)||false;
    return {...vehicle,stale,observed:!stale&&presence?.official?.[vehicle.id]===name};
   }),
   ...(presence?.sites?.[name]||[]).map(vehicle=>({...vehicle,regular:true})),
  ];
  scene?.updateParking(at('huaxin'),at('dayuan'));
 }
 async function refreshParking(){
  if(!options.onLoadParking||dead)return;
  const seq=++parkingQuery;
  try{
   const result=await options.onLoadParking();
   if(dead||seq!==parkingQuery)return;
   parkingRows=result.vehicles||[];
   paintParking();
  }catch{if(!dead)say('停車區載入失敗，請重新整理重試');}
 }

 let observer;function dispose(){if(dead)return;dead=true;parkingQuery++;parkingDialog?.close();abort.abort();clearInterval(deskTimer);clearInterval(roadTimer);deskDrawer?.dialog.close();deskDrawer?.dialog.remove();for(const d of featureDialogs){d.close();d.remove();}featureDialogs.clear();observer?.disconnect();scene?.dispose();}
 const fail=message=>{say(message);if(!stage.querySelector('.o-error')){const box=document.createElement('div');box.className='o-error';box.innerHTML='<strong>無法啟用 3D 顯示</strong><p>'+esc(message)+'<br>仍可從座位清單編輯配置。</p>';stage.append(box);}};
 const checkDeskDay=()=>{if(deskDate!==deskDay())refreshDesk();};
 const deskTimer=setInterval(checkDeskDay,60000);
 document.addEventListener('visibilitychange',checkDeskDay,{signal:abort.signal});
 syncNames();list();renderDetail();refreshDesk();observer=new MutationObserver(()=>{if(!root.isConnected)dispose();});observer.observe(document.body,{childList:true,subtree:true});
 try{const {createScene}=await prepareScene();if(dead)return{dispose};scene=createScene(stage,{seats,people,showHighway:!!options.onLoadRoad,announcements:options.announcements||[],calendar:options.calendar||[],lampIsOn,onLampChange:rememberLamp,onFeature:openFeature,onDesk:openDesk,onPerson:id=>{const personId=seats.find(seat=>seat.id===id)?.person_id;if(personId)openFeature('person',personId);},onSeat:id=>{choose(id);if(options.canEdit&&innerWidth<761)shell.classList.add('o-show-seats');},onError:fail});scene.select(selected);scene.updateHighway(roadRows);paintParking();refreshDesk();void refreshParking();void refreshAvailability();const own=seats.find(s=>s.person_id===me);if(own)choose(own.id);}catch(e){fail('請使用支援 WebGL 2 的瀏覽器，或開啟硬體加速。');console.warn('Office 3D unavailable:',e.message);}
 return {dispose,close,refreshParking,hasUnsavedChanges:()=>!dead&&(dirty||saving),getLayout:()=>clone({version:layoutVersion,seats}),getSceneInfo:()=>scene?.info()};
}
