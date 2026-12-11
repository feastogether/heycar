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

const taipeiDay = new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Taipei'});
export const deskDay = (date=new Date()) => taipeiDay.format(date);
export function plantHealth(plant,wateredOn,day=deskDay()){
 if(!plant)return 'empty';
 const days=(Date.parse(day)-Date.parse(wateredOn))/86400000;
 if(days>=2)return 'dead';
 return days===1?'thirsty':'fresh';
}

export function openDeskDrawer(host,{name,editable,read,change,onClose,waterFirst}){
 const dialog=document.createElement('dialog');
 dialog.className='o-feature-dialog o-desk-drawer';
 dialog.setAttribute('aria-label','桌面抽屜');
 dialog.innerHTML='<header><h2>桌面抽屜</h2><button type="button" data-desk-close aria-label="關閉">×</button></header><div class="o-feature-body" data-desk-content></div><footer><p data-desk-message role="status"></p><button type="button" data-desk-close>完成</button></footer>';
 dialog.querySelector('h2').textContent=name?name+'的桌面抽屜':'桌面抽屜';
 host.append(dialog);

 const content=dialog.querySelector('[data-desk-content]');
 const message=dialog.querySelector('[data-desk-message]');
 let busy=false;
 function render(){
  const decor=read();
  const health=plantHealth(decor.plant,decor.watered_on);
  if(!editable){
   const toy=deskToys.find(item=>item.id===decor.toy)?.name||'未擺設';
   const plant=deskPlants.find(item=>item.id===decor.plant)?.name||'未種植';
   content.textContent=toy+' · '+plant;
   return;
  }
  const choices=(items,operation,current)=>[...items,{id:'',name:'不擺放',color:'#d9ded8'}].map(item=>
   '<button type="button" class="o-desk-choice" data-desk-operation="'+operation+'" data-item="'+item.id+'" aria-pressed="'+(item.id===(current||''))+'"><i style="--swatch:'+item.color+'"></i><span>'+item.name+'</span></button>'
  ).join('');
  const care=health==='dead'?'盆栽已枯死':health==='thirsty'?'今天還沒澆水':health==='fresh'?'今天已澆水':'';
  content.innerHTML='<section><h3>桌上公仔</h3><div class="o-desk-choices">'+choices(deskToys,'toy',decor.toy)+'</div></section>'+
   '<section data-desk-plants><h3>盆栽</h3><div class="o-desk-choices">'+choices(deskPlants,'plant',decor.plant)+'</div>'+
   (care?'<div class="o-plant-care" data-health="'+health+'"><span>'+care+'</span>'+
    (health==='dead'?'<button type="button" data-desk-operation="replant">重新種植</button>':health==='thirsty'?'<button type="button" data-desk-operation="water">澆水</button>':'')+'</div>':'')+'</section>';
 }
 dialog.addEventListener('click',async event=>{
  const target=event.target.closest('button');
  if(!target||busy)return;
  if(target.hasAttribute('data-desk-close')){dialog.close();return;}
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
   await change(operation,item);
   if(!dialog.isConnected)return;
   render();
   message.textContent=operation==='water'?'已澆水':operation==='replant'?'已重新種植':'已更新桌面';
   const next=[...content.querySelectorAll('button')].find(b=>b.dataset.deskOperation===operation&&b.dataset.item===(item||''));
   (next||dialog.querySelector('footer button')).focus();
  }catch(error){if(dialog.isConnected)message.textContent=error.message||'儲存失敗';}
  finally{busy=false;for(const button of dialog.querySelectorAll('button'))button.disabled=false;}
 });
 dialog.addEventListener('cancel',event=>{if(busy)event.preventDefault();});
 dialog.addEventListener('close',()=>{dialog.remove();onClose();},{once:true});
 render();
 dialog.showModal();
 if(waterFirst)dialog.querySelector('[data-desk-plants] button[data-desk-operation=water], [data-desk-plants] button[data-desk-operation=replant]')?.focus();
 return {dialog,refresh:()=>{if(!busy&&dialog.open)render();}};
}
