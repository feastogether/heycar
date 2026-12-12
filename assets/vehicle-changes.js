(function(){
  'use strict';
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  window.HeycarVehicleChanges={open:async function({api,onSaved}){
    const dialog=document.createElement('dialog');dialog.className='vehicle-changes-dialog';
    dialog.innerHTML='<header><h2>換車安排</h2><button type="button" data-close aria-label="關閉">×</button></header><div data-content>正在載入…</div>';
    document.body.append(dialog);dialog.showModal();let changed=false,busy=false,preview=null,requestId=null,directory,serial=0;
    const content=dialog.querySelector('[data-content]');
    const close=()=>{if(!busy)dialog.close();};dialog.querySelector('[data-close]').onclick=close;dialog.oncancel=e=>{if(busy)e.preventDefault();};
    const error=message=>{dialog.querySelector('[data-error]').textContent=message;};
    async function reload(){directory=(await api('vehicle_change_directory')).data;paint();}
    function paint(){content.innerHTML='<form><div class="vc-fields"><label>司機<input type="search" data-driver-search placeholder="搜尋姓名／車商"><select name="driver" required aria-label="換車司機"><option value="">選擇司機</option>'+directory.drivers.map(d=>'<option value="'+d.id+'">'+esc(d.name+' · '+d.status+' · '+(d.fleet||''))+'</option>').join('')+'</select></label><label>換入車輛<input type="search" data-vehicle-search placeholder="搜尋車牌／車款"><select name="vehicle" required aria-label="換入車輛"><option value="">選擇車輛</option>'+directory.vehicles.map(v=>'<option value="'+v.id+'">'+esc(v.plate_no+' · '+(v.model||''))+'</option>').join('')+'</select></label><label>生效日期<input type="date" name="date" required></label><label>交接方式<select name="mode"><option value="replace">接替：結束換入車的原駕駛</option><option value="share">共用：保留換入車的原駕駛</option></select></label></div><label>安排備註<input name="reason" maxlength="500"></label><div data-preview></div><p data-error role="alert"></p><footer><button type="submit" class="ghost-btn" data-preview-button>預覽安排</button><button type="button" class="primary-btn" data-save disabled>確認安排</button></footer></form><section class="vc-history"><h3>近期安排</h3>'+directory.jobs.map(j=>'<article><div><b>'+esc(j.driver_name)+' → '+esc(j.plate_no)+'</b><small>'+esc(j.effective_on)+(j.until_on?' ～ '+esc(j.until_on):'')+' · '+(j.status==='cancelled'?'已取消':j.effective_on<=directory.today?'已生效':'待生效')+'</small></div>'+(j.status==='scheduled'&&j.effective_on>directory.today?'<button type="button" class="ghost-btn" data-cancel="'+j.id+'">取消安排</button>':'')+'</article>').join('')+'</section>';
      const form=content.querySelector('form'),fields=form.elements;const tomorrow=new Date(directory.today+'T00:00:00Z');tomorrow.setUTCDate(tomorrow.getUTCDate()+1);fields.date.min=tomorrow.toISOString().slice(0,10);fields.date.value=fields.date.min;
      function invalidate(){preview=null;requestId=null;serial++;form.querySelector('[data-save]').disabled=true;form.querySelector('[data-preview]').replaceChildren();}
      form.oninput=invalidate;form.onchange=invalidate;
      for(const [selector,name] of [['[data-driver-search]','driver'],['[data-vehicle-search]','vehicle']]){
       const select=fields[name],options=[...select.options],normalize=value=>value.normalize('NFKC').trim().toLowerCase();
       form.querySelector(selector).addEventListener('input',event=>{
        if(event.isComposing)return;
        const query=normalize(event.target.value),current=select.value;
        select.replaceChildren(...options.filter(option=>!option.value||normalize(option.textContent).includes(query)));
        select.value=[...select.options].some(option=>option.value===current)?current:'';
       });
      }
      const payload=()=>({driver_id:fields.driver.value,target_id:fields.vehicle.value,date:fields.date.value,mode:fields.mode.value,reason:fields.reason.value});
      form.onsubmit=async e=>{e.preventDefault();if(busy)return;const seq=++serial;busy=true;const b=form.querySelector('[data-preview-button]');b.disabled=true;error('');try{const p=(await api('preview_vehicle_change',payload())).data;if(seq!==serial)return;preview=p;requestId=crypto.randomUUID();form.querySelector('[data-preview]').innerHTML='<div class="vc-preview"><strong>'+esc(p.driver_name)+' → '+esc(p.plate_no)+'</strong><p>'+esc(p.effective_on)+' 生效'+(p.until_on?'，至 '+esc(p.until_on)+'（保留後續既有安排）':'')+'</p>'+p.affected.map(v=>'<p>'+esc(v.plate_no)+'：'+esc((v.drivers||[]).join('、')||'目前無駕駛')+'</p>').join('')+'<small>'+(p.mode==='share'?'換入車原司機繼續共用；此司機原用車於前一天結束。':'換入車原司機及此司機原用車，均於前一天結束。')+'</small></div>';form.querySelector('[data-save]').disabled=false;}catch(e){error(e.message);}finally{busy=false;b.disabled=false;}};
      form.querySelector('[data-save]').onclick=async()=>{if(busy||!preview)return;busy=true;const b=form.querySelector('[data-save]');b.disabled=true;b.textContent='正在儲存…';error('');try{await api('save_vehicle_change',{...payload(),versions:preview.affected.map(v=>({id:v.id,stamp:v.stamp})),request_id:requestId,confirmed:true});changed=true;await onSaved?.();await reload();}catch(e){error(e.message);b.disabled=false;b.textContent='確認安排';}finally{busy=false;}};
      content.querySelectorAll('[data-cancel]').forEach(button=>button.onclick=()=>{if(busy)return;const job=directory.jobs.find(j=>j.id===button.dataset.cancel),article=button.closest('article');article.innerHTML='<form class="vc-cancel"><b>取消 '+esc(job.driver_name)+' → '+esc(job.plate_no)+'？</b><input required maxlength="500" aria-label="取消原因" placeholder="必填取消原因"><button type="button" class="ghost-btn" data-back>返回</button><button type="submit" class="primary-btn">確認取消</button></form>';article.querySelector('[data-back]').onclick=paint;article.querySelector('form').onsubmit=async e=>{e.preventDefault();if(busy)return;busy=true;const reason=article.querySelector('input').value;article.querySelectorAll('button,input').forEach(x=>x.disabled=true);try{await api('cancel_vehicle_change',{id:job.id,revision:job.revision,reason,confirmed:true});changed=true;await onSaved?.();await reload();}catch(e){error(e.message);article.querySelectorAll('button,input').forEach(x=>x.disabled=false);}finally{busy=false;}};});
    }
    try{await reload();}catch(e){content.textContent=e.message;}
    return new Promise(resolve=>{dialog.onclose=()=>{dialog.remove();resolve(changed);};});
  }};
})();
