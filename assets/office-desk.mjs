import {deskItems,deskSurface,fitsDesk,resolveDeskLayout,snapDeskPoint} from './office-desk-layout.mjs?v=20261211-office-road1';

export const deskToys = [
 {id:'grin',name:'歪牙怪',color:'#8865a8'},
 {id:'moon-cat',name:'月光抱抱貓',color:'#6980a6'},
 {id:'cream-cat',name:'奶油抱抱貓',color:'#c78555'},
 {id:'astronaut',name:'小小太空人',color:'#6389ab'},
 {id:'penguin',name:'圓滾企鵝',color:'#435c78'},
 {id:'robot',name:'復古機器人',color:'#4f9185'},
];

export const deskPlants = [
 {id:'succulent',name:'多肉植物',color:'#6d9d74'},
 {id:'monstera',name:'龜背芋',color:'#317554'},
 {id:'cactus',name:'仙人掌',color:'#57925e'},
 {id:'daisy',name:'小雛菊',color:'#d4aa55'},
];

export const deskFish = [
 {id:'goldfish',name:'小金魚',color:'#f29145'},
 {id:'betta',name:'鬥魚',color:'#6a72ab'},
 {id:'tetra',name:'霓虹燈魚',color:'#62a99f'},
];

const taipeiDay = new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Taipei'});
export const deskDay = (date=new Date()) => taipeiDay.format(date);
export function plantHealth(plant,wateredOn,day=deskDay()){
 if(!plant)return 'empty';
 const days=(Date.parse(day)-Date.parse(wateredOn))/86400000;
 if(days>=2)return 'dead';
 return !Number.isFinite(days)||days===1?'thirsty':'fresh';
}

export function fishHealth(fish,fedOn,since,day=deskDay()){
 if(!fish)return 'empty';
 const days=(Date.parse(day)-Date.parse(fedOn&&(!since||fedOn>=since)?fedOn:since))/86400000;
 return days>=2?'dead':fedOn===day?'fresh':'hungry';
}

export function openDeskDrawer(host,{name,editable,read,change,onClose,waterFirst,zone}){
 const dialog=document.createElement('dialog');
 dialog.className='o-feature-dialog o-desk-drawer';
 dialog.setAttribute('aria-label','桌面抽屜');
 dialog.innerHTML='<header><h2>桌面抽屜</h2><button type="button" data-desk-close aria-label="關閉">×</button></header><div class="o-feature-body" data-desk-content></div><footer><p data-desk-message role="status"></p><button type="button" data-desk-close>完成</button></footer>';
 dialog.querySelector('h2').textContent=name?name+'的桌面抽屜':'桌面抽屜';
 host.append(dialog);

 const content=dialog.querySelector('[data-desk-content]');
 const message=dialog.querySelector('[data-desk-message]');
 let busy=false,arranging=false,selected=null,drag=null,positions={};
 function place(kind,point){
  if(!fitsDesk(zone,kind,point,positions)){
   message.textContent='這個位置放不下，請避開桌邊和其他物品。';
   return false;
  }
  positions[kind]=point;
  message.textContent='';
  return true;
 }
 function renderPlacement(){
  const surface=deskSurface(zone);
  const style=(box)=>'left:'+((box.x/surface.width+.5)*100)+'%;top:'+((box.z/surface.depth+.5)*100)+'%;width:'+(box.width/surface.width*100)+'%;height:'+(box.depth/surface.depth*100)+'%';
  content.innerHTML='<section><h3>擺放位置</h3><p class="o-desk-layout-hint">拖動擺設，或先選擇物品再點桌面。</p><div class="o-desk-layout-surface" aria-label="桌面配置">'+
   Object.entries(positions).map(([kind,point])=>'<button type="button" data-desk-marker="'+kind+'" aria-pressed="'+(selected===kind)+'" style="'+style({...deskItems[kind],...point})+'">'+deskItems[kind].name+'</button>').join('')+
   '</div><div class="o-desk-layout-actions"><button type="button" data-desk-arrange-back>返回</button><button type="button" data-desk-reset-position>預設位置</button><button type="button" data-desk-operation="placement">儲存位置</button></div></section>';
 }
 function render(){
  if(arranging){renderPlacement();return;}
  const decor=read();
  const health=plantHealth(decor.plant,decor.watered_on);
  const aquarium=fishHealth(decor.fish,decor.fed_on,decor.fish_since);
  if(!editable){
   const toy=deskToys.find(item=>item.id===decor.toy)?.name||'未擺設';
   const plant=deskPlants.find(item=>item.id===decor.plant)?.name||'未種植';
   const fish=deskFish.find(item=>item.id===decor.fish)?.name;
   content.textContent=[toy,health==='dead'?'盆栽已枯萎':plant,aquarium==='dead'?'魚已死亡':fish].filter(Boolean).join(' · ');
   return;
  }
  const choices=(items,operation,current)=>[...items,{id:'',name:'不擺放',color:'#d9ded8'}].map(item=>
   '<button type="button" class="o-desk-choice" data-desk-operation="'+operation+'" data-item="'+item.id+'" aria-pressed="'+(item.id===(current||''))+'"><i style="--swatch:'+item.color+'"></i><span>'+item.name+'</span></button>'
  ).join('');
  const care=health==='dead'?'盆栽已枯死':health==='thirsty'?'今天還沒澆水':health==='fresh'?'今天已澆水':'';
  content.innerHTML='<section><h3>桌上公仔</h3><div class="o-desk-choices">'+choices(deskToys,'toy',decor.toy)+'</div></section>'+
   '<section data-desk-plants><h3>盆栽</h3><div class="o-desk-choices">'+choices(deskPlants,'plant',decor.plant)+'</div>'+
   (care?'<div class="o-plant-care" data-health="'+health+'"><span>'+care+'</span>'+
    (health==='dead'?'<button type="button" data-desk-operation="replant">重新種植</button>':health==='thirsty'?'<button type="button" data-desk-operation="water">澆水</button>':'')+'</div>':'')+'</section>'+
   '<section data-desk-aquarium><h3>魚缸</h3><div class="o-desk-choices">'+choices(deskFish,'fish',decor.fish)+'</div>'+
   (decor.fish?'<div class="o-plant-care" data-health="'+aquarium+'"><span>'+(aquarium==='dead'?'魚已死亡':aquarium==='fresh'?'今天已餵食':'今天還沒餵魚')+'</span>'+
    (aquarium==='dead'?'<button type="button" data-desk-operation="restock">重新養魚</button>':aquarium==='hungry'?'<button type="button" data-desk-operation="feed">餵魚</button>':'')+'</div>':'')+'</section>'+
   '<button type="button" class="o-desk-arrange" data-desk-arrange>調整擺放位置</button>';
 }
 const pointFromEvent=(surface,event)=>{
  const rect=surface.getBoundingClientRect(),metrics=deskSurface(zone);
  return snapDeskPoint(((event.clientX-rect.left)/rect.width-.5)*metrics.width,((event.clientY-rect.top)/rect.height-.5)*metrics.depth);
 };
 content.addEventListener('pointerdown',event=>{
  if(!arranging||busy||event.button!==0)return;
  const surface=event.target.closest('.o-desk-layout-surface');
  if(!surface)return;
  const marker=event.target.closest('[data-desk-marker]');
  if(marker)selected=marker.dataset.deskMarker;
  if(!selected)return;
  const start=pointFromEvent(surface,event),origin=positions[selected];
  drag={surface,marker,kind:selected,offsetX:marker?origin.x-start.x:0,offsetZ:marker?origin.z-start.z:0};
  surface.setPointerCapture(event.pointerId);
 });
 content.addEventListener('pointermove',event=>{
  if(!drag?.marker)return;
  const point=pointFromEvent(drag.surface,event),metrics=deskSurface(zone);
  const x=point.x+drag.offsetX,z=point.z+drag.offsetZ;
  drag.marker.style.left=((x/metrics.width+.5)*100)+'%';
  drag.marker.style.top=((z/metrics.depth+.5)*100)+'%';
  drag.marker.classList.toggle('blocked',!fitsDesk(zone,drag.kind,{x,z},positions));
 });
 content.addEventListener('pointerup',event=>{
  if(!drag)return;
  const {surface,kind,offsetX,offsetZ}=drag,point=pointFromEvent(surface,event);
  drag=null;
  place(kind,snapDeskPoint(point.x+offsetX,point.z+offsetZ));
  renderPlacement();
 });
 content.addEventListener('pointercancel',()=>{if(drag){drag=null;renderPlacement();}});
 content.addEventListener('keydown',event=>{
  const marker=event.target.closest('[data-desk-marker]');
  const delta={ArrowUp:[0,-.025],ArrowDown:[0,.025],ArrowLeft:[-.025,0],ArrowRight:[.025,0]}[event.key];
  if(!marker||!delta||busy)return;
  event.preventDefault();
  selected=marker.dataset.deskMarker;
  const point=positions[selected];
  place(selected,snapDeskPoint(point.x+delta[0],point.z+delta[1]));
  renderPlacement();
  content.querySelector('[data-desk-marker="'+selected+'"]')?.focus();
 });
 dialog.addEventListener('click',async event=>{
  const target=event.target.closest('button');
  if(!target||busy)return;
  if(target.hasAttribute('data-desk-close')){dialog.close();return;}
  if(target.hasAttribute('data-desk-arrange')){
   positions=resolveDeskLayout(zone,read());
   selected=Object.keys(positions)[0]||null;
   arranging=true;
   message.textContent='';
   render();
   return;
  }
  if(target.hasAttribute('data-desk-arrange-back')){
   arranging=false;message.textContent='';render();return;
  }
  if(target.hasAttribute('data-desk-reset-position')){
   positions=resolveDeskLayout(zone,{...read(),positions:{}});
   message.textContent='';render();return;
  }
  if(target.dataset.deskMarker){selected=target.dataset.deskMarker;renderPlacement();content.querySelector('[data-desk-marker="'+selected+'"]')?.focus();return;}
  const operation=target.dataset.deskOperation;
  if(!editable||!operation||target.getAttribute('aria-pressed')==='true')return;
  const item=target.dataset.item||null;
  if(operation==='plant'&&read().plant){
   const ok=window.confirm(item?'換盆會開始照顧新的植物。要更換嗎？':'要收起這盆植物嗎？');
   if(!ok)return;
  }
  busy=true;
  for(const button of dialog.querySelectorAll('button'))button.disabled=true;
  message.textContent='儲存中…';
  try{
   await change(operation,operation==='placement'?positions:item);
   if(!dialog.isConnected)return;
   render();
   message.textContent=operation==='water'?'已澆水':operation==='feed'?'已餵魚':operation==='replant'?'已重新種植':operation==='placement'?'已儲存位置':'已更新桌面';
   const next=[...content.querySelectorAll('button')].find(b=>b.dataset.deskOperation===operation&&b.dataset.item===(item||''));
   (next||dialog.querySelector('footer button')).focus();
  }catch(error){if(dialog.isConnected)message.textContent=error.message||'儲存失敗';}
  finally{busy=false;for(const button of dialog.querySelectorAll('button'))button.disabled=false;}
 });
 dialog.addEventListener('cancel',event=>{if(busy)event.preventDefault();});
 dialog.addEventListener('close',()=>{dialog.remove();onClose();},{once:true});
 render();
 dialog.showModal();
 if(waterFirst)dialog.querySelector(waterFirst==='fish'?'[data-desk-operation=restock]':'[data-desk-plants] button[data-desk-operation=water], [data-desk-plants] button[data-desk-operation=replant]')?.focus();
 return {dialog,refresh:()=>{if(!busy&&!arranging&&dialog.open)render();}};
}
