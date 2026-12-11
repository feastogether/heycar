(function(){'use strict';
 const escape=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),labels={queued:'等待列印',claimed:'正在送印',spooled:'已送印',failed:'送印失敗',uncertain:'結果待核對',cancelled:'已取消'};let active;
 const isOnline = station => station.active&&Boolean(station.last_seen_at)&&Date.now()-Date.parse(station.last_seen_at)<90000;
 const stationStatus = station => !station.active?'已停用':!isOnline(station)?'未連線':!station.original_sticker?'需更新列印站':'可列印';
 function modal(title,html){const d=document.createElement('dialog');d.className='mail-print-dialog';d.setAttribute('aria-label',title);d.innerHTML='<header><h3>'+escape(title)+'</h3><button type="button" data-mp-close aria-label="關閉">×</button></header><div class="mail-print-body">'+html+'</div>';document.body.append(d);d.addEventListener('click',e=>{if(e.target.closest('[data-mp-close]')){d.close();d.remove();}});d.addEventListener('cancel',e=>{e.preventDefault();d.close();d.remove();});d.showModal();return d;}
 async function outside(d,fn){d.close();try{return await fn();}finally{if(d.isConnected&&!d.open)d.showModal();}}
 function ensureStyles(){if(!document.getElementById('mailPrintCSS')){const link=document.createElement('link');link.id='mailPrintCSS';link.rel='stylesheet';link.href='./assets/mail-printing.css?v=20261211-sticker2';document.head.append(link);}}
 async function mount(root,options){if(!root)return;active={root,options,data:null,pair:null,requests:new Map()};const context=active;ensureStyles();root.innerHTML='<div class="mail-print-tools"><strong>遠端貼紙</strong><span data-mp-summary>載入列印站…</span><button type="button" data-mp-jobs>列印狀態</button>'+(options.isRoot?'<button type="button" data-mp-pair>配對列印站</button>':'')+'<button type="button" data-mp-refresh aria-label="重新整理列印站">↻</button></div>';
 async function refresh(){try{const data=await options.api('mail_print_list');if(!root.isConnected||active!==context)return;context.data=data;for(const cell of root.closest('.admin-workspace')?.querySelectorAll('[data-mail-print-status]')||[]){const job=data.jobs?.find(j=>j.shipment_id===cell.dataset.mailPrintStatus);if(job)cell.textContent='遠端：'+labels[job.status];}root.querySelector('[data-mp-summary]').textContent=(data.stations||[]).filter(s=>s.active).map(s=>s.name+' · '+stationStatus(s)).join('／')||'尚未配對列印站';}catch(e){if(root.isConnected)root.querySelector('[data-mp-summary]').textContent=e.message;}}
 context.refresh=refresh;root.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;try{
 if(b.hasAttribute('data-mp-refresh')){b.disabled=true;await refresh();}
 if(b.hasAttribute('data-mp-pair')){const name=await options.prompt('列印站名稱','Surface Xprint','配對列印站');if(!name?.trim())return;if(!context.pair||context.pair.name!==name.trim())context.pair={request_id:crypto.randomUUID(),name:name.trim(),station_secret:Array.from(crypto.getRandomValues(new Uint8Array(32)),v=>v.toString(16).padStart(2,'0')).join('')};const pair=context.pair;await options.api('mail_print_create',pair);const d=modal('Surface 列印站配對','<p>在 Surface 的「HEYCAR 標籤列印站」貼上配對碼，選擇 Xprint，儲存後先試印一張。</p><label>配對碼<input type="password" data-mp-code readonly></label><button type="button" data-mp-copy>複製配對碼</button><p data-mp-message role="status"></p>');d.querySelector('[data-mp-code]').value=pair.request_id+'.'+pair.station_secret;d.querySelector('[data-mp-copy]').onclick=async()=>{try{await navigator.clipboard.writeText(d.querySelector('[data-mp-code]').value);d.querySelector('[data-mp-message]').textContent='已複製，請只貼到指定的 Surface 列印站';}catch{d.querySelector('[data-mp-code]').select();d.querySelector('[data-mp-message]').textContent='請按 Ctrl+C 複製';}};context.pair=null;await refresh();}
 if(b.hasAttribute('data-mp-jobs')){await refresh();showJobs(context);}
 }catch(e){await options.alert(e.message,'列印站');}finally{b.disabled=false;}});await refresh();}
 function showJobs(context){const {data,options}=context;if(!data)return;const d=modal('遠端列印狀態','<div data-mp-jobs-body></div><button type="button" data-mp-reload>重新整理</button>');function paint(){const data=context.data;d.querySelector('[data-mp-jobs-body]').innerHTML='<div class="mail-print-stations">'+(data.stations||[]).map(s=>'<div><strong>'+escape(s.name)+'</strong><small>'+escape(s.printer_name||'尚未設定 Windows 印表機')+' · '+stationStatus(s)+'</small>'+(options.isRoot?'<div class="mail-print-station-actions"><button type="button" data-mp-rename="'+escape(s.id)+'">改名稱</button>'+(s.active?'<button type="button" data-mp-revoke="'+escape(s.id)+'">停用</button>':'')+'<button type="button" data-mp-remove="'+escape(s.id)+'">刪除</button></div>':'')+'</div>').join('')+'</div><div class="mail-print-jobs">'+(data.jobs||[]).map(j=>'<article><strong>'+escape(options.shipments.find(s=>s.id===j.shipment_id)?.contact_name||'寄件貼紙')+'</strong><span>'+escape(labels[j.status])+'</span><small>'+escape(new Date(j.created_at).toLocaleString('zh-TW',{timeZone:'Asia/Taipei'}))+' · '+escape(j.paper)+' mm</small>'+(j.error?'<p>'+escape(j.error)+'</p>':'')+(j.status==='queued'?'<button type="button" data-mp-cancel="'+j.id+'">取消</button>':'')+(j.status==='uncertain'&&options.isRoot?'<button type="button" data-mp-resolve="'+j.id+'">核對結果</button>':'')+'</article>').join('')+'</div>';}paint();d.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;try{b.disabled=true;if(b.hasAttribute('data-mp-reload')){await context.refresh();paint();}
 if(b.dataset.mpRename){
  const station=context.data.stations.find(s=>s.id===b.dataset.mpRename);
  const name=await outside(d,()=>options.prompt('輸入列印站的新名稱',station?.name||'','改列印站名稱'));
  if(name?.trim()){await options.api('mail_print_rename',{station_id:b.dataset.mpRename,name:name.trim()});await context.refresh();paint();}
 }
 if(b.dataset.mpRemove&&await outside(d,()=>options.confirm('刪除後該列印站不能再接單。等待中的工作會取消，已有列印紀錄會保留。','刪除列印站'))){
  await options.api('mail_print_remove',{station_id:b.dataset.mpRemove});await context.refresh();paint();
 }
if(b.dataset.mpRevoke&&await outside(d,()=>options.confirm('停用後 Surface 不能再取件；已開始的工作仍需核對是否出紙。','停用列印站'))){await options.api('mail_print_revoke',{station_id:b.dataset.mpRevoke});await context.refresh();paint();}if(b.dataset.mpCancel&&await outside(d,()=>options.confirm('取消這張尚未送印的標籤？','取消列印'))){await options.api('mail_print_cancel',{job_id:b.dataset.mpCancel});await context.refresh();paint();}if(b.dataset.mpResolve){const reason=await outside(d,()=>options.prompt('請填核對結果與原因；已實際出紙請填「已出紙：原因」，否則填「未出紙：原因」','','核對列印結果'));if(!reason||!/^已出紙：.+|^未出紙：.+/.test(reason))return;await options.api('mail_print_resolve',{job_id:b.dataset.mpResolve,outcome:reason.startsWith('已出紙：')?'spooled':'cancelled',reason});await context.refresh();paint();}}catch(e){await outside(d,()=>options.alert(e.message,'列印工作'));}finally{if(b.isConnected)b.disabled=false;}});}
 function showStickerPreview(dialog, body, row){
  const preview=body.querySelector('[data-mp-sticker-preview]');
  const frame=preview.querySelector('iframe');
  frame.srcdoc=window.HeycarMailSticker.render(row);
  const resize=()=>{
   const width=preview.clientWidth;
   if(width)frame.style.transform='scale('+(width/(150*96/25.4))+')';
  };
  const observer=new ResizeObserver(resize);
  observer.observe(preview);resize();
  dialog.addEventListener('close',()=>observer.disconnect(),{once:true});
 }
 async function openShipment(id,owner,options){
  ensureStyles();
  const c=owner?{root:owner,options,requests:new Map(),refresh:async()=>{}}:active;
  const d=modal('Xprint 遠端貼紙','<p role="status">正在查詢列印站…</p>');
  const body=d.querySelector('.mail-print-body');
  const row=c?.options.shipments.find(item=>item.id===id);
  if(!row){body.textContent='找不到這筆寄件，請重新整理後再試。';return;}
  body.innerHTML='<figure class="mail-sticker-preview"><figcaption>原版貼紙 · 150 × 100 mm 橫式</figcaption><div data-mp-sticker-preview><iframe title="寄件橫式貼紙預覽" sandbox tabindex="-1"></iframe></div></figure><div data-mp-sticker-controls><p role="status">正在查詢列印站…</p></div>';
  showStickerPreview(d,body,row);
  const controls=body.querySelector('[data-mp-sticker-controls]');


  let data;
  try{data=await c.options.api('mail_print_list');}
  catch(error){controls.textContent='無法取得列印站：'+error.message;return;}
  if(!d.isConnected)return;
  const stations=(data.stations||[]).filter(station=>station.active);
  const ready=stations.filter(station=>isOnline(station)&&station.original_sticker);
  const pending=(data.jobs||[]).find(job=>job.shipment_id===id&&job.status==='queued');
  const previous=(data.jobs||[]).some(job=>job.shipment_id===id&&['claimed','spooled','uncertain'].includes(job.status));
  if(!ready.length||pending){
   const stationList=stations.length?'<ul>'+stations.map(station=>'<li>'+escape(station.name)+' · '+stationStatus(station)+'</li>').join('')+'</ul>':'';
   const message=pending?'這筆寄件已有等待列印的工作。若紙張或列印站選錯，請先在「列印狀態」取消該筆，再重新送印。'
    :!stations.length?'尚未配對列印站，請從寄信管理新增配對。'
    :stations.some(isOnline)?'請在 Go 1 更新標籤列印站，再按「開始接單」。':'請開啟 Go 1 的標籤列印站，再按「開始接單」。';
   controls.innerHTML='<p role="status">'+escape(message)+'</p>'+stationList;
   return;
  }
  controls.innerHTML='<form><label>列印站<select name="station">'+ready.map(station=>'<option value="'+escape(station.id)+'">'+escape(station.name)+'</option>').join('')+'</select></label><input type="hidden" name="paper" value="150x100"><label>補印原因（重印時填寫）<input name="reason" maxlength="500" '+(previous?'required minlength="3"':'')+'></label><p data-mp-error role="status"></p><button class="primary-btn" type="submit">送出貼紙</button></form>';
  let busy=false;
  const form=body.querySelector('form'),button=form.querySelector('[type=submit]');
  form.onsubmit=async event=>{
   event.preventDefault();
   if(busy)return;
   const station_id=form.elements.station.value,paper=form.elements.paper.value,key=id+'|'+station_id+'|'+paper;
   if(!c.requests.has(key))c.requests.set(key,crypto.randomUUID());
   busy=true;button.disabled=true;button.textContent='正在排入佇列…';
   const message=form.querySelector('[data-mp-error]');message.textContent='';
   try{
    await c.options.api('mail_print_enqueue',{shipment_id:id,station_id,paper,reason:form.elements.reason.value.trim(),request_id:c.requests.get(key)});
    c.requests.delete(key);
    if(d.isConnected)form.innerHTML='<strong>已排入列印佇列</strong><p>可從「列印狀態」確認 Go 1 是否已送印。</p>';
    await c.refresh();
   }catch(error){
    if(d.isConnected){message.textContent=error.message;button.disabled=false;button.textContent='送出貼紙';}
   }finally{busy=false;}
  };
 }
 window.HeycarMailPrinting={mount,openShipment};
})();
