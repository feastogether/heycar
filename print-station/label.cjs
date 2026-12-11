const fs=require('node:fs');
const path=require('node:path');
const bundled=path.join(__dirname,'mail-sticker.js');
const originalSticker=require(fs.existsSync(bundled)?bundled:'../assets/mail-sticker.js');
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function labelHTML(label,paper='100x150'){
 if(!['100x150','150x100'].includes(paper))throw Error('紙張尺寸錯誤');const [w,h]=paper.split('x').map(Number);
 for(const k of ['company_name','contact_name','honorific','postal_code','address','phone','notes'])if(label[k]!=null&&(typeof label[k]!=='string'||label[k].length>5000))throw Error('標籤內容過長或格式錯誤');
 if(!String(label.address||'').trim())throw Error('缺少寄件地址');if(paper==='150x100')return originalSticker.render(label);const name=[label.company_name,label.contact_name,label.honorific||'敬收'].filter(Boolean).join(' ');
 return `<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; font-src 'none'"><title>HEYCAR 寄件標籤</title><style>@page{size:${w}mm ${h}mm;margin:0}*{box-sizing:border-box}html,body{margin:0;padding:0;width:${w}mm;height:${h}mm;background:white;color:black;font-family:'Microsoft JhengHei',Arial,sans-serif}main{width:100%;height:100%;padding:6mm;overflow:hidden;display:flex;flex-direction:column;gap:4mm}.zip{font-size:22pt;font-weight:800;letter-spacing:2px;border:2px solid black;padding:2mm;width:fit-content}.address{font-size:${w===100?17:20}pt;font-weight:700;line-height:1.4;overflow-wrap:anywhere}.name{font-size:17pt;font-weight:700;line-height:1.4;overflow-wrap:anywhere}.phone{font-size:13pt}.notes{font-size:10pt;line-height:1.5;white-space:pre-wrap;overflow-wrap:anywhere;border-top:1px dashed black;padding-top:3mm}</style><main><div class="zip">${esc(label.postal_code||'')}</div><div class="address">${esc(label.address)}</div><div class="name">${esc(name)}</div><div class="phone">${esc(label.phone||'')}</div>${label.notes?'<div class="notes">'+esc(label.notes)+'</div>':''}</main></html>`;
}
function printDocument(label,paper){
 const html=labelHTML(label,paper);
 // The roll is 100 mm across the print head and advances 150 mm per sticker.
 // Keep the original 150 × 100 content at full size while rotating it onto that sheet.
 const rollStyle=`<style>
  @page { size:100mm 150mm; margin:0; }
  html,body { width:100mm; height:150mm; margin:0; overflow:hidden; }
  body { position:relative; }
  main {
   position:absolute; top:0; left:0; margin:0;
   transform-origin:top left;
   transform:translateX(100mm) rotate(90deg);
  }
 </style>`;
 return {
  html:paper==='150x100'?html.replace('</head>',rollStyle+'</head>'):html,
  pageSize:{width:100000,height:150000}
 };
}
module.exports={labelHTML,printDocument};
