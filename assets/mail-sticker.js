(function (root) {
  'use strict';
  const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const controls = '<div class="print-actions"><button onclick="window.close()">關閉</button><button class="primary" onclick="window.print()">列印</button></div>';
  const csp = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">`;
  const autoPrint = '<script>setTimeout(() => window.print(), 300);<\/script>';

  function render(item, {interactive=false}={}) {
    const name = [item.company_name,item.contact_name,item.honorific||'敬收'].filter(Boolean).join(' ');
    return `<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8">${interactive?'':csp}<title>${escape(name)} 貼紙標籤</title>
      <style>
        @page { size: 150mm 100mm; margin: 0; }
        * { box-sizing: border-box; }
        body { margin: 0; color: #111827; font-family: "Noto Sans TC", "Microsoft JhengHei", Arial, sans-serif; background: #eef2f7; }
        .print-actions { position: fixed; top: 10px; right: 10px; z-index: 3; display: flex; gap: 8px; }
        button { border: 1px solid #d8dee8; border-radius: 10px; padding: 9px 13px; background: white; font-weight: 800; cursor: pointer; }
        button.primary { border-color: #ef3f35; background: #ef3f35; color: white; }
        main { width: 150mm; height: 100mm; margin: 12px auto; padding: 6mm 8mm 5mm; background: white; box-shadow: 0 20px 50px rgba(15, 23, 42, .12); overflow: hidden; }
        .sticker { display: grid; grid-template-columns: 34mm 1fr; grid-template-areas: "zip address" "blank recipient" "blank phone" "memo memo"; column-gap: 6mm; row-gap: 4mm; align-content: start; }
        .zip-label { color: #64748b; font-size: 8pt; font-weight: 900; letter-spacing: .06em; margin-bottom: 1.5mm; }
        .zip { grid-area: zip; align-self: start; width: 32mm; min-height: 17mm; display: grid; place-items: center; border: 2pt solid #111827; border-radius: 2mm; font-size: 20pt; font-weight: 950; letter-spacing: .16em; line-height: 1; }
        .address { grid-area: address; padding-top: 1mm; font-size: 16pt; font-weight: 900; line-height: 1.32; letter-spacing: .02em; word-break: break-all; }
        .recipient { grid-area: recipient; font-size: 17pt; font-weight: 950; line-height: 1.25; }
        .phone { grid-area: phone; font-size: 13pt; font-weight: 850; line-height: 1.25; }
        .memo { grid-area: memo; margin-top: 2mm; padding-top: 2mm; border-top: 1px dashed #cbd5e1; color: #64748b; font-size: 9pt; font-weight: 700; white-space: pre-wrap; }
        ${interactive?'':'body { background: white; } main { margin: 0; box-shadow: none; }'}
        @media print {
          body { background: white; }
          main { margin: 0; box-shadow: none; }
          .print-actions { display: none; }
        }
      </style></head><body>
      ${interactive?controls:''}
      <main>
        <div class="sticker">
          <div class="zip"><div><div class="zip-label">郵遞區號</div>${escape(item.postal_code || "")}</div></div>
          <div class="address">${escape(item.address || "")}</div>
          <div class="recipient">${escape(name)}</div>
          <div class="phone">${escape(item.phone || "")}</div>
          ${item.notes ? `<div class="memo">${escape(item.notes)}</div>` : ""}
        </div>
      </main>
      ${interactive?autoPrint:''}
    </body></html>`;
  }

  if (typeof module === 'object' && module.exports) module.exports = {render};
  else root.HeycarMailSticker = {render};
})(globalThis);
