# 2026-12-06 個人最愛、未回報、快速借還與費用流程

已發布原 Cloudflare＋雲端 Supabase：唯一新增增量 `20261206010000_office_shortcuts_and_payments.sql`、data-api，以及前端 Worker `9d90fb76-edae-416b-bd4b-c87c93e4ea41`。app／admin-payments／service-management／office-features JS及新增office-features CSS版本20261206-1；既有R2 Worker未變，不重部署。

## 個人我的最愛

使用者確認只放系統功能。內部員工首頁台中天氣旁最多三格，空格顯示＋，填入後可直達功能，右上⋯編輯或移除。只在1024px以上顯示；手機不載個人最愛資料。每個員工按正式帳號獨立保存，跨瀏覽器重新登入仍可取得；不是共用設定或僅localStorage。

選項限現有功能及本人有效權限；原儲存但已失去權限的項目不顯示，明確儲存時清理不可用項目，不授權功能。`office_favorites` revision CAS與request防重，`favorites_load/save`不接受自訂他人actor；員工停用由正式主檔驗證。

## 今日未回報

頂列由「今日未回保」改為「今日未回報」，數字仍是台北今日安排且未完成數量；明細擴大為今天及前七天，含日期欄、日期由新到舊，每頁50筆，另顯示期間總數。完成、取消與視為取消的舊returned不計；群發不當車輛回保，排程與通知去重。最高管理員及啟用車輛事業部員工沿用原範圍，原60秒記憶快取、寫入失效、無新增輪詢。

## 快速借還車

原車輛租借頁新增「快速借用」，同一框切換借用／還車。電話式數字鍵盤與可打字欄位限制四碼，按車牌末四碼查詢，完整車牌框明確選擇，不按四碼自動猜唯一車。只取符合車輛與必要的借用資訊，不下載車輛附件。

借用立即記錄伺服器時間、本人姓名與帳號，建立is_quick=true已核准借用；不虛構預計還車日，還車記錄實際時間。最高管理員可選啟用員工代辦，圓形頭像＋姓名、搜尋及八筆分頁，借用人摘要固定顯示；其他員工只能本人。

有尚未結束的借用／預約即不可快速借用（含未來預約），可回原流程安排時段。借還與原核准共用車輛advisory lock；新增trigger阻止舊generic借用繞過未歸還快速借用。request與CAS防連點／競爭，`vehicle_loan_actions`留操作者；root代辦者與真正借用人分開記錄。

快速借用的歸還直接結束紀錄。若以快速還車操作原一般借用，普通員工仍保留return_pending／後台確認流程；最高管理員可直接完成，畫面顯示結果。原一般借用／核准／歸還／結案保留。全部操作只改租借表，絕不改vehicles.current_driver_id、driver_history或檔案。

## 費用回報與代扣

新非薪資費用預設「需要司機回報繳費收據」。司機點「已繳費・拍攝收據」，上傳照片（壓縮、進度狀態、可捲動）並送出，成為待審核；後台收據按鈕可檢視照片，通過才記已繳費／paid。退回須原因，回到待回報，歷次已提交照片保留。收據不當成自動查帳，仍由人工審核。

若發起時取消回報要求，司機只看通知，後台可明確按「確認完成」，標為已確認，不能宣稱收到收據或驗證收款。

發起表單可選代扣確認，或在尚未處理的費用列按代扣確認；司機按同意代扣並確認金額後成待代扣，後台按代扣完成並確認後，兩端顯示代扣完成。未同意不能完成，不需收據。這是同意及作業紀錄，不會自動扣銀行款項、改薪資或會計帳本。

新增payment_state與獨立欄位，不以原paid硬猜是否收款。新繳費：awaiting_payment→report_review→payment_completed；無回報informational→confirmed；代扣deduction_requested→deduction_pending→deducted。記錄司機回報／同意、管理員、伺服器時間及前後資料。已回報或同意的條件不能任意改寫；有已提交收據的費用不能改派其他司機，司機讀收據還要檢查照片原owner。

舊費用新增欄位為report_required=false、payment_state=legacy，原status與內容完整保留，沒有把歷史已確認當新收款或要求舊單補收據。新薪資沿用legacy身分驗證流程，不開放繳費收據或代扣；本次沒有宣稱解決既有薪資前端驗證的已知限制。

新`payment_notice_save`及`payment_workflow`專用RPC交易、本人／payments功能權限、expected_updated_at、request／payload／actor防重；資料庫guard擋generic跳過新單流程，舊legacy更新保留。操作表、收據表不開放直接CRUD或匿名函式。收據JPEG2MB、私人R2 driver-operations直傳與簽收、綁定本人／費用／照片／雜湊，不把照片像素寫進Supabase。照片透過費用列收據按需簽網址讀取。

新費用保留原LINE推播勾選及薪資只提醒規則，沿用LINE事件防重；只在使用者實際建立費用後發送，不重播舊單，驗證未發通知。

## 程式與驗證

- `assets/office-features.js`／CSS：按需首頁、借還、司機費用與後台費用共用；`office-features.mjs`專用action，沿用原權限。
- 新表office_favorites、office_feature_requests、office_payment_receipts；新增loan標記與payment欄位、私有RPC、quick loan互斥trigger、payment流程guard；更新service_today_pending，沒有修改已部署歷史migration。
- `test-office-features.cjs`：個人隔離／權限／三格／CAS與重試、root代辦與本人還車、防重、原配車不變、收據回報審核、無回報確認、先同意才代扣、日期範圍、匿名拒絕。
- Edge與WebKit完整合成操作：最愛直達、代辦借還、320／390／768／1440不溢出、表單預設／代扣隱藏收據選項、實際上傳與圖片讀取、審核、代扣同意及完成、手機最愛隱藏。範例與圖片僅忽略目錄。
- 現行租借流程、媒體簽章、保養／BOM、LINE、登入審計、workspace按需查詢、action routing回歸通過。舊test-loans-chat.cjs仍為過時測試夾具（缺現行loadAdminData既有RPC mock，非此次改動loadAdminData）；不能以該舊檔宣稱聊天或租借回歸已覆蓋，使用現行loan及瀏覽器測試。
- 當日正式93張public表私人備份、完整隔離副本及原欄位雜湊守衛通過。副本另跑正式欄位與constraints下的費用建立／收據／審核，交易回滾；正式增量未更動原欄位值。
- 正式root／員工／司機角色唯讀、前七天查詢、既有費用分頁、兩引擎四尺寸及未送出表單、六資產雜湊通過。沒有在正式建立測試借還／費用／收據／同意或發LINE；短效session已清。

當日私密檢查位於`.fleet-preview/office-features-20261206/`，不可提交／公開／重播。保留既有未追蹤output與桌面產物。
