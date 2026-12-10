# 寄件標籤遠端列印評估（尚未實作／啟用）

## 已核對現況

- 使用者：Surface Go 1、Windows 10，USB連接Xprint／芯華熱轉印機，現有可列印驅動；精確型號尚未提供。Surface使用公司網路，桌機走分開的有線網路，不能假設同網段／允許印表機共用。
- 現有desktop/main.cjs是Electron入口，contextIsolation=true、nodeIntegration=false；只有開寄信／租借頁，沒有遠端工作接收、靜默列印或印表機清單介面。
- app.js現有printMailLabel是A5；printMailSticker是150×100 mm橫式。兩者window.print；目前開視窗後即更新printed_at，不能用來證明列印已成功。
- 使用者說蝦皮出貨單尺寸：提案先配置100×150 mm直式並保留原150×100橫式，必須試印核對實際紙張、方向、縮放及長地址，不能只依品牌名稱斷言相容。

## 建議流程

公司電腦寄件管理「送至列印站」→具名印表機的小型列印佇列→Surface背景列印程式主動以HTTPS取件→使用既有Windows驅動與明確deviceName列印→回報已送印／失敗。

Surface只需可上網連系統，不要求桌機直連USB或與Surface同網段，也不在Surface公開接收列印的連接埠。保持開機、未睡眠，USB及印表機就緒。公司網路是否放行HTTPS仍需現場驗證。

沿用Electron技術可用webContents.getPrintersAsync及webContents.print的silent、deviceName與pageSize；[官方API](https://www.electronjs.org/docs/latest/api/web-contents#contentsprintoptions-callback)。以本機固定標籤模板渲染結構化、已escape的收件資料，不接收任意遠端HTML／網址，不讓頁面直接存取Electron／作業系統。

## 後續實作必須具備

1. 列印站一次配對、可撤銷、綁固定Windows印表機與紙張；secret只保存在背景程式的作業系統安全儲存，不用root登入碼或service_role，不放前端／Git。
2. 送印須mailManagement權限；每筆寄件＋版型＋request_id防連點，伺服器權限及交易領取；受指派站只能讀自己的工作，不能下載整個寄件資料庫。
3. 狀態queued／claimed／spooled／failed／uncertain；送Windows佇列成功僅稱「已送印」，不是已證實紙張印出。中斷時不盲目自動重印，保留本機持久去重與稽核，結果不明需人工確認；不能承諾硬體端絕對恰好印一次。
4. 舊printed_at不批次回填；新工作另存request／站／操作人／時戳／錯誤，不靠開視窗就標成功。補印要明確原因與另一筆操作紀錄。
5. 工作只含必要收件內容，私人短期保存，不公開URL。背景取件用小量、退避／長等候設計，不每秒從Supabase下載所有mail_shipments；正常負擔以文字及狀態為主，避免反覆傳標籤圖片。
6. 本機假列印端先測列印尺寸／長地址／離線／錯誤／重試／關機後防重，再在使用者設備進行一張明確授權的實體試印。後端增量依原資料備份／CAS／權限／audit流程發布。

目前只完成程式核對與方案，沒有建立雲端佇列、安裝Surface程式、開放網路或送出任何實體列印。若公司IT允許同網段共用印表機，也可使用[Windows共用印表機](https://support.microsoft.com/en-au/windows/hardware/printer/share-a-printer-as-a-network-printer)；現況優先採主動取件方案，避免依賴跨網段共用。
