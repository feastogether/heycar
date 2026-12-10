# 2026-12-10 安椅後台指定、借用歷史、QR 借還與車輛租借數字

已發布原 Cloudflare＋雲端 Supabase：增量 `20261210010000_equipment_admin_assignment.sql`、`20261210020000_equipment_qr_history.sql`、data-api及前端 Worker `9ea21b19-c7c6-4052-81f5-87aff1060593`。app／driver-benefits JS／CSS、equipment-tools、QR vendor版本20261210-1；R2未變。

## 尚未借出也能後台指定

安全座椅與增高墊的可借用卡片顯示「指定借用人」，借用中則顯示「編輯借用人」。沿用姓名搜尋、正式在職司機、必填原因及確認視窗。後台指定建立一筆新的 borrowed 紀錄，以DB現在時間記錄借出，borrow_source=admin，操作人從正式員工／最高管理員派生並寫稽核；不假造借用照片。停用、移除、有現行借用的用品不能新增指定；若開窗後狀態改變，須重新整理。原更正借用人保留時間／照片／revision CAS，已歸還歷史不改。

`equipment_borrower_assign` 與原更正共用私人 request 表及request鎖，但payload明確帶operation=assign；用品鎖、item revision、唯一未歸還索引避免重複借出，精確重試不新增第二筆。舊借用資料新增borrow_source=driver預設，沒有批次變更借用人或時間。原equipment_borrow／equipment_return仍需本人照片。

## 每張用品的歷史與專屬QR

點卡片標題或卡片空白處可看該張用品全部借用歷史：借用人、借出／歸還時間、目前狀態及後台／QR來源。每頁30筆、DB篩選與計數、穩定日期／ID排序，不靠原全域清單最新500筆猜完整歷史。借還照片按需展開在原視窗內，不再疊另一層視窗。基本歷史讀取不簽相片或下載圖片。

每張卡有「QR Code」，本機以該用品固定UUID產圖，連結為本站 `/?open=equipmentLoans&equipment=<item uuid>`。可下載PNG及列印含用品編號／類別的標籤；沒有外部QR服務、無需R2儲存QR圖，產圖不查詢借用歷史。更改用品代碼不改UUID／QR目的地，移除／停用後仍由後端判斷狀態。UUID是用品識別，不是登入或借用權限，也不等於實體在場證明。

## 司機掃碼

可用手機內建相機開啟QR網址；未登入先沿用司機登入流程，登入後進用品狀態。用品租借工具列亦有「掃碼」，頁內相機或選取QR圖片均在裝置端解碼，不上傳掃描影像。僅接受同站、正確路徑／功能及UUID的網址，不執行或跳轉掃到的任意外站連結。

先顯示用品編號／狀態，再按「確認借用」或「確認歸還」與確認視窗，不在開連結、掃描、刷新或預覽時自動寫資料。未借出且啟用可借用；他人借用只顯示姓名／借出時間，不能重複借用或代還。同本人可還，資料庫重新驗證最新借用人／任務ID／revision。借出／歸還時間由DB記錄，borrow_source=qr／return_source=qr；私人equipment_qr_requests綁司機、payload及request，用品／借用鎖與CAS、防重及完整audit保留。

本次依使用者「掃碼後立即借用、紀錄本人與時間」的要求，詢問是否保留拍照後尚未收到回答，已在進度說明中明示採QR確認免拍照的預設；原拍照按鈕與SQL驗證保持。若後續選擇QR也拍照，須新增對應SQL憑證／照片歸屬驗證及前端拍照，不能只改提示。QR可歸還本人透過原拍照或後台指定的借用，不更改／刪除既有照片。關閉、完成掃描、離頁／背景時停止相機；相機失敗可改用內建相機或QR圖片。實體手機與印表機尚未逐款實測。

## 車輛租借未處理數字

左選單使用與意見回饋相同的nav-unread-badge，計pending_approval＋return_pending；一般借用中approved、completed不計，零不顯示。有vehicleLoans權限的啟用員工／root由後端查exact head count，不下載租借清單。沿用既有load_admin_chat更新，不新增輪詢；讀取失敗保留前值，不讓聊天壞掉。局部租借操作後失效舊計數，以版本戳拒絕操作前晚回來的數字。顯示數字不擴大核准／結案權限。

## 程式與驗證

- equipment-tools.js按需載入歷史／QR／掃碼；QR vendor僅產圖／掃碼時載入。qrcode1.5.4、jsQR1.4.0、dijkstrajs1.0.3及MIT全文在assets/vendor/equipment-qr.LICENSE.txt。建置腳本scripts/build-equipment-qr.cjs，依賴僅在忽略目錄，未改框架。
- 新SQL函式僅service_role可執行，API驗證equipmentManagement／equipmentLoans；新QR request表RLS與直接CRUD封鎖。driver ID來自session，不信任body；完整歷史後台限定，QR只給自己的借用ID／revision，他人只給既有共享的姓名／時間。
- test-equipment-admin-assignment、test-equipment-borrower-edit、test-equipment-qr：新增指定／既有更正／QR借還、role／離職／CAS／request／防重、保留時間／照片、同本人歸還、原拍照規則、66筆單張分頁、私人RPC及head count。
- Edge／WebKit：後台指定與更正、QR實際產圖與解碼、拒絕外站、登入後深連結、QR圖片掃描、確認借還、其他司機不得歸還、相機track清理（合成相機）、歷史與照片，320／390／768／1440版面。沒有以模擬解碼器取代真QR測試。
- 原福利／租借／登入審計／action routing（新增完整benefitActions）／媒體回歸通過。
- 兩階段正式97表私人備份與實際schema／constraints／triggers／defaults／identity副本演練、合成交易後回滾；正式增量同一交易原欄位雜湊守衛，原配車／駕駛歷史／照片／借用／工單等全部保留。
- 正式唯讀核對真實租借數字、後台指定未送出表單、單張歷史、真QR round trip、司機狀態與權限，Edge／WebKit四尺寸、七資產雜湊。沒有正式借用／歸還／更換借用人／照片／LINE；短效session清除。

私密驗證檔與備份在 `.fleet-preview/equipment-assignment-20261210/` 及 `.fleet-preview/equipment-qr-20261210/`，不能提交或重播。保留原未追蹤output與其他工作目錄桌面產物。
