(function(){
 'use strict';
 let cache=null;
 const freshFilters=()=>({query:'',status:'',type:'',dealer:'',from:'',to:'',page:1});
 function invalidate(){if(cache){cache.at=0;cache.directoryAt=0;cache.version++;}}
 function mount(root,ctx){
  const {api,identity,escapeHtml,fmtDate,table,statusBadge,rowActions,attachmentLink,today,alert,onRows}=ctx;
  if(!cache||cache.identity!==identity)cache={identity,filters:freshFilters(),data:null,drivers:[],dealers:[],at:0,directoryAt:0,version:0};
  const mine=cache;
  const driverName=id=>mine.drivers.find(row=>row.id===id)?.name||mine.data?.rows.find(row=>row.driver_id===id)?.driver_name||'未指定';
  let busy=false;
  function adminPayments(){
    const view=cache.filters,data=cache.data;
    const drivers=new Map(cache.drivers.map(row=>[row.id,row])),dealers=cache.dealers,types=data.types||[],rows=data.rows||[];
    const pages=Math.max(1,Math.ceil(data.total/50)),amount=Number(data.pending_amount||0),pending={length:data.pending_count};view.page=data.page;
    const opts=(values,value)=>values.map(([key,label])=>`<option value="${escapeHtml(key)}" ${value===key?'selected':''}>${escapeHtml(label)}</option>`).join('');
    return `<section class="payments-workspace"><div class="section-head"><h2>費用管理</h2><div class="actions"><button class="ghost-btn" type="button" data-payment-refresh aria-label="重新整理">↻</button><button class="primary-btn" data-modal="paymentNotice">新增費用通知</button></div></div>
      <form id="paymentSearchForm" class="payment-search"><input name="query" type="search" aria-label="搜尋費用" placeholder="車牌、姓名、手機或費用內容" value="${escapeHtml(view.query)}">
      <select name="dealer" aria-label="所屬車商">${opts([['','全部車商'],...dealers.map(row=>[row.id,row.name])],view.dealer)}</select>
      <select name="type" aria-label="費用類型">${opts([['','全部類型'],...types.map(type=>[type,type])],view.type)}</select>
      <select name="status" aria-label="費用狀態">${opts([['','全部狀態'],['pending','待確認'],['paid','已確認'],['returned','已退回']],view.status)}</select>
      <div class="payment-dates"><label>日期起<input name="from" type="date" value="${escapeHtml(view.from)}"></label><label>日期迄<input name="to" type="date" value="${escapeHtml(view.to)}"></label></div>
      <div class="payment-filter-actions"><button class="ghost-btn" type="submit">查詢</button><button class="ghost-btn" type="button" data-payment-reset>重設</button></div></form>
      <div class="payment-summary"><span>符合條件 <strong>${data.total}</strong> 筆</span><span>待確認 <strong>${pending.length}</strong> 筆</span><span>待確認金額 <strong>NT$ ${amount.toLocaleString()}</strong></span><span class="payment-page-label">第 ${view.page} / ${pages} 頁</span></div>
      ${table(['駕駛／目前車牌','費用類型','金額','日期','內容','狀態','操作'],rows.map(row=>{
        const driver=drivers.get(row.driver_id),dealer=dealers.find(item=>item.id===driver?.dealer_partner_id),overdue=row.status==='pending'&&row.fee_type!=='薪資'&&row.due_date&&String(row.due_date).slice(0,10)<today();
        return [`<strong class="payment-driver-name">${escapeHtml(driverName(row.driver_id))}</strong><span class="payment-plates">${(row.plates||driver?.plates||[]).map(plate=>`<span>${escapeHtml(plate)}</span>`).join('')}</span><small class="payment-dealer">${escapeHtml(dealer?.name||'未指定車商')}</small>`,escapeHtml(row.fee_type||'其他'),`<strong class="payment-amount">NT$ ${Number(row.amount||0).toLocaleString()}</strong>`,`${escapeHtml(fmtDate(row.due_date))}${overdue?'<small class="payment-overdue">逾期未確認</small>':''}`,`<div class="payment-content" title="${escapeHtml(row.content||'')}">${escapeHtml(row.content||'—')}</div>${attachmentLink(row)}`,(row.payment_state&&row.payment_state!=='legacy'?'<span class="payment-workflow-state">'+escapeHtml(window.HeycarOfficeFeatures.paymentLabel(row))+'</span>':statusBadge(row.status)),'<div class="payment-flow-actions">'+(['legacy','awaiting_payment','informational','deduction_requested',undefined].includes(row.payment_state)?rowActions('paymentNotice','payment_notices',row.id):'')+window.HeycarOfficeFeatures.adminPaymentActions(row)+'</div>'];
      }),'payment-table')}
      <footer class="payment-pagination"><span>每頁 50 筆 · ${view.page} / ${pages}</span><button class="ghost-btn" data-payment-page="${view.page-1}" ${view.page===1?'disabled':''}>上一頁</button><button class="ghost-btn" data-payment-page="${view.page+1}" ${view.page===pages?'disabled':''}>下一頁</button></footer></section>`;
  }


  function paint(){if(root.isConnected)root.innerHTML=mine.data?adminPayments():'<p class="empty" role="status">正在載入費用…</p>';}
  async function load(){if(busy)return;const version=mine.version;busy=true;root.setAttribute('aria-busy','true');
   try{const result=await api('payment_page',{page:mine.filters.page,filters:mine.filters,directory:!mine.directoryAt||Date.now()-mine.directoryAt>300000});if(cache!==mine||mine.version!==version)return;mine.data=result;mine.filters.page=result.page;if(result.drivers){mine.drivers=result.drivers;mine.directoryAt=Date.now();}if(result.dealers)mine.dealers=result.dealers;mine.at=Date.now();onRows(result.rows);paint();}
   catch(error){if(root.isConnected)root.innerHTML='<div class="empty" role="alert">'+escapeHtml(error.message)+'<button class="ghost-btn" data-payment-retry>重試</button></div>';}
   finally{busy=false;root.removeAttribute('aria-busy');if(cache===mine&&mine.version!==version&&root.isConnected)void load();}
  }
  root.addEventListener('submit',event=>{if(event.target.id!=='paymentSearchForm')return;event.preventDefault();event.stopPropagation();if(busy)return;const values=Object.fromEntries(new FormData(event.target));if(values.from&&values.to&&values.from>values.to){void alert('起日不能晚於迄日','日期範圍');return;}mine.filters={...values,query:String(values.query||'').trim(),page:1};mine.version++;void load();});
  root.addEventListener('click',async event=>{const op=event.target.closest('[data-payment-op]');if(op){event.stopPropagation();if(busy)return;busy=true;op.disabled=true;try{const p=mine.data.rows.find(p=>p.id===op.dataset.id);await window.HeycarOfficeFeatures.paymentAction(p,op.dataset.paymentOp,ctx);}catch(e){await alert(e.message);}finally{busy=false;op.disabled=false;}return;}const b=event.target.closest('[data-payment-page],[data-payment-reset],[data-payment-retry],[data-payment-refresh]');if(!b)return;event.stopPropagation();if(busy||b.disabled)return;if(b.hasAttribute('data-payment-refresh'))mine.directoryAt=0;if(b.hasAttribute('data-payment-reset'))mine.filters=freshFilters();else if(b.dataset.paymentPage)mine.filters.page=Number(b.dataset.paymentPage);mine.version++;void load();});
  paint();if(!mine.data||Date.now()-mine.at>60000)void load();
 }
 function form(p,h){
  const {escapeHtml,select,input,text,attachmentField,linePushCheckbox,formDate}=h;
  const drivers=cache?.drivers||[];
  const selected=drivers.find(d=>d.id===p.driver_id),label=selected?.name||p.driver_name||(p.driver_id?'歷史駕駛':'');
  const picker='<div class="field full payment-driver-picker"><label for="paymentDriverSearch">指定駕駛</label><div class="payment-driver-input"><input id="paymentDriverSearch" type="search" data-payment-driver-search autocomplete="off" placeholder="輸入車牌、姓名或手機" role="combobox" aria-expanded="false" aria-controls="paymentDriverResults"><input type="hidden" name="driver_id" value="'+escapeHtml(p.driver_id||'')+'"><div id="paymentDriverResults" class="payment-driver-results" role="listbox" hidden></div></div><div data-payment-selected class="payment-selected">'+(p.driver_id?'<strong>'+escapeHtml(label)+'</strong><span>'+escapeHtml((selected?.plates||[]).join('、')||'未配車')+'</span><button type="button" data-payment-clear aria-label="清除指定駕駛">×</button>':'')+'</div><span class="payment-picker-error" data-payment-picker-error role="status"></span></div>';

  return picker+select('fee_type','費用類型',p.fee_type||'罰單',['罰單','通行費','薪資','牌照稅','燃料稅','其他欠費','代扣費用','靠行費'].map(x=>[x,x]))+input('amount','金額（NT$）',p.amount,'number',true)+input('due_date','繳費期限與發放日期',formDate(p.due_date),'date')+(p.id&&(!p.payment_state||p.payment_state==='legacy')?select('status','狀態',p.status||'pending',[['pending','待處理'],['paid','已確認'],['returned','已退回']]):'')+select('settlement_mode','處理方式',p.settlement_mode||'payment',[['payment','繳費通知'],['deduction','代扣確認']])+'<label class="field full payment-required-choice"><input name="report_required" type="checkbox" '+((p.id?p.report_required:true)?'checked':'')+'>需要司機回報繳費收據</label>'+text('content','繳費內容',p.content)+attachmentField(p)+(!p.id?linePushCheckbox():'');
 }
 function bindForm(form){
  const reportChoice=form.querySelector('.payment-required-choice'),reportInput=form.querySelector('[name=report_required]'),mode=form.querySelector('[name=settlement_mode]'),feeType=form.querySelector('[name=fee_type]');const syncReport=()=>{const salary=feeType?.value==='薪資',skip=salary||mode?.value==='deduction';if(reportChoice)reportChoice.hidden=skip;if(reportInput)reportInput.disabled=skip;if(mode)mode.disabled=salary;};mode?.addEventListener('change',syncReport);feeType?.addEventListener('change',syncReport);syncReport();
  const el=form.querySelector('.payment-driver-picker');if(!el)return;const input=el.querySelector('[data-payment-driver-search]'),hidden=el.querySelector('[name=driver_id]'),list=el.querySelector('[role=listbox]'),selected=el.querySelector('[data-payment-selected]'),error=el.querySelector('[data-payment-picker-error]'),escape=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),norm=v=>String(v||'').normalize('NFKC').toLowerCase(),plate=v=>norm(v).replace(/[^a-z0-9]/g,'');
  let skipFocus=false;
  function hide(){list.hidden=true;input.setAttribute('aria-expanded','false');}
  function paint(){const q=norm(input.value.trim());if(!q){hide();return;}const matches=(cache?.drivers||[]).filter(d=>!['離職','已離職'].includes(String(d.driver_status||'').trim())&&(norm(d.name+' '+(d.phone||'')).includes(q)||plate(q)&&d.plates?.some(p=>plate(p).includes(plate(q)))));list.innerHTML=matches.slice(0,12).map(d=>'<button type="button" role="option" data-payment-driver="'+escape(d.id)+'"><strong>'+escape(d.name)+'</strong><span>'+escape((d.plates||[]).join('、')||'未配車')+'</span><small>'+escape(d.phone||'')+' · '+escape(cache?.dealers.find(p=>p.id===d.dealer_partner_id)?.name||'')+'</small></button>').join('')||'<p>沒有符合的司機</p>';if(matches.length>12)list.innerHTML+='<p>另有 '+(matches.length-12)+' 位，請縮小搜尋範圍</p>';list.hidden=false;input.setAttribute('aria-expanded','true');}
  input.oninput=e=>{hidden.value='';selected.innerHTML='';error.textContent='';if(!e.isComposing)paint();};input.oncompositionend=paint;input.onfocus=()=>{if(skipFocus){skipFocus=false;return;}if(input.value.trim())paint();};
  el.onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.hasAttribute('data-payment-clear')){hidden.value='';input.value='';selected.innerHTML='';hide();input.focus();return;}if(b.dataset.paymentDriver){const d=cache.drivers.find(d=>d.id===b.dataset.paymentDriver);hidden.value=d.id;input.value='';selected.innerHTML='<strong>'+escape(d.name)+'</strong><span>'+escape((d.plates||[]).join('、')||'未配車')+'</span><button type="button" data-payment-clear aria-label="清除指定駕駛">×</button>';hide();error.textContent='';}};
  input.onkeydown=e=>{if(e.isComposing)return;if(e.key==='Escape'&&!list.hidden){e.preventDefault();e.stopPropagation();hide();}if(e.key==='ArrowDown'){e.preventDefault();if(list.hidden)paint();list.querySelector('button')?.focus();}if(e.key==='Enter'&&!list.hidden){e.preventDefault();list.querySelector('button')?.click();}};
  list.onmousedown=e=>{if(e.target.closest('button'))e.preventDefault();};
  list.onkeydown=e=>{if(e.key==='Escape'){e.preventDefault();hide();skipFocus=true;input.focus();}if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();(e.key==='ArrowDown'?e.target.nextElementSibling:e.target.previousElementSibling)?.focus();}};
  el.onpointerleave=event=>{if(event.pointerType==='mouse'&&!list.contains(document.activeElement))hide();};
  list.onpointerdown=event=>{if(event.target.closest('button'))event.preventDefault();};
  el.addEventListener('focusout',event=>{if(event.relatedTarget&&!el.contains(event.relatedTarget))hide();});form.addEventListener('click',e=>{if(!el.contains(e.target))hide();},true);
  form.addEventListener('submit',e=>{if(!hidden.value){e.preventDefault();e.stopImmediatePropagation();error.textContent='請從搜尋結果選擇要通知的駕駛';input.focus();}},true);
 }
 window.HeycarPayments={mount,invalidate,form,bindForm};
})();
