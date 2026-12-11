(function(){'use strict';const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));let todayCache;
function invalidate(){if(todayCache){todayCache.at=0;todayCache.version++;}document.dispatchEvent(new Event('service-management-changed'));}
function exceptionCache(identity){
 if(!todayCache||todayCache.identity!==identity)todayCache={identity,at:0,data:null,pending:null,version:0};
 return todayCache;
}
async function readExceptions(api,cache,force=false){
 if(!force&&cache.data&&Date.now()-cache.at<60000)return cache.data;
 const version=cache.version;
 if(!cache.pending){
  cache.pending=api('service_today_pending',{page:1}).then(data=>{
   if(version===cache.version){cache.data=data;cache.at=Date.now();}
  }).finally(()=>{cache.pending=null;});
 }
 await cache.pending;
 return cache.at?cache.data:readExceptions(api,cache,true);
}
function mountToday(root,options){
 if(!root||root.dataset.mounted)return;
 root.dataset.mounted='1';
 const cache=exceptionCache(options.identity);
 async function load(force){
  try{
   const data=await readExceptions(options.api,cache,force);
   if(!root.isConnected||cache!==todayCache)return;
   root.innerHTML=data.eligible?'<button type="button" class="service-today-card" aria-label="保養異況 '+data.count+' 件"><span>保養異況</span><strong>'+data.count+'</strong></button>':'';
   root.querySelector('button')?.addEventListener('click',()=>openExceptions(options));
  }catch{
   if(root.isConnected){
    root.innerHTML='<button type="button" class="ghost-btn" aria-label="保養異況載入失敗，重試">↻</button>';
    root.querySelector('button').onclick=()=>void load(true);
   }
  }
 }
 const listeners=new AbortController();
 function refresh(event){
  if(!root.isConnected){listeners.abort();return;}
  if(document.visibilityState==='visible'&&(event.type!=='service-management-tick'||cache.data?.eligible))void load(event.type==='service-management-changed');
 }
 document.addEventListener('service-management-changed',refresh,{signal:listeners.signal});
 document.addEventListener('service-management-tick',refresh,{signal:listeners.signal});
 window.addEventListener('focus',refresh,{signal:listeners.signal});
 void load(false);
}
function openExceptions({api,identity,canReview,onReview}){
 if(document.querySelector('.service-today-dialog[open]'))return;
 const cache=exceptionCache(identity),d=document.createElement('dialog');
 d.className='service-today-dialog';
 d.setAttribute('aria-label','保養異況');
 d.innerHTML='<header><strong>保養異況</strong><button type="button" class="ghost-btn" data-refresh aria-label="重新整理">↻</button></header><div class="service-today-body" aria-live="polite">載入中…</div><form class="service-exception-form" hidden><strong data-review-title></strong><label data-review-reason>說明<input name="reason" maxlength="500"></label><p role="alert" data-review-error></p><div class="actions"><button type="button" class="ghost-btn" data-back>返回</button><button class="primary-btn" type="submit" data-confirm-review>確認</button></div></form><footer><button type="button" class="ghost-btn" data-prev>上一頁</button><span></span><button type="button" class="ghost-btn" data-next>下一頁</button><button type="button" class="ghost-btn" data-close>關閉</button></footer>';
 document.body.append(d);
 d.showModal();
 d.onclose=()=>d.remove();
 const body=d.querySelector('.service-today-body'),form=d.querySelector('form'),reason=form.elements.reason;
 const labels={approve:'核准取消',reject:'駁回取消',acknowledge:'確認已查核'};
 let page=1,busy=false,rows=[],selected=null,request=null;
 async function show(){
  if(busy)return;
  busy=true;
  try{
   const data=await api('service_today_pending',{page,management:true});
   if(!d.isConnected)return;
   if(!data.eligible){body.textContent='目前無法查看保養異況。';return;}
   const total=data.total??data.count;
   if(page>1&&total<=(page-1)*50){page--;busy=false;return await show();}
   rows=data.rows;
   body.innerHTML='<p>取消待審核 '+(data.cancel_count??0)+' 件 · 尚未回報 '+(data.unreported_count??total)+' 件</p><div class="service-today-table"><table><thead><tr><th>異況</th><th>排程</th><th>車牌／駕駛</th><th>保養廠及內容</th><th>操作</th></tr></thead><tbody>'+rows.map((r,i)=>{
    const cancellation=r.kind==='cancel_request';
    const button=(decision,style='ghost-btn')=>'<button type="button" class="'+style+'" data-review="'+decision+'" data-index="'+i+'">'+labels[decision]+'</button>';
    return '<tr><td><strong>'+ (cancellation?'取消待審核':'尚未回報')+'</strong></td><td>'+esc(r.date||'未定日期')+'<br>'+esc(r.time?.slice(0,5)||'未指定')+'</td><td><strong>'+esc(r.plate_no||'未指定')+'</strong><br>'+esc(r.driver_name)+'</td><td>'+esc(r.vendor)+'<br>'+esc(r.content)+(cancellation?'<p>申請原因：'+esc(r.reason)+'</p>':'')+'</td><td><div class="actions">'+(canReview?(cancellation?button('approve','primary-btn')+button('reject'):button('acknowledge')):'')+'</div></td></tr>';
   }).join('')+(rows.length?'':'<tr><td colspan="5">目前沒有待處理的保養異況</td></tr>')+'</tbody></table></div>';
   d.querySelector('footer span').textContent=page+' / '+Math.max(1,Math.ceil(total/50));
   d.querySelector('[data-prev]').disabled=page===1;
   d.querySelector('[data-next]').disabled=page*50>=total;
   if(page===1 && data.badge_eligible!==false){cache.data=data;cache.at=Date.now();}
  }catch(error){body.textContent=error.message;}
  finally{busy=false;}
 }
 function dismissReview(){selected=null;request=null;form.hidden=true;form.reset();}
 d.onclick=e=>{
  const b=e.target.closest('button');if(!b||busy)return;
  if(b.hasAttribute('data-close')){d.close();return;}
  if(b.hasAttribute('data-back')){dismissReview();return;}
  if(b.dataset.review){
   selected={row:rows[Number(b.dataset.index)],decision:b.dataset.review};
   request=null;
   form.reset();form.hidden=false;
   form.querySelector('[data-review-title]').textContent=labels[selected.decision]+' · '+(selected.row.plate_no||selected.row.driver_name);
   form.querySelector('[data-review-error]').textContent='';
   reason.required=selected.decision!=='approve';
   form.querySelector('[data-review-reason]').hidden=!reason.required;
   (reason.required?reason:form.querySelector('[data-confirm-review]')).focus();
   return;
  }
  if(!b.matches('[data-prev],[data-next],[data-refresh]'))return;
  dismissReview();
  if(b.hasAttribute('data-prev'))page--;
  if(b.hasAttribute('data-next'))page++;
  void show();
 };
 form.onsubmit=async event=>{
  event.preventDefault();
  if(!selected||busy)return;
  const note=reason.value.trim(),{row,decision}=selected;
  if(!request||request.note!==note)request={id:crypto.randomUUID(),note};
  const submit=form.querySelector('[type=submit]');
  busy=true;submit.disabled=true;
  try{
   const result=await api('review_service_exception',{id:row.id,source:row.source,decision,reason:note,request_id:request.id,expected_updated_at:row.revision??null});
   dismissReview();
   onReview?.(result);
   busy=false;
   await show();
  }catch(error){form.querySelector('[data-review-error]').textContent=error.message;}
  finally{busy=false;submit.disabled=false;}
 };
 d.addEventListener('cancel',e=>{if(busy)e.preventDefault();});
 void show();
}

function quickBom({row,form,api,supplierOptions,onPart}){form.querySelector('.service-bom-quick')?.remove();const box=document.createElement('section');box.className='service-bom-quick';box.innerHTML='<h4>沒有符合品項 · 快速新增 BOM</h4><div class="service-quick-grid">'+supplierOptions.replace(/name="supplier"/,'data-quick-field="supplier"')+'<label>料號<input data-quick-field="part_no" maxlength="100" value="'+esc(row.querySelector('[data-service-part-field=part_no]').value)+'"></label><label>名稱<input data-quick-field="name" maxlength="200" value="'+esc(row.querySelector('[data-service-part-field=name]').value)+'"></label><label>單價<input data-quick-field="unit_price" type="number" min="0" step="0.01" value="'+esc(row.querySelector('[data-service-part-field=unit_price]').value||'0')+'"></label></div><div class="actions"><span role="status"></span><button class="ghost-btn" type="button" data-no>取消</button><button class="primary-btn" type="button" data-create>建立並使用</button></div>';row.after(box);box.scrollIntoView({block:'nearest'});let busy=false,request=crypto.randomUUID(),unknown='';form.dataset.bomCreating='1';box.onkeydown=e=>{if(e.key==='Enter')e.preventDefault();};
 const finish=()=>{delete form.dataset.bomCreating;box.remove();};box.querySelector('[data-no]').onclick=()=>{if(!busy)finish();};box.querySelector('[data-create]').onclick=async()=>{if(busy)return;const record=Object.fromEntries([...box.querySelectorAll('[data-quick-field]')].map(el=>[el.dataset.quickField,el.value.trim()])),signature=JSON.stringify(record),status=box.querySelector('[role=status]');if(unknown&&unknown!==signature){status.textContent='上次送出結果尚未確認，請以原內容重試';return;}busy=true;const controls=[...form.querySelectorAll('.modal-actions button'),...box.querySelectorAll('button,input,select')].map(el=>[el,el.disabled]);controls.forEach(([el])=>el.disabled=true);form.dataset.saving='true';status.textContent='正在建立…';try{const r=await api('bom_quick_create',{request_id:request,record});onPart(r.part);finish();}catch(e){if(e.status>=400&&e.status<500){request=crypto.randomUUID();unknown='';}else unknown=signature;status.textContent=e.message;}finally{busy=false;form.dataset.saving='false';controls.forEach(([el,disabled])=>el.disabled=disabled);}};}

function bindAdminCompletion(form,item,{api}){const select=form.querySelector('[name=status]');if(!select||!item.id||item.batch_id)return;const area=document.createElement('section');area.className='service-admin-completion field full';area.innerHTML='<h4>後台完成回報</h4><label>完成里程（km）<input type="number" min="0" max="10000000" step="1" data-admin-odometer value="'+esc(item.completed_odometer??'')+'"></label><label class="service-photo-choice"><input type="checkbox" data-admin-attach>上傳完成照片（可選）</label><button class="ghost-btn" type="button" data-admin-photos hidden>選擇／拍攝照片</button><span data-admin-photo-count></span><p>若需改派或調整保養資料，請先儲存，再標示完成。</p>';form.querySelector('.modal-form-body').append(area);form.serviceCompletionPhotos=[];const sync=()=>{area.hidden=select.value!=='completed'||item.status==='completed';};sync();select.addEventListener('change',sync);area.querySelector('[data-admin-attach]').onchange=e=>{area.querySelector('[data-admin-photos]').hidden=!e.target.checked;};area.querySelector('[data-admin-photos]').onclick=()=>window.HeycarBenefits.capture({api,purpose:'service',referenceId:item.id,title:'後台保養完成照片（位置選填）',slots:window.HeycarBenefits.photoSlots,optional:true,initialOdometer:area.querySelector('[data-admin-odometer]').value||null,onSave:async(photos,odometer)=>{form.serviceCompletionPhotos=photos;area.querySelector('[data-admin-odometer]').value=odometer;area.querySelector('[data-admin-photo-count]').textContent='已選 '+photos.length+' 張';}});}
window.HeycarServiceManagement={mountToday,openExceptions,quickBom,bindAdminCompletion,invalidate};})();
