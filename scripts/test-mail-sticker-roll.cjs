const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {printDocument} = require('../print-station/label.cjs');

(async () => {
  const browser = await chromium.launch({channel:'msedge',headless:true});
  try {
    const page = await browser.newPage({viewport:{width:720,height:900}});
    const sample = {postal_code:'404',address:'台中市測試區測試路一段一百二十三號三樓',company_name:'測試公司',contact_name:'測試同仁',phone:'0000000000',notes:'合成測試貼紙'};
    const rotated = printDocument(sample,'150x100');
    assert.deepEqual(rotated.pageSize,{width:100000,height:150000});
    await page.setContent(rotated.html);
    await page.emulateMedia({media:'print'});
    const geometry = await page.evaluate(() => {
      const physical = document.body.getBoundingClientRect();
      const fields = [...document.querySelectorAll('.zip,.address,.recipient,.phone,.memo')].map(field => {
        const box = field.getBoundingClientRect();
        return {className:field.className,left:box.left,top:box.top,right:box.right,bottom:box.bottom};
      });
      const sheet = document.querySelector('main').getBoundingClientRect();
      return {width:physical.width,height:physical.height,sheetWidth:sheet.width,sheetHeight:sheet.height,fields};
    });
    assert(Math.abs(geometry.sheetWidth-geometry.width)<1);
    assert(Math.abs(geometry.sheetHeight-geometry.height)<1);
    assert(geometry.fields.find(field=>field.className==='zip').top<geometry.fields.find(field=>field.className==='address').top);
    for (const field of geometry.fields) {
      assert(field.left>0&&field.top>0&&field.right<geometry.width&&field.bottom<geometry.height,field.className+' fits the roll');
    }
    const pdf = (await page.pdf({preferCSSPageSize:true,printBackground:true})).toString('latin1');
    assert.equal([...pdf.matchAll(/\/Type\s*\/Page\b/g)].length,1,'one physical sticker');
    const box = /\/MediaBox\s*\[0\s+0\s+([\d.]+)\s+([\d.]+)\]/.exec(pdf);
    assert(box,'PDF media dimensions available');
    assert(Math.abs(Number(box[1])-100*72/25.4)<1.5);
    assert(Math.abs(Number(box[2])-150*72/25.4)<1.5);
    const vertical = printDocument(sample,'100x150');
    assert.deepEqual(vertical.pageSize,rotated.pageSize);
    assert(!vertical.html.includes('rotate(90deg)'), 'legacy portrait content keeps its direction');
    console.log('PASS: clockwise original sticker, every field within a single physical 100 × 150 mm PDF page, no second page, legacy portrait preserved');
  } finally {
    await browser.close();
  }
})().catch(error => {console.error(error);process.exitCode=1;});
