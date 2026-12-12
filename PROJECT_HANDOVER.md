# HEYCAR 專案交接文件

## 2026-12-11 桌面魚缸與擺放

點本人桌上的盆栽直接澆水，點魚缸直接餵食。每日照顧以台北日期計算，枯死植物由抽屜重新種植。魚缸可選金魚、鬥魚或霓虹燈魚，餵食時短暫播放魚群游動。抽屜的「調整擺放位置」以桌面俯視圖支援拖曳、點選及方向鍵，排除固定設備與其他擺飾碰撞。舊擺設自動放到空位。經儲存的相對桌面座標隨帳號跨裝置並附著於目前座位。

增量 `20261211060000` 在原桌面資料新增魚種、餵食日期與座標。新版 RPC 保留本人及座位驗證、版本檢查、物件選項白名單，漸進發布期間舊 RPC 仍可處理原操作。保留既有公仔、盆栽、澆水日期及共用座位資料。

## 2026-12-11 個人桌面抽屜

已指派座位的同仁可點桌左方抽屜，或使用空間工具列的「桌面」，各選一個公仔及一盆植物。六款原創公仔及四種植物使用本機 WebGL 模型，不需另外下載圖片。擺設跟隨員工換座位，其他同仁進入或重新整理時可看到同一份擺設。資料跟隨帳號，不混入共用座位表或檯燈的本機偏好。只有座位本人能切換擺設、澆水或重種。

增量 `20261211050000` 新增私有桌面偏好表與 RPC。以台北日曆日計算，自選盆栽當日算已澆水，隔天顯示待澆，漏澆一整天則枯死，可重種。資料隨原空間讀取回傳，日期切換只在瀏覽器刷新畫面。後端以有效員工、目前座位、鎖及版本檢查保護新增操作，不覆寫現有座位或員工資料。

## 2026-12-11 辦公室設備與保養異況

華信空間的公務車鑰匙櫃沿用快速借還，送件托盤開啟待列印寄件，均按需載入並保留原權限。Canon 外觀的桌邊印表機放在 A05／A06 之間，實際遠端貼紙仍由原 Xprint 列印站接收。盆栽放在鑰匙櫃旁地面，桌燈為直立單柱，開燈同時點亮燈罩與桌面光圈；檯燈開關依瀏覽器、登入帳號及座位記住，重新整理或切回空間時恢復。偏好只存在瀏覽器，不使用後端或寫入共用配置。

增量 `20261211040000` 將司機取消改為提出申請，保留原通知和日曆狀態，核准才在同一交易取消兩者，駁回須填原因。保養異況同時列出待審核取消與 2026-12-04 起已到時間的待回報排程。查核只記錄人員、時間、說明，不代替完成回報。可在員工管理授權「審核保養異況」，須同時有保養通知權限。司機端只顯示本人申請與結果。既有保養資料、工單、照片、座位與排程原值不回填。

## 2026-12-10 空間停車區、司機介面與白色載入（最新）

已發布（來源853bf12、Cloudflare 43eb3ba3-4cb3-407c-8a34-0377ef10a2e0）。玻璃窗、牆面配置、分開距離的公務車停車區與原快速借還連動；先不配正式車輛，車輛管理status＝公務車後再帶入。司機完整姓名、統一卡片／控制列及白色boot／refresh，登入背景保持原樣。品牌動畫僅獨立預覽，未替換系統動畫。詳見[本次發布紀錄](docs/2026-12-10-office-parking-driver-ui.md)，以最終發布結果為準。

## 2026-12-10 車商獨立月份報班（最新更新）

已發布（Cloudflare c112f5c4-d84b-48ec-8eed-90458009a6bc，來源4aefeda）。司機報班改為指定車商與月份開放，不再全域一次開放；原開放期依原權限承接、申請審核及其他資料保留。新增070000 migration與私有專用RPC；API要求dealer_id，司機只讀本人所屬公司的政策。完整日期換行與對齊操作，事務機向右90度。發布及驗證詳見[本次紀錄](docs/2026-12-10-reporting-dealer-months.md)，以該紀錄最終發布狀態為準。

## 2026-12-10 正式「空間」與共享座位表

已發布至正式網站（Cloudflare `9ccc1b18-de23-4a23-b57f-f62c29d9340e`）。最新追加：新登入預設空間；頭像落在椅子並顯示姓名，經典檯燈、公布欄旁台北數位時鐘與C01側後事務機；印表機寄件選擇及電話聊天均留在原空間，不清掉草稿。最新介面調整：「空間」位於左側選單「首頁」按鈕上方，以一般右側功能頁開啟辦公室、保留側邊欄，不使用dialog，一般員工隱藏右側設定，只有管理人員顯示。本次發布新增「空間」入口，管理員儲存的座位配置改為公司共用DB，其他員工開啟／重新整理讀取相同配置。此段取代下方早期「僅本機」說明；個人便條仍本機。僅新增20261210060000共享配置migration，未包含另一工作目錄尚未完成的遠端列印站。詳見[發布與交接](docs/2026-12-10-office-space-release.md)。


## 2026-12-10 小檯燈、主管背對背與列印方案（僅本機）

3D配置v4：E01/E02主管背對背朝外、背後為中間實牆；無燈罩小型藝術光環檯燈，五爪雙輪辦公椅，獨立懸吊電視。v1–v3舊草稿保留原人員及自訂值，只遷移舊預設主管位置／朝向。本機互動及原功能連動保留，未部署。另已核對Surface Go1 Win10 USB熱轉印遠端列印可採背景程式主動取件，桌機／WiFi分網可不直連；現有僅window.print，雲端列印佇列尚未實作，不能宣稱可用了。詳見[列印評估](docs/2026-12-10-remote-mail-printing-proposal.md)。


## 2026-12-10 3D辦公室互動更新（僅本機，未發布）

目前20席（含兩主管室木門／大桌靠牆朝內）、頭像位置標示、窄走道、左牆門移除與較細緻燈具／圓角家具。牆面行事曆／公布欄讀原首頁內容，電視進原看板管理，電話選同事開原聊天；電腦／文件只列現有權限，便條僅本人本機，桌燈與三種光線。v3讀舊18／20席配置保留指派及自訂位置；仍無共享DB，不是照片級實測模型。Edge／WebKit四尺寸、實際模型點選、原功能連動及頭像讀取通過。正式仍dec8fcb，未部署未改正式資料。詳見[互動更新](docs/2026-12-10-office-3d-interactions.md)。


## 2026-12-10 3D辦公室本機設計（未發布）

新增真實WebGL互動比例模型及本機首頁入口；18席、Andy A05參考、較大桌位、方塊地毯、右側兩間獨立玻璃辦公室。可安排員工／位置／朝向及本人視角，本機儲存、匯出入與防重；資料庫共享及正式權限尚未建立，正式版本仍dec8fcb，不可宣稱已上線或跨員工同步。兩引擎WebGL及四尺寸／儲存／載入清理已驗證。啟動node scripts/preview-office-design.cjs，預覽4250/office-3d.html。詳見[本機設計說明](docs/2026-12-10-office-3d-local-design.md)。


## 2026-12-10 上線配車班表與用品方格（目前最新）

前端Worker f7f7404a-6438-47d7-8215-af3a7d428406及增量20261210030000已發布。上線進度儲存失效班表快取；班表唯讀補待上線預配車牌／車款及最小stamp，跑趟中正式配車優先、同車去重，不改實際指派／歷程／司機我的車輛。用品前台改2/3/4欄方格、保留借用人／時間、原拍照借還及QR。上線仍無自動交付檢查（程式與正式trigger查核）；下線返還連動保留。98表私人備份／實際schema副本／交易原列雜湊守衛、合成SQL及Edge/WebKit實際儲存與正式唯讀驗證通過。詳見[發布紀錄](docs/2026-12-10-onboarding-roster-and-equipment-grid.md)。


## 2026-12-10 安椅後台指定／QR與租借數字（目前最新）

已發布增量20261210010000、20261210020000／data-api／前端Worker `9ea21b19-c7c6-4052-81f5-87aff1060593`，app／driver-benefits／equipment-tools／QR vendor版本20261210-1，R2未變。可借用品後台指定借用人，原因與確認、DB時間、admin來源與canonical actor稽核／request／用品鎖，沒有代替正式用品建立測試借用。舊借用更正及一般拍照借還保留。

每張卡可看完整分頁歷史及按需照片、產永久識別QR／PNG／列印。司機內建相機連結登入或用品頁掃碼，先顯示狀態再確認借還；QR模式免拍照，原拍照方式不變，未回答的照片選項以事先明示的預設實作。本人／session／CAS／請求防重／唯一未還保護，DB時間及QR來源；QR不是登入憑證或實體在場證明，不能改成GET或開頁即寫。QR影像僅本機辨識，相機清理。

車輛租借紀錄依登入者 ID 隔離，包含已結案。新增「查看全部車輛租借紀錄」權限，車輛事業部預設開啟，員工個人設定或部門設定的明確開關優先。其他員工僅收到自己的完整紀錄，以及即時車輛占用的必要欄位。查閱權限不授予核准、代還或結案。 空間保留預設全景，工具列提供停車、華信、府中；車牌按鈕跟隨 3D 車格入口投影，點擊沿用快速借還。

車輛租借左選單數字計待核准＋歸還待確認，沿用聊天更新取exact head count，不新增輪詢／下載全部借用，保留權限與晚回覆保護。合成SQL、Edge／WebKit四尺寸真QR、原功能回歸；兩階段97表備份／實際schema副本與正式原欄位雜湊守衛；正式唯讀角色／數字／表單／歷史／QR／七資產核對、session清除。詳見docs/2026-12-10-equipment-qr-and-loan-badge.md。

## 2026-12-09 安椅借用人更正（目前最新）

已發布增量20261209010000／data-api及前端Worker `ea439f6f-f3f6-4f9c-ba86-780148f3cd92`，app／driver-benefits JS／CSS20261209-1，R2未變。安椅借用中卡新增編輯借用人，按需搜尋在職司機、必填原因與確認、保留原時間／照片；更正紀錄含原新姓名／正式人員／時間。只授權equipmentManagement後台，司機不可用。loan revision觸發器／專用RPC／穩定request＋payload／CAS／鎖／私人更正表與audit，新借用人沿用拍照歸還，已歸還歷史不可改。沒有變更任何正式借用人。

合成SQL／Edge／WebKit四尺寸、原福利／登入／routing／媒體回歸；正式96表備份／實際schema副本交易與原欄位守衛、正式唯讀列表／角色／無借用人RPC／四資產核對（當下無借用中用品，正式更正視窗未測），短效session清除。詳見docs/2026-12-09-equipment-borrower-edit.md。

## 2026-12-07 下線車檢取消修復（目前最新）

已發布增量20261207010000及前端Worker `6221b587-3b23-44ec-9983-19c15ba99216`，app／vehicle-inspections JS20261207-1；API／R2未變。舊下線取消只改批次，任務仍pending而再次取消被批次鎖擋；新增trigger在同交易同步未完成任務、保留已通過與全部照片／audit。歷史只修已取消父案件，當次一筆。使用者指定RFS-3227舊20261126-001已可復原隱藏，進行中20261204-001完全保留。已取消明細可移除此批檢查，confirmed／CAS／權限及既有audit，成功回清單、不重開取消任務。

合成SQL及Edge／WebKit四尺寸、三項原流程回歸，正式96表備份與實際schema副本交易／原資料雜湊守衛、正式唯讀API與已刪除清單／資產核對通過。私人修復SQL不可重播。詳見docs/2026-12-07-offboarding-inspection-cancellation.md。


## 2026-12-06 最愛、未回報、快速租借與費用（目前最新）

已發布增量20261206010000／data-api／前端Worker `9d90fb76-edae-416b-bd4b-c87c93e4ea41`，app／office-features／admin-payments／service-management JS20261206-1，新增office-features CSS，R2不變。內部員工首頁桌面三格個人最愛，只准有權限系統功能、按帳號DB保存、revision CAS，手機隱藏。今日未回報取代未回保，頂列今日數字、明細今天加前7天／50筆／日期排序，完成取消排除，原快取及部門範圍不變。

車輛租借快速借還：末四碼電話鍵盤、完整車牌明選，root可選啟用員工圓頭像代辦，其他本人。quick借用即approved、不捏造預計歸還；quick歸還completed，普通員工還原一般借用仍待後台確認。伺服器時間、request與車輛鎖／CAS、稽核，原預約及舊路徑防繞過；不改正式配車／歷史／檔案。

新費用預設需收據：司機已繳費上傳JPEG→待審核→後台通過／退回。可選無回報通知→後台確認完成；或代扣確認→司機同意→待代扣→後台代扣完成，不要收據、不實際扣薪／銀行。payment_state獨立於paid，舊單legacy與原狀保留，新薪資仍原流程。私人R2簽收綁本人費用，收據按需讀；已回報不能改派，photos owner再驗。office-features.mjs專用權限／SQLguard／CAS／request／audit，不許generic繞新流程，LINE保留發起勾選與防重。

合成SQL與Edge／WebKit完整四流程通過；正式93表備份、副本實際constraints／交易演練、原欄位雜湊守衛、三角色唯讀與六資產核對，短效session已清。沒有正式測試借還／費用／照片或LINE。已知舊test-loans-chat缺既有rpc mock尚未更新，不把它當現行驗證。詳見docs/2026-12-06-office-shortcuts-loans-and-payments.md。


## 2026-12-04 手機後台頁首（目前最新）

已發布前端Worker `6c5295a5-2f35-4434-bc13-81032cd1faaf`，admin-ui／vehicle-inspections CSS20261204-1。修正通知數字與未回保框擠壓部門姓名，導致逐字直排、sticky頁首過高：後台760px以下隱藏長身分文字／天氣，保留原LOGO、全部操作與計數，鈴鐺數字角標、359px以下進一步縮寬。桌面保留身分ellipsis；司機及車商不套用。車檢操作同列、refresh圖示，小手機僅操作列橫滑。

Edge／WebKit八尺寸與999數字、長姓名，實測按鈕不重疊及header高度；正式六尺寸與三資產雜湊核對、短效session清除。只改CSS及版本，API／DB／R2不部署、不送業務表單。詳見docs/2026-12-04-admin-mobile-header.md，回歸scripts/test-admin-mobile-header.cjs。


## 2026-12-03 LINE 通知與品牌預覽（目前最新）

已發布增量20261203020000／data-api／前端Worker `738df932-2475-4a4a-b23c-859e86e975c8`，app版本20261203-2。舊generic新增有LINE，專用保養／群發／車檢漏接已補；新模組line-notifications.mjs與私人line_notification_deliveries記錄、事件司機去重／lease／固定LINE retry key、失敗不回滾業務。補上保養安排、群發、一般／抽檢／交付返還、批次新增與補拍、下線核准返還檢查；同車多人各通知，執行仍共用。無歷史重播或背景輪詢。

最高管理員line_health檢查bot／訊息驗證／額度不發訊息；LINE200只表示受理，未綁定或封鎖仍可能未收到。當次使用者指定單一綁定帳號實際測試並已確認收到；其他司機需先透過原LIFF登入綁定，不能宣稱全員已收訊，禁止重跑測試私檔。UI清楚列未綁定與失敗，薪資只提醒。

分享卡與favicon從目前左上wordmark原圖製作，原HTML有OG1200×630PNG，Apple180／PNG32／SVG圖示。LINE新網址帶公開版本參數避免沿用舊預覽，舊訊息快取不保證可清。登入版面／LOGO保持。正式92表備份、完整副本與原列雜湊守衛，實際收訊、六資產與兩引擎手機檢查通過，短效session已清。詳見docs/2026-12-03-line-notifications-and-brand-preview.md。


## 2026-12-03 BOM 快速建料與保養流程（目前最新）

已發布新增增量20261203010000／data-api／前端Worker `69c6c381-c130-4fc1-a323-d5b0aa46fe9c`；app、service-management JS／CSS、driver-benefits JS為20261203-1，R2服務不變。車輛履歷料號／名稱 Enter 搜尋無結果可快速建立BOM並帶入細項，保養廠必須來自廠商管理，同廠同料號防重且不覆寫原品項。新BOM獨立儲存，工單另存。

司機退回改取消並必填原因，日曆同步取消、保留照片／audit；完成按鈕已完成，仍維持六張或明確無工單五張。後台保養通知可選已完成、必填里程、選填照片，完成同步日曆及待補工單，不造履歷。改派資料先存再完成；完成／取消不可重開。canonical actor、CAS、request防重與私人操作表，司機照片trigger只對合法後台交易例外。

車輛事業部全體啟用員工與root在天氣旁看今日未回保計數，點開50筆分頁明細，台北日期、排除完成取消／群發／重複，獨立於原小鈴鐺設定且不授予編輯權限；60秒記憶快取與寫入失效，沒有新輪詢。新模組按需載入。

核心權限／流程與Edge、WebKit四尺寸通過；正式91表備份與完整副本、原欄位雜湊交易守衛，七個相關主表原列再次不變，正式三角色只讀及五資產雜湊核對，短效session已清。詳見docs/2026-12-03-service-management.md。私人資料只在忽略目錄，不提交、不重播。


## 2026-12-02 費用車牌搜尋與事故選單（目前最新）

正式增量20261202030000／data-api／前端Worker `f635ec67-c818-42aa-ae11-1a38b812e03b`已發布；app／accidents JS20261202-4，admin-payments JS／CSS20261202-1，R2不變。費用主搜尋與新增選人都能用目前有效車牌查司機，支援部分數字、大小寫／全形／空格／橫線。新私有office_payment_links用最小配車欄位，遵循歷程有效日、不回退過期指派；同車多人須明選。不猜既有費用的歷史車牌、不轉移費用歸屬。

office_payment_page保留真正後端50筆、完整範圍統計與角色限制，目錄回driver_status／dealer_partner_id／plates，移除handler被通用driver_selection_directory覆蓋而漏欄的問題。新版集中篩選、單行統計、只留底部分頁，列表顯示駕駛／目前車牌／車商；新增搜尋選人含摘要、清除與未選防呆。新搜尋目錄本機比對不逐字打API；刷新、駕駛／配車／退隊結案失效目錄。

事故空白／已選值不展開，移開、失焦、外點、清空、Escape、閒置約2.2秒收起；關閉使晚回覆失效，焦點回輸入不立刻重開，mousedown防WebKit先失焦吃掉選取。單一駕駛背景建議須仍為同車同日且未被手填／清空，保留前次可空白需求。

合成SQL車牌／多司機／完整金額／換車／未來歷程／權限、Edge/WebKit選人與選單競態／Escape及四尺寸，原費用新增編輯、事故完整流程、按需載入回歸通過。正式源函式核對與當日依賴備份、副本演練、全public原列守衛通過；正式費用／配車等逐列不變，唯讀API及空表單查核與五資產雜湊通過，未送真實表單，短效session已清。詳見docs/2026-12-02-payment-plate-search-and-pickers.md。

## 2026-12-02 事故駕駛可空白／手填（目前最新）

已發布增量20261202020000、data-api及前端Worker `07ac5ec6-86d5-4209-9e35-1923f39f69b8`，app／accidents JS20261202-3；R2不變。事故driver_id可NULL，driver_name獨立保存手填文字；新建、編輯均可留空、手打或選未離職主檔司機。手填不依姓名猜ID、不建主檔或改配車，省略兩欄時保留舊值，明確清空才解除本事故內的關聯。已選舊ID保留歷史姓名，改選新ID由DB取得真名。

清空後聚焦不重新自動帶回；車牌或日期建議只更新未被使用者明確輸入／清除的建議值。舊案件、audit、附件及request原列皆保留；新migration不回灌舊資料。合成DB與Edge/WebKit新增／手填／清空／改選／局部儲存、原流程回歸通過；正式原函式來源核對、隔離副本、全public列內容守衛、事故四表逐欄及函式／三資產雜湊核對通過。備份在忽略目錄`.fleet-preview/accident-driver-optional-20261202/`。

## 2026-12-02 事故管理（目前最新）

正式增量20261202010000／data-api／前端Worker `720a0036-5c79-4ff1-8068-afd7e11e77ca`／R2 Worker `aac7391e-6122-4797-b24e-f59c7d25d444`已發布。app與accidents JS20261202-2，accidents CSS與media-upload JS20261202-1。車輛事業選單新增事故管理，獨立accidentManagement權限可在員工／部門管理設定；排序白名單及舊排序缺key相容已處理，沒有替員工全開或改正式排序。

專用accidents.mjs與SQL read/directory/write/file RPC，新增四張事故表；按車牌發起、事故日歷程建議駕駛、保險公司／維修廠讀廠商管理，是否出險可待評估。通報／蒐集／評估後分出險報案／寄送／審核與不出險協商，再到維修／和解／費用核對結案；變更方案／取消／推進要說明與確認，舊紀錄不清空。費用僅案件核對，不自動收付款、扣薪或替代會計帳本；寄送為登記，不會真的寄信或替使用者向保險公司報案。

事故資料、簽收與照片獨立，不寫回配車、driver_history、保單或工單。CAS、request_id／payload／actor防重、正式員工姓名audit、RLS、匿名RPC封鎖及generic寫入阻擋；已結束案件唯讀。私人R2新增accident-files用途與PDF，舊作業圖片格式限制維持，儲存空間可見且managed禁止通用刪除。照片1600px JPEG、照片/PDF單檔2 MB、票據與簽收，檔案不經Supabase；列表後端50筆，目錄30筆，附件按需，紀錄最近100筆摘要，完整audit在DB，無新輪詢。

合成DB兩路線／權限／CAS競爭／結案／私有附件與資料保護，Edge/WebKit搜尋配車／表單／狀態／PDF直傳與寄送草稿保留、四尺寸通過；舊下線／通知／登入／routing／導航訂餐／Storage簽章回歸通過。當日依賴欄位備份＋歷史完整schema副本演練與正式全部原public表內容守衛通過；正式唯讀角色／目錄／空新增框、原下線正常、五資產雜湊一致，未提交正式測試案件／照片，短效session已清。詳見docs/2026-12-02-accident-management.md。

## 2026-12-01 下線管理八項部門簽認（目前最新）

正式Worker `4c9e5ea0-e5b6-4d2d-8c17-cc8f96e1660b`、data-api及增量20261201010000已發布；app、offboarding JS／CSS、staff-notifications JS版本20261201-1。使用者確認「禮賓司機部」是既有禮賓事業部；基本明細及離職日簽認限該部門，行政部簽借貸／薪資／二代健保，車輛事業部簽停車／罰單／維修／洗車，最高管理員全部。二代健保移到薪資後第4關，結案改八關齊全；原車輛部核准／照片／結案另需driverOffboardingApprove。功能本身仍須driverOffboarding，不批次開權限。

API與SQL均依目前啟用員工、正式部門查權並用DB姓名記錄actor；新增helpers限service_role。舊健保文字保留為參考，不自動簽認，原七項及audit不改，舊制已結案維持7/7且不重開。基本明細白名單合併，保留省略及內部欄位；原CAS、防重、照片與配車／歷程結案保護維持。

小鈴鐺新增自動「下線管理待處理」，依本人部門缺簽及車輛部流程顯示，一案去重、前五筆可直開案件；與原十項手動通知設定分開，不改通知收件人設定。寫入後通知快取失效，保留原快取與輪詢頻率，不宣稱跨裝置即時推播。部門以既有正式名稱對應，未來部門改名要同步規則。

隔離DB／API跨部門與偽造拒絕、舊資料／照片結案、Edge／WebKit四尺寸、員工／通知／登入等回歸通過。正式增量全public表內容雜湊守衛，重新核對兩案件／兩車輛關聯／18 audit不變；正式root及三部門只讀驗證1／3／4／8關與通知通過，五資產雜湊相同，短效session已清除。詳見docs/2026-12-01-offboarding-department-signatures.md，私人備份僅忽略目錄，禁止重播或提交。

## 2026-11-26 車輛管理單列工具列（目前最新）

已發布Worker `c2704ac2-30cf-4325-b34c-410713d632ec`，app與admin-ui.css為20261126-9。車輛搜尋、四下拉、套用、重設、列表、圖像、匯出、換車及新增全合併同一列，取代先前篩選與上方操作兩排；搜尋180／140px、狀態／區域／油品短欄，38px高與完整按鈕文字。桌面1024px起全列可見，窄螢幕僅此列橫滑，重繪保留位置；操作type=button，不誤送表單。Edge／WebKit六尺寸及原搜尋／篩選、圖像切換、報班／車商開關回歸通過，正式三資產雜湊一致。只有前端，未改DB／API／Storage／正式業務資料。詳見docs/2026-11-26-vehicle-single-toolbar.md。


## 2026-11-26 車輛篩選與多車商報班（目前最新）

正式Worker `83dfb056-7680-4e64-aeec-90e8c642802c`，app／admin-ui／driver-reporting JS與CSS版本20261126-8；increment 20261126060000已套用。這次只部署前端與SQL，不重部署未變data-api／Storage。車輛篩選移除誤套共用flex，改回響應式grid，六尺寸欄位不溢出、38px一致。

最新要求取代「後台僅亞菲得」：報班／班表列所有啟用dealer的待上線／跑趟中，兩頁車商下拉含零人公司，班表條件按帳號記憶。後台提前排班與司機前台開關分離；廠商管理的driverReporting個別開關現在支援其他車商，預設與既有狀態不變，原共用月份開放／禁休／送出鎖定不變。齒輪捷徑按insurancePartners權限顯示；廠商儲存會invalidate快取，stamp含報班開關。新目錄RPC只回最小資料、限service_role；司機只讀本人，沒有其他公司目錄。

副本演練及正式全部public原資料雜湊守衛通過，兩頁正式指定車商均18位；沒有改權限、休假、配車或重播私單。Edge/WebKit車輛六尺寸、多車商篩選／開關／快取／零人公司、53人完整班表及既有業務回歸通過。五資產雜湊、正式角色／頁面查核通過，臨時session已清除。詳見docs/2026-11-26-vehicle-filters-reporting-dealers.md。


## 2026-11-26 三欄駕駛建檔與操作列（目前最新）

已發布Worker `eba84d42-0d19-4093-b6ee-19990e841861`、data-api及增量 `20261126050000_driver_optional_identity`，app／admin-ui.css 20261126-7。新增駕駛只需姓名、手機、所屬車隊／車商，區域及證件選填；national_id改可NULL但保留非空唯一約束，前後端明確空字串轉NULL，不製造假身分號。後端核對啟用dealer並帶fleet_name，既有資料未提供欄位不清空，舊區域可原樣保留。新增／編輯成功後彈出缺少附件提醒，實際適用合約後補。

駕駛管理不是只調按鈕樣式：已把標題、搜尋、車商、新增與匯出整併一列，覆寫舊CSS的跨欄規則；手機標題＋並排兩按鈕、下方搜尋／車商。下線管理在上線管理正下方，含正式全公司舊排序CAS／audit調整及缺key相容，其他分組／名稱保留。

依當次使用者授權新增18筆指定車商駕駛，姓名手機核對無舊匹配，只建立基本資料與待上線預設，不配車、不帶班別或猜其他欄位。來源／私單／SQL／備份均僅存忽略目錄，不在公開repo；不可重放當作部署seed。副本演練及重跑防重、正式原駕駛／其他public表雜湊守衛、18筆實際欄位與三資產／正式UI查核通過，臨時session已清除。詳見docs/2026-11-26-driver-minimal-registration.md。


## 2026-11-26 下線管理、後台規範與班表速度（目前最新）

已正式發布Worker `e2b86f64-c7a8-4592-ad99-f7d8b4622d32`、data-api及migration `20261126030000`／`20261126040000`。app與共用後台／退隊資產20261126-6，登入沿用上一版、不使用被拒絕的自訂車牌圖片。新增司機空白資料不再誤配所有車牌，後台共用38px按鈕、集中標題操作／篩選與可捲動內文視窗，規範見docs/ADMIN_UI_GUIDELINES.md。

下線管理在禮賓司機選單，獨立driverOffboarding及driverOffboardingApprove權限（不批次全開）。發起／原因／離職日→車輛部同意建立離職日有效車輛的返還檢查→司機十張及損傷拍照→照片審核→七關簽認→結案才立即解除本人配車並停用本人登入。逾期仍可補傳、共同駕駛／歷程／保單保留；配車被改或未來換車未處理則拒絕結案，不覆蓋資料。七關保存確認日期、金額與伺服器作者時間，不自動扣薪。列印退隊單及返還照片；九項車況及簽名仍可紙本填寫。詳見docs/2026-11-26-driver-offboarding.md。

班表只解析必要配車欄位一次、stamp不帶整車附件，JIT設定限相關函式。當次正式DB查詢約3.51秒→0.11秒，正式API約0.26秒，非全裝置保證。84張原表／811筆Storage metadata最新副本演練及正式原欄位雜湊守衛一致；新workflow／Edge/WebKit與既有通知、員工、費用、班表、換車、登入audit回歸通過。正式只讀查核與五資產SHA一致，臨時session已清除，沒有提交真實退隊表單或改員工權限。


## 2026-11-26 置中淡入與電腦圖片品質（目前最新）

已發布Worker 5203cc8f-8deb-48b3-9928-b8be8cd057d4，app／login.css版本20261126-5。使用者最新要求登入框在畫面中間：電腦水平／內容區垂直置中，首次1000ms淡入並上移16px；boot同狀態不重建DOM，驗證／錯誤／標語／時段不重播，減少動態效果直接顯示。手機保留上照片下表單。桌面cover滿版、超寬70%取景；新detail WebP約0.5–0.6MB，手機小圖仍約78–85KB，Cloudflare每次只載對應時段。原生素材仍1672×941，非4K；改善細節與壓縮保真，不能宣稱解析度提高到4K。Edge/WebKit三時段十尺寸、動畫／A11Y／草稿／防連點、正式資產與七尺寸公開頁查核通過，無DB或後端變更。詳見docs/2026-11-26-centered-login-motion.md。

## 2026-11-26 登入桌面滿版修正（目前最新）

使用者回報contain兩側留白，桌面已改cover底部置中；2:1以上超寬螢幕表單靠上避免遮車，手機仍保留等比完整車隊與下方登入框。CSS版本20261126-4、app20261126-3；Worker 9c03bb49-5e38-449a-8446-54556e75ea91。Edge/WebKit三時段十尺寸與超寬螢幕驗證通過，無DB或後端變更。原登入發布文件內contain規格已被此修正取代。

## 2026-11-26 早／午／晚車隊登入頁（目前最新）

已依使用者確認預覽發布正式前端，Worker dff5a968-66d4-45cc-955a-cecff9820454，app／login.css版本20261126-3。保留白底原LOGO電腦174px／手機150px，登入框縮為340px、細中性邊框與陰影、無金色頂線；手機LOGO→完整車隊照→登入框。台灣時間05–12晨光／早安，12–18日光／午安，其餘晚景／晚安，標題完整為「早安／午安／晚安，歡迎回來」。六張新WebP分1672／840px，每次只載當下時段的一張，由Cloudflare提供，不增加Supabase圖片下載；原招募圖不改。單次交界計時器與返回頁面核對保留輸入，不新增API輪詢。後台login_slogans排序、停用、跳脫保留，延遲回應只更新文字區、不清掉輸入代碼。

Edge/WebKit三時段八尺寸、時區邊界、單圖下載、表單不遮車、手機鍵盤縮短視窗、防連點與既有auth audit測試通過；正式九資產SHA及四尺寸公開標語／布局核對通過，未送正式登入或業務表單。只部署前端，無DB／權限／登入驗證變更。詳見 docs/2026-11-26-time-aware-fleet-login.md。

## 2026-11-26 員工通知、報班清單與天氣對齊（目前最新）

已發布原 Cloudflare＋雲端 Supabase。首頁舊待處理框移除，上方改小鈴鐺＋數字、點開查看十類提醒；最高管理員在員工管理／通知管理設定各啟用員工可見類別。未設定員工預設無通知，最高管理員看全部；後端與有效功能權限交集，設定採 revision CAS、audit，不改員工權限。每類只回計數＋前五筆，60秒記憶快取、去重、不新增定時輪詢。駕照／驗車30天、保險60天含逾期；待配車按今日有效歷程、報班及借車去重，待工單只讀完成排程不自動建履歷。

兩個增量migration 20261126010000與20261126020000均已正式套用。後者修正正式PostgreSQL指派彙總逾時：只解析必要指派欄位一次，materialized CTE及單函式JIT off；不要移除或放寬全庫timeout。正式API十類提醒查核約282ms。82張原表／807筆Storage metadata副本演練及正式交易前後雜湊守衛通過，無原業務資料覆蓋；臨時session已清除，未送正式業務表單。

司機報班姓名／車牌／天數／審核及編輯同列，窄螢幕表格內橫滑；獨立司機班表不改。首頁單一天氣卡靠右、補掉移除待處理後的空白欄；上方天氣／鈴鐺／登出42px置中，400px以下保留後台天氣隱藏。Edge/WebKit六尺寸對齊及既有員工管理、費用、登入audit、路由測試通過。app等資產20261126-1、通知CSS20261126-2；前端Worker be751ab3-5394-4289-8a0e-5107b777519d，Storage Worker沿用。詳見 docs/2026-11-26-staff-notifications.md。下方舊首頁待辦布局紀錄為歷史，以本節為準。

## 2026-11-25 即時搜尋、司機共用介面與兩種追蹤（最新）

車輛／駕駛管理180ms即時篩選，保留focus／游標／中文組字，車商條件可組合，不新增每字查詢。司機前台集中使用assets/driver-ui.css tokens，規範見docs/DRIVER_UI_GUIDELINES.md：42px按鈕、8/12px圓角、16px表單輸入、共用卡片／視窗／照片及上傳狀態，僅body.is-driver-session生效。15功能四尺寸Edge/WebKit檢查，保養6張／車檢10張與補拍／草稿重整流程通過。

桃園抵達查詢後提供有聲／無聲追蹤，差別僅播報有無司機姓名；取消同樣遵守，無聲仍播報航班。R2 watch新增announceDriver，舊預設有姓名，舊重送不覆蓋明確模式，ETag防覆蓋且createdAt及事件保留。伺服器MP3與瀏覽器fallback共用格式，原5分鐘共用來源／5秒R2輕讀／8小時窗口／3分鐘消失不變。無DB結構／業務資料修改，現有追蹤與配對不批次改寫。正式七資產SHA及未授權拒絕驗證通過，未建立正式追蹤或廣播。資產20261125-7；前端a5b3ce59-1340-4f24-b9ea-85f171772a9b、Storage cef9c108-4637-4a09-8d0a-bd425af7f0a9。電視需重新整理以載入新fallback，原配對不變。詳見docs/2026-11-25-live-search-driver-ui-flight-modes.md。


## 2026-11-25 工單 BOM 關鍵字搜尋修復（最新）

車輛履歷按需載入遺漏 bom_parts／bom_packages，現已補齊；僅 serviceRecords view 且有 serviceRecords 權限可讀最小選項投影，不授予 BOM 管理寫入。搜尋目前保修廠優先但保留其他廠商，NFKC／空白／大小寫規格比對。正式唯讀確認97筆零件、4筆符合5w；乾淨登入直進履歷及帶入價格瀏覽器測試通過，正式 scoped API／前端雜湊核對通過。無 DB schema／業務資料修改。app版本20261125-6；Worker 1f2ffd56-eaae-4fee-bc0c-26c98900d658。


## 2026-11-25 保養完成與班表閱讀修復（最新）

已更新正式前端、data-api 與增量 migration `20261125040000_service_dashboard_details`。保養總覽操作固定兩欄；司機保養未完成／已完成分頁、歷史通知車牌由後端限定本人讀取，修配廠導航取廠商管理新 address。完成表單上傳轉圈／鎖定，內文可捲動而操作列保持可見；新儀表照片 slot=odometer，現在有工單6張／明確尚未有工單5張，舊完成不倒改。照片實體維持私人 R2，Supabase 保存索引，保留舊 Storage 混讀。班表省去空 workspace 載入、DOM 索引加速；freeze 偏好凍結首列／前三欄，無第二個垂直捲軸；頁內禁止原生右鍵，原快捷／剪貼功能保留。後台品牌改部門／職稱，最高管理員無員工編制顯示系統管理。

82張原表欄位／802筆Storage metadata在副本演練與正式交易前後雜湊保持一致；備份包含 metadata，非二進位照片備份。Edge／WebKit手機完整6照片送出、轉圈、捲動及工單分離，班表右鍵／剪貼／偏好／凍結測試通過。正式本人通知／部門職稱、RPC ACL及7個資產雜湊核對通過；臨時session已清除，未送出正式業務表單。前端資產20261125-5；Worker `9cc9a401-9b78-4fa4-8af1-ac40409851cb`。詳見 docs/2026-11-25-maintenance-and-roster-repairs.md。


檢查日期：2026-11-25（Asia/Taipei）。供另一個 ChatGPT Business 帳號的 Codex 在既有系統上接續開發；本文件不包含密碼、登入代碼、Token、服務金鑰、Session 或實際人員／車輛資料。

## 2026-11-25 重新整理保留功能頁（最新）

修正登入恢復把已記憶後台頁面覆寫成 home 的問題；明確桌面啟動優先、一般 F5 回原功能。每分頁 sessionStorage 優先，舊 localStorage 相容，角色／帳號隔離，登出清除；新登入首頁及權限規則不變。Edge／WebKit 跨角色／跨分頁測試通過，純前端 app v20261125-4，無 DB／API 更新。見 docs/2026-11-25-refresh-location.md。

## 2026-11-25 訂餐、保養判讀、班表與選單（最新）

已發布內部全員訂購便當（店家、凍結菜單／價格的單次團、截止鎖單、每人備註及費用統計、CSV）；八方台中參考菜單可編輯，非指定門市最新核價。保養明示衝突日期／數值、需安排與資料待核對分流；前次待工單不遮後續到期。班表合併RPC、20秒小快取與完整 stamp 失效條件，自動換車備註只顯數字。最高管理員新增全公司導航排序／分組／改名，不改有效權限。三個增量 migration 20261125010000／020000／030000，原76表與802筆 Storage metadata 通過保護校驗；app／表格樣式 v20261125-3，班表 v20261125-2。完整表格狀態依後續要求只留小型驚嘆號／正常勾號，點擊展開原因；卡片仍保留詳細原因。見 docs/2026-11-25-office-orders-and-roster.md。

## 2026-11-24 報班清單與換車安排（最新）

已發布日期生效換車：車輛管理／司機班表的「換車安排」，預覽、接替／共用、取消，driver_history 為日期權威，jobs 保存 audit／CAS／防重複。班表自動備註獨立於人工內容，司機只取當日有效車輛；無當日歷史不可 fallback 到過期 raw 駕駛。後台依使用者確認僅亞菲得待上線／跑趟中，前台車商開關不變。報班清單分五欄與手機卡片；含預配車牌。新 migration 20261124020000，原75表與802筆 Storage metadata 通過副本及正式交易雜湊保護。資產 20261124-7，詳見 docs/2026-11-24-vehicle-assignment-timeline.md；不另行同步車輛租借或倒改歷史。17位啟用員工 personal 且完整功能目錄無缺權限已唯讀核對。

## 2026-11-24 班表右鍵選單與原生剪貼（最新操作）

一般每日格子左鍵仍編輯備註／顏色；右鍵僅出車／休假，休假再次選取取消該日。姓名左鍵恢復報班日曆，右鍵改位置，姓名黑色置中。左鍵拖曳矩形後真實 Ctrl+C、點目的格、Ctrl+V 可直接貼上，保留選取／焦點供再次複製；工具列貼上保留預覽。原交易、CAS、200格與休假審核規則不變。Edge／WebKit 真實鍵盤及四尺寸測試通過，純前端、無資料庫／API變更；詳見 docs/2026-11-24-roster-context-menu.md。下方姓名雙擊／左鍵快捷為歷史操作，已被本段取代。

## 2026-11-24 即時通訊與班表快速編輯（最新）

群組聊天修正固定版面／延後載入輸入區／錯誤時保留訊息／成員 metadata 防呆及切換競態。班表改單擊格子開備註／顏色與出車、休假快捷；保養標籤仍開排程。姓名下為駕駛區域＋班表位置，雙擊姓名改位置；車牌下讀車款 model。範圍選取＋Shift／方向鍵、Ctrl+C／Ctrl+V／工具鈕提供最多200格原子貼上與預覽；底部按篩選統計休假／待審。維持單一頁面垂直捲動與原排序偏好。

已增量套用 20261124010000_roster_quick_edit，位置使用獨立 profiles／audit，出車不偽造月報，既有審核狀態與其他日期保留；退回報班不可用快捷悄悄核准。正式原73張表欄位與 Storage metadata 通過交易雜湊校驗，未覆蓋駕駛、車輛、保單或保養履歷。資產 20261124-4，詳見 docs/2026-11-24-chat-and-roster-quick-edit.md；下方雙擊格子描述為舊操作。

## 2026-11-23 班表顏色、排程與廠商目錄（最新）

基準 569997d 後新增：班表雙擊可存格子色彩（預設／自訂／清除、revision CAS、audit、舊客戶端保色）；保養／調胎按鈕以 calendar 權限開完整排程編輯，取消需原因及確認，同步取消通知、保留檔案與歷史，完成案件只讀。有效班表與各角色日曆不再顯示取消排程。廠商管理改為桌面精簡列／手機等高小卡，保留全部類別及操作。

新增已套用 migration 20261123050000／20261123060000（不要修改重放），API 已部署；原 72 張表欄位與 Storage metadata 經備份、隔離演練及正式交易雜湊校驗未變。前端資產 20261123-12，發布明細與測試見 docs/2026-11-23-roster-colors-and-partner-directory.md。

外部亞菲得行控平台 v10 僅做公開頁面／前端檢視，未登入或改動來源；可分階段整合但必須先取得 .gs 原始碼、試算表結構、Google 授權與對帳樣本，詳見 docs/2026-11-23-apps-script-integration-review.md。未完成遷移，不能將前端 API 名稱推測成後端已驗證。

## 2026-11-23 雲端播報與作業更新（優先閱讀）

同日最新班表捲軸修正：移除表格固定高度及內部垂直捲軸，所有司機展開，整頁共用上下捲動；窄螢幕僅保留必要橫向滑動。觸控拖曳的邊緣捲動改為捲動網頁。以 52 位合成司機在 Edge／WebKit 驗證完整末列、表格無垂直溢出、滾輪只動網頁及原排序／篩選流程。純前端，正式  e450e345-9c53-4cd7-a29d-dca00d1b9fae、資產 20261123-10，四檔下載雜湊一致。

正式營運設定：依使用者本次「目前員工權限全開」指示，檢查 17 位啟用員工均為個人權限，再透過既有 staff_employee_save、updated_at CAS、單一交易及 audit 開啟目前 35 項可授權功能。15 位更新、2 位原本已全開；1 位停用帳號、部門／職稱、登入代碼及最高管理員專屬限制不變。交易內校驗其他員工欄位與部門資料未變，提交後唯讀核對全員權限及 15 筆 audit。這是當次正式設定，不是預設權限或 migration，不可在測試／部署／新員工建立時自動重放；不把個別人員資料、私人備份或套用 SQL 提交 Git。

同日最新介面精簡：駕駛管理區域選單下的舊值提示文字移除，五個選項及後端驗證保留；司機班表移除上下箭頭，以拖曳點排序，新增觸控／筆 Pointer Events 排序與取消清理，並保留 Alt＋方向鍵的鍵盤操作，不顯示箭頭按鈕。顯示順序的個人記憶沿用。Edge／WebKit 雙向拖曳、模擬觸控、鍵盤、無提示／無箭頭及原班表流程通過。純前端，沒有資料庫或 API 更動；正式前端 50022b0b-ffd0-427e-97e1-344d443e7f70，資產 20261123-9，四檔正式雜湊一致。下方較早版本／上下按鈕描述為歷史。

最新版本見 [司機班表排序與顯示偏好](docs/driver-roster-preferences-20261123.md)：更名司機班表、雙向拖曳／上下移動、五標準區域、整月／週次／日期區間、隱藏過去、自動擴欄及完成保養反灰。顯示設定與排序按帳號存於目前瀏覽器，不跨裝置同步。既有未知區域不批次改寫；API 驗證新區域但保留不變舊值。無 migration 或舊資料修改。正式前端 7dfc3f6b-7c90-4724-aeb6-8653536cdc5e、data-api 97；Edge／WebKit 及正式唯讀／資產雜湊檢查通過。下方版本為歷史。

最新接續更新見 [班表、司機選取與保養工單](docs/roster-selection-work-orders-20261123.md)：獨立班表頁（沿用 driverReporting 權限）、固定司機／目前車牌／每月班別欄、緊湊全月格；未報班也可後台安排休假；報班清單／意見反饋／交付搜尋更新。所有新司機選取排除離職，九種業務表後端擋新指派但保留既有歷史關聯。保養完成可勾選尚未有工單，仍要里程及四輪照片；後台標示待補登。兩份 20261123030000／040000 migration 已正式部署，不能修改；70 張原表及 Storage metadata 保留校驗通過。正式前端 01e539d4-37af-4d93-925b-85ec441cdee5、data-api 96。本節下方舊版本僅作歷史。

車輛司機頭像修正：先前按需載入的精簡 drivers 投影漏了 photo_url，導致車輛圖像卡片及租借卡片失去頭像。僅 vehicles／vehicleLoans view 補回 photo_url，其他功能維持原精簡資料；partial_tables 及編輯前取得完整紀錄的保護保留。正式 data-api **94**，自訂 Session 驗證不變，沒有 migration／資料寫入。實際 loadAdminData 投影測試、320／390／768／1440px 車輛圖像照片解碼及既有工作區回歸通過；正式唯讀確認兩個 view 含既有頭像且不回傳身分證／駕照欄位，臨時驗證 Session 已移除。

同日後續修正：電視新聞固定靜音、移除新聞聲音開關；廣播不呼叫 pauseVideo，結束後檢查既有播放器並恢復播放，包含延遲暫停事件、可見頁每五秒本機狀態檢查與回頁恢復；不重新下載／重載直播。音訊播放期間不搶回媒體焦點，避免中斷廣播。Edge／WebKit 模擬音訊焦點暫停與延遲暫停、原看板流程皆通過，實體 LG 仍需現場確認。正式三個資產雜湊一致；前端新版 `6b0db875-fa24-4a85-b9ba-ec98b18a8fbe`、看板 JS `20261123-3`，無資料庫或後端變更。本節下列較早前端版本由此取代。

見 [電視語音、交付檢查、班表與通訊](docs/operations-board-inspections-roster-20261123.md)。依使用者選擇，以原生 Worker 相容 gTTS RPC 產生台灣中文 MP3，私人 R2 共用快取，無需 Azure／信用卡／Google API key；正式雲端合成與瀏覽器解碼已驗證，實體 LG 尚待現場點一次啟用播報。後台新增電子廣播及公告圖片；**公告電視前台原本顯示方式不變**。新增交付／返還檢查、無上限損傷照片分頁、單案 ZIP、月班表與每日備註、聊天已讀／群組 @ 及派趟明細樣式。兩個 20261123 migration 已正式套用並驗證原有 68 表欄位及 Storage metadata 不變，不得修改已部署 migration。data-api 93；前端 4c719dd0-ec8e-4f79-b59f-d9abaaf21563，R2 f5494b91-ffbb-475e-9a19-2d71768419a9。下列較早版本僅作歷史。gTTS 不是有 SLA 的官方付費 API，可能限流；保留上傳 MP3 路徑。詳見發布文件的測試／設定及待辦。

## 2026-11-21 員工、部門與統一卡片（優先閱讀）

見 [員工部門管理](docs/staff-departments-20261121.md)。權限管理更名員工管理，保留 adminUsers 鍵；新增部門／職稱 CRUD 與部門權限，既有人員預設 personal 不改原權限。部門繼承是獨立模式，後端 effectiveStaffPermissions 執行，個人設定保留。已有員工使用的部門／職稱禁止刪除；其餘 soft delete、revision、員工 expected_updated_at 與 audit。migration 20261121030000 已部署，不能再修改此檔假裝正式同步；發布交易確認原 65 表既有欄位內容不變。前端 32f7684d-6acc-4820-8b89-031fae1e1695，data-api version 91。部門 UI 按需載入；廠商卡片統一高度及資訊位置。Google Drive／Gmail OAuth 尚未接通；可整合的評估見文件，不可宣稱已授權讀取。

## 2026-11-21 廠商管理排版修正（優先閱讀）

廠商卡片聯絡資訊及操作按鈕在窄螢幕會超出卡片可見區，長電話／備註未斷行。新增 partner-directory 範圍樣式：自適應網格、固定 Logo 欄、可換行完整名稱、狀態固定、資訊與按鈕不溢出；Logo 失敗以安全的文字節點回退。Edge／WebKit 的 320／390／768／1024／1440px、分類切換與編輯入口測試通過。只修改前端，沒有資料庫／API 變更。

## 2026-11-21 首頁待辦縮小

依使用者指定，「待我處理」改成首頁天氣左邊的同尺寸小框，只顯示名稱與待辦總數，不展開明細。點擊小框僅刷新數字，不開對話框／不改案件。手機仍為左右並排，兩框同寬同高；天氣長文字換行避免溢出。沿用原本權限與一分鐘快取，本次只部署前端，沒有後端／資料庫變更。

## 2026-11-21 按需載入與待辦

接續 05fc339，見 [按需載入、後端分頁與待辦](docs/workspace-on-demand-20261121.md)。使用者只要求建議第 1、3、4 項，薪資後端二次驗證仍未實作。新 migration 20261121010000／20261121020000 只增加唯讀函式及台北日期顯示修正，已有完整正式快照備份、隔離演練及正式交易雜湊保護。後台使用 view 白名單查詢；費用為真正伺服器 50 筆分頁與全篩選統計；新增費用／待辦前端模組，原報班／車檢／點數／看板模組改按需下載。首頁待辦按權限顯示保養、保險、罰單，並非自動變更流程。精簡司機清單標記 partial_tables，編輯 driver／vehicle／vehicleFolder 會另讀完整紀錄；不可取消這個保護。正式查核車輛回應 3.56 MB → 418 KB 是特定 JSON 回應改善，不可宣稱整體月流量降 88%。

## 2026-11-21 操作優化與全系統建議

接續 e9c134e，完整建議與驗證界線見 [系統操作與效能檢視](docs/system-usability-review-20261121.md)。本次僅前端：天氣六地同段跑馬燈；點數改搜尋／二十位分頁／固定選取摘要／確認期防連點；費用加篩選／五十筆顯示分頁／統計與逾期提示。既有正式資料、點數交易與收款狀態含義不變，登入頁不變。薪資卡片尚未解鎖時摘要不顯示金額，但後端二次授權尚未新增；工作區大範圍載入、模組拆分與薪資保護列為下一階段優先。不可將前端分頁誤稱已減少 Supabase 傳輸。

## 2026-11-21 航班手機篩選修正

接續本節的取消／航廈播報與八小時追蹤調整見 [看板取消通知](docs/flight-terminal-announcement-20261121.md)。登入頁維持原樣；追蹤確認取消改為紅框與獨立播報、播畢三分鐘逆時針消退，未來超過八小時暫不顯示但保留追蹤。沒有資料庫 migration 或原始資料回灌；來源仍五分鐘，三分鐘來源更新／天氣合併尚未納入。

接續 `8f828bc`，見 [航班手機篩選](docs/flight-filter-mobile-20261121.md)。航班篩選改為正常文流的緊湊收合面板，機場分段選項與小型日期欄位取代舊浮動面板；移除靜態提示及初始空框。只修改前端，不變更資料庫或後端服務。Edge 與 WebKit 引擎的五種寬度、裁切命中與查詢／快取測試通過；未聲稱實體 iPhone 已測試。

正式前端版本 `3d093d80-81a5-40f8-9b0d-1adfac8a5ff3`，資產 `20261121-1`；正式下載的 HTML／JS／CSS 雜湊與測試檔一致。此次沒有建立正式 Session 或提交業務表單。

## 2026-11-20 司機工具列與派趟第四次更新

接續 `5805c62`，見 [司機工具列與派趟更新](docs/driver-toolbar-dispatch-20261120.md)。只變更前端與 R2 天氣文字，沒有業務資料庫 migration 或資料回灌。

- 新增 `assets/driver-ui.css`；所有司機頁面使用同尺寸方形返回與圖示重新整理，頁面分類／月份／分頁集中單一頂列，過長分類在頂列橫向滑動。
- HEY POINT 移除重複標題；航班篩選收進單列彈出區，仍只依班號查詢且保留十分鐘快取。報班與車檢模組保留原流程，只替換工具列。
- 司機重新進入派趟自動今天，頁內換日仍保留；前後台共用簡潔 `dispatch-trip-card` 排版。看板天氣文字省略來源／時間，但 metadata、快取與延遲判斷保留。
- 正式版本：前端 `d2ddfa89-2f44-43ec-ac53-f3dad5a17f20`、R2 `bb4510aa-2318-4724-9069-69fc69fb376a`。十五個司機頁面四種寬度與原流程回歸通過，正式唯讀確認六個主要功能及天氣文字；臨時驗證 Session／電視連結均已清理，沒有業務表單提交或資料回灌。

## 2026-11-20 看板排版、連結與輪播第三次更新

接續 `934ce02`，見 [本次功能與驗證](docs/board-links-weather-ui-20261120.md)。本次只有前端／R2 Worker，沒有業務資料庫 migration 或舊資料回灌。

- 保養表格操作改為文字按鈕；看板管理獨立響應式 CSS，跑馬燈與公告分區更新，未發布草稿保留。
- 電視只顯示公告標題／內文，航空公司與航班編號同列、同字級。跑馬燈交錯顯示公告、六地溫度／今日降雨與 TWSE 加權指數，天氣三十分鐘／台股五分鐘共用 R2 快取，不用 Supabase。
- 永久連結以既有 MEDIA_SIGNING_SECRET 推導的 AES-GCM 加密保存，授權管理員可再次取回。舊雜湊無法逆推，在原電視重新連線時安全補存；未重新連線者需原電視重新整理或產生新連結。清單不回傳 Token，連結仍可撤銷。
- 正式版本：前端 `e9f26981-43f0-4425-ae74-52ca336835e1`、R2 `5cee013d-8eaf-430a-bf5e-37c4556fe9b0`。正式確認六地天氣／TWSE 可用、連結跨管理頁重開後可取回、響應式排版與電視輪播正常；既有看板設定未變，暫時驗證 Session／連結已撤銷。

## 2026-11-20 看板與作業介面第二次更新

完整內容見 [看板管理與多人航班追蹤](docs/board-management-and-operations-20261120.md)。這一節取代下方較早的「原跑馬燈／30 天連結／每分鐘名單」說明。

- 後台新增獨立「看板管理」及可授權的 `boardManagement`。電視專用跑馬燈、公司公告與永久可撤銷連結存於私人 R2 `_flight-board/`，不混用系統跑馬燈。
- 追蹤名單每 5 秒讀 R2；同瀏覽器另以 BroadcastChannel 通知。來源每 5 分鐘共用快取並顯示秒數倒數；慢來源查詢不阻塞名單。
- 同日期同航班合併司機，每頁最多 4 班、每班 4 個姓名，每 8 秒輪播。廣播完成後各筆追蹤 3 分鐘自動隱藏，司機無需取消。取消航班及超過 48 小時的追蹤不顯示，底層檔案保留供稽核。
- 安椅新增／編輯／停用／移除，移除只隱藏庫存，不刪借還／照片。借用中禁止移除與重複借用；顯示目前借用人與時間，歸還後進歷史。
- 點數發放改分頁工作區；補新功能權限。修復車商權限 hidden false 蓋過勾選 true，保留未知舊鍵，後端執行車商功能開關。
- 保養完整表格改成 17 欄，保養／調胎分色、日期數字不亂換行，保留核對里程與待補工單。頁面只有一個垂直捲軸，寬表可橫向閱讀。
- 增量 migration `20261120040000_equipment_inventory_visibility.sql`：備份當下 65 張表後完整隔離演練；只增加隱藏標記與替換用品查詢 RPC，不更新既有業務欄位。
- 已正式發布：前端 `8a21cda8-aee1-4755-985e-3c4be7f16e74`、R2 `70d55e47-d2ce-4d86-ba55-1485c1007b1c`，data-api／flights 亦更新。發布後 65 張表原始欄位／資料列無變更或遺失，791 筆 Storage metadata 保留；驗證用暫時 Session／電視連結已清理。

## 2026-11-20 較早功能發布增補

以下發布晚於本文件最初的 `08d9932` 文件提交；後面各節中的舊版本數字保留作歷史查核，不代表目前正式版本。完整變更與驗證見 [本次發布文件](docs/driver-operations-flight-board-20261120.md)。

- 已發布檢查批次編輯／指定角度抽檢／ZIP 與確認後清理、保養五張照片、HEY POINT 與用品借還、系統頭像、聊天增量／瀏覽器通知與多項手機介面修正。連結管理已停用，歷史資料保留。
- 電視入口 `/flight-board`：私人可撤銷配對、本人追蹤桃園抵達航班、中文廣播及原跑馬燈。台視實測限制外站播放，使用者已同意替換；目前為可嵌入且實測播放的華視新聞 CH52 官方直播。新聞直接連 YouTube，廣播時靜音並恢復。
- 新照片直傳私人 R2，Supabase 保存許可／簽收與 metadata；舊 Supabase 照片混合讀取、原路徑保留。照片／點數／用品新 handler 與前端檔案清單見發布文件。
- 新增三個 migration：`20261120010000`、`20261120020000`、`20261120030000`，不得在正式庫重跑。已以完整正式資料隔離演練及發布後查核，原有 56 張表的既有欄位／資料列無變更或遺失；原有 32 筆檢查任務、280 筆照片紀錄、791 筆 Storage object metadata 保留。
- 派趟改按日期查詢；聊天訊息增量、目錄五分鐘更新；首頁不自動預抓全工作區。電視來源五分鐘共用快取，直連 522 時用壓縮航班備援，必要時標示 TDX 桃園來源；不查其他機場，也不把各台電視轉成全量 Supabase 查詢。
- 新設定名稱：`DIRECT_MEDIA_UPLOAD`（前端）、`MEDIA_SIGNING_SECRET`（兩服務）、`MEDIA_API_URL`／`MEDIA_PUBLIC_ORIGIN`（data-api）、`CTS_LIVE_VIDEO_ID`（R2 Worker，選填非機密）。機密已在原公司服務設定，不在 Git；新帳號須用自己的公司授權。
- 正式前端版本 `3b0a4aac-24f5-4558-b735-7819229b2c64`；R2 Worker `c14f08cd-5eed-4809-8955-dec6eba1328c`。API 與 flights 亦已更新；後續以實際平台與 Git 查核為準。
- 仍需現場確認：電視喇叭、瀏覽器中文語音、首次按「啟用降落廣播」與全螢幕。瀏覽器通知需要網站開啟及允許通知，未實作關閉網站後的 Web Push。

## 1. 接手摘要與證據範圍

本次實際讀取 Git、前後端原始碼、設定檔、migration、測試及既有發布文件；執行 `git fetch origin`、語法與管理操作測試，並唯讀查核正式資料庫版本及 Cloudflare 發布記錄。沒有重建系統、修改正式業務資料或重部署應用程式。

| 項目 | 查核結果 |
| --- | --- |
| Repository | https://github.com/feastogether/heycar |
| 可見性 | 2026-11-20 GitHub 公開 API 回傳 `private: false`，目前為公開 Repository |
| GitHub 預設／正式原始碼分支 | `main` |
| 本次文件建立前的應用程式 Commit | `415ba93e6f9f19a7ef26ce3dbee0211211ae5214` |
| Commit 說明 | Add audited admin leave calendar edits and reversible dated inspection batches |
| 實際開發分支 | `review/fleet-integration` |
| 正式網站 | https://heycar.airvan.workers.dev |
| 招募入口 | 正式網站的 `/hiring` |
| Supabase 專案 | `chnvwziuqcqnllcjqobj`；https://chnvwziuqcqnllcjqobj.supabase.co |
| 正式資料庫 | 唯讀確認 public 基礎資料表 56 張；最新 migration `20261118020000` |
| 正式前端版本 | Cloudflare `7ec4efb1-dae1-464c-88d4-4f1f914ecbf7`，2026-11-18 發布 |
| 最新報班／檢查資產版本 | `20261118-2`，見 `index.html` |

上述 Commit 是文件建立前的應用程式基準，不是要求將新分支 reset 到此版本。交接文件提交後的最新 SHA 請以 `git log -1`／`git rev-parse HEAD` 為準。

### 本機目錄與 worktree

- 原專案／`main`：`C:/Users/nioon/Documents/Codex/2026-05-24/supabase-githubpage-logo-https-www-heycar`
- 實際開發 worktree／`review/fleet-integration`：`C:/Users/nioon/Documents/Codex/2026-05-24/supabase-githubpage-logo-https-www-heycar-fleet-review`
- 對話顯示的 `C:/Users/nioon/Documents/Codex/2026-09-12/context-window-worktree-git-github-github-2` 不是上述 Git 專案；不要在那裡另建一套系統。
- 開始本次工作時兩個 worktree 都在 `415ba93`，開發 worktree 乾淨；fetch 後與 `origin/main` 的 ahead／behind 為 `0 / 0`。
- 原 `main` worktree 有未追蹤的 `desktop/dist/`、`desktop/package-lock.json`、`tmp/`。本次保留，未讀取或提交其可能包含的私人內容。不可 `git clean` 清掉它們，也不可直接整包上傳。

## 2. 系統主要目的與完整功能架構

這是亞菲得 HEYCAR 的車隊營運、員工辦公與合作車商入口。共用一套既有資料庫與登入／權限系統；瀏覽器依角色提供後台、司機、車商、保經等畫面。不是 PHP、WordPress、React 或 Next.js 專案。

| 功能域 | 已有功能與入口 |
| --- | --- |
| 登入與權限 | 員工／司機／合作廠商登入代碼、最高管理員、功能權限、登入紀錄、LINE／LIFF 綁定、個人頭像；共用舊代碼登入已停用 |
| 員工辦公室 | 首頁、內部公告與內容彈窗、員工行事曆、夥伴頭像／姓名／登入代碼分機、個人短訊跑馬燈、今日與明日辦公室天氣 |
| 即時通訊 | 同事聯絡人、頭像、個人對話、群組建立與群組對話、未讀與最近訊息排序、手機版對話介面 |
| 駕駛與上線 | 駕駛基本資料／所屬車商／狀態、文件及 OCR、上線檢核、結案時選擇司機狀態、司機幫手、意見反饋 |
| 派趟 | 訂單匯入、日期左右切換、車商／司機對應、手機卡片、司機執行與完成、車商對未指派訂單指派自家司機 |
| 航班 | 指定航班號碼查詢、桃園／高雄／TDX 資料整合、狀態中文化、共掛班號、十分鐘快取；進入查詢頁不自動載入全部航班 |
| 司機報班 | 車商權限開關、月份開放期間、禁休日、多組條件限休、司機一次送出、超額審核、後台清單／日曆／匯出／審核／不受限的個別日曆修改 |
| 車輛管理 | 車牌／車型／車商／狀態、目前駕駛與駕駛歷程、報廢／出售、保險公司與到期日、保單與罰單檢視、分類文件上傳；列表不直接提供刪除 |
| 廠商與車種 | 車商、保經、保修廠、保險公司等集中目錄、廠商前台權限、車種及 BOM 零件／套餐 |
| 保養管理 | 加油報表匯入、可信里程與日均里程、保養／調胎預測、卡片及表格、排程／日曆、通知目前駕駛或指定司機、司機完成確認、待補工單提醒、群發通知 |
| 車輛履歷 | 人工工單、多類型、每個零件類型、送修原因／實際維修、金額及含稅／未稅拆分、同車同日重複檢查、儲存鎖定與版本保護 |
| 怠速管理 | 多份每日 Excel 匯入、日／週檢視、全車清單、駕駛顯示、時分編輯、截圖／高清圖片／Excel 匯出、車輛可見設定 |
| 罰單管理 | 新增／匯入、100 筆分頁、處理回報與歷程、附件、期限排序與急件、資料待清理、車商權限隔離及手機精簡卡；歷史資料曾依要求清空，功能保留 |
| 保險中心 | 報價、補件重送、車商確認與更改原因、保費、保單／收據、保險期間、批改／新增、狀態稽核、完成回寫車輛保險、續保提示 |
| 車輛檢查 | 後台發起、日期批號、十個拍攝位置、壓縮上傳、草稿、指定角度補拍、審核、照片版本、共用車任務、整批取消／可復原刪除 |
| 內部租借 | 目前借用人／時間、預借、核准／還車／結案、版本及重複操作防護；與正式駕駛指派分開 |
| 其他營運 | 對司機公告、個人訊息、費用、緊急事件、跑馬燈號、標語、連結、寄信管理與標籤列印、儲存空間、流量及衛星犬監測 |
| 招募 | `/hiring` 宣傳頁、機場視覺、可編輯價格及方案／介紹、應徵資料及後台管理 |
| Windows 列印站 | `desktop/` Electron 全螢幕入口，車輛租借／寄信管理兩選項，載入正式網站並使用有效帳號登入 |

選單以 `app.js` 的 `adminNavLabels`、`adminNavDepartments`、`adminPermissionCatalog()` 及各角色 render／load 為準。舊權限鍵 `fleetOperations`、`calendar`、`maintenanceNotifications` 仍支援整合後功能，不可因主選單沒顯示就直接刪除。

## 3. 已完成、開發中、未開發與歷史狀態

### 已完成並有發布依據

- 11/17：車務整合、獨立舊保養基準、保養到工單流程、租借還車修正、車輛檢查、當時最新舊站資料接入。
- 11/18：手機頭像／報班版面與返回、條件限休、雙司機共用檢查、直接點位置格拍照。
- 11/18 最新：後台不受限日曆編輯、保留審核／修改紀錄、位置示意拍照格、日期批號及整批取消／可復原刪除。
- 正式 migration 及 Cloudflare 最新版本在本次重新查核一致。不能把 11/13 的「僅本機／尚未發布」歷史文件當作現況。

### 現在開發中

文件建立前沒有追蹤中的未提交功能修改，也沒有找到已實作但等待推送的功能分支差異。本次交付是交接文件與開發規範；不把下列提案稱為已開發功能。

### 尚未完成／不能宣稱具備

- 將正式系統完整切換到 Windows 11 Surface Go 2：曾部署自架 Supabase／Docker，但有 Edge Runtime CPU／服務連線等問題；本機 repo 沒有完整可重現的 Go 2 安裝套件。本次未連線該電腦，無法宣稱修好或已切換。
- Google Drive 保單的全自動持續同步／抓取：沒有看到可部署的排程同步服務；目前檔案或來源連結必須按實際匯入／上傳流程處理。
- 舊站 `https://heycars.vercel.app/` 與新版雙向自動同步：未建置。11/17 接入僅為當次遷移，不能視作舊站後續變更會自動進來。
- 新機單一步驟重現開發環境／完整 CI：根目錄沒有 package.json、依賴 lockfile 或統一測試 runner，部分預覽依賴私人資料夾。下節給出明確重建依賴方式。
- 同車多人已有不同照片進度的自動合併、拍到一半直接換另一司機續拍：不支援；保留原紀錄並由管理員決定取消重發，不能自動混合照片。

## 4. 技術與 API 架構

```text
瀏覽器（index.html + 原生 JS/CSS）
 ├─ config.js → Supabase functions/v1/data-api（POST action + x-afide-session）
 │   ├─ app_sessions 驗證／角色與功能授權
 │   ├─ Supabase JS server client → PostgreSQL／PostgREST
 │   └─ 工作流模組 → 具權限限制的 PostgreSQL RPC／交易與稽核
 ├─ functions/v1/flights → 機場公開資料／TDX
 └─ Cloudflare heycar（frontend-worker.js）
     ├─ ASSETS → cloudflare-public
     ├─ /api/office-weather → Open-Meteo
     └─ /api/storage、/files/* → STORAGE Service Binding
         → heycar-r2-storage → 私有 R2 heycar-attachments

車輛檢查照片另存 Supabase 私有 vehicle-inspections bucket；
一般舊附件保留 Supabase attachments／歷史網址，不能假設全部都在 R2。
```

### 前端

- 無框架、無根目錄打包依賴。`app.js` 管理狀態、畫面、表單、API、匯入與輪詢；`index.html` 控制 JS／CSS 載入順序。
- `window.AFIDE_CONFIG` 提供公開端點，並非放服務端密鑰的位置。
- 專用功能分出 `HeycarFleetReports`、`HeycarDriverReporting`、`HeycarVehicleInspections` 等全域模組；不要破壞 mount 參數、API 回傳包裝及路由。
- Excel、OCR、截圖、LINE、地圖有按需載入的 CDN 依賴；離線環境不能假設全部可用。
- 天氣、聊天、派趟等各自快取／更新；不要為修一頁而全站提高輪詢頻率。

### 後端與身分

- Supabase Edge Functions 使用 TypeScript／Deno；data-api 是 `action` 分派 API，不是每張表直接開放給瀏覽器 CRUD。
- 登入回傳應用工作階段，後續以 `x-afide-session` 傳入；`app_sessions` 記錄角色、有效期限及對應人員。這不等同純 Supabase Auth 瀏覽器登入流程。
- 通用 load／save／delete 以角色、功能鍵、欄位白名單及關聯限制控管；報班、保險、保養、檢查、租借等使用專用動作與 RPC。不要繞過它們直接 upsert 整張車輛。
- 例：`load_driver_reporting`、`submit_driver_reporting`、`review_driver_reporting`、`admin_edit_driver_reporting`；`inspection_load`、`inspection_create`、`inspection_photo`、`inspection_submit`、`inspection_batches`、`inspection_batch_action`。完整 action 清單以 handler 與 `index.ts` 分派為準。
- 伺服器使用 `SUPABASE_SERVICE_ROLE_KEY`，因此 API 的授權檢查不可省略；SQL SECURITY DEFINER 函式的 EXECUTE 權限也必須維持限制。
- CORS 已限定正式站並處理允許來源；遷網域須同步查前後端與第三方設定，不能只改 DNS。

### 資料庫與附件

正式 PostgreSQL 為資料權威；本機 PGlite／JSON 都只是測試或預覽。重要資料群如下（不是全部 56 表的替代 schema）：

| 資料群 | 重要資料表 |
| --- | --- |
| 人員／授權 | `drivers`、`admin_users`、`insurance_partners`、`app_sessions`、`login_audit_logs`、`key_access_codes`、`avatar_profiles` |
| 車輛／履歷 | `vehicles`、`vehicle_types`、`vehicle_service_records`、`bom_parts`、`bom_packages`；`driver_history`／`vehicle_files` 等保存在車輛欄位 |
| 派趟／上線 | `dispatch_orders`；上線欄位與檔案透過駕駛資料及專用工作流保存 |
| 車務／保單／罰單 | `fleet_idle_daily`、`fleet_fuel_stats`、`fleet_service_baselines`、`fleet_policy_documents`、`fleet_fines`、`fleet_fine_updates`、`fleet_fine_files`、`fleet_migration_reviews` |
| 排程／通知 | `calendar_events`、`maintenance_notifications`、`maintenance_notification_batches`；`maintenance_records` 為既有資料模型，不可與新工單混淆 |
| 保險 | `insurance_requests` 與其資料欄位／歷程、廠商與車輛保險欄位 |
| 報班 | `driver_reporting_months`、`driver_reporting_submissions`、`driver_reporting_audit` |
| 檢查 | `vehicle_inspection_batches`、`vehicle_inspection_tasks`、`vehicle_inspection_photos`、`vehicle_inspection_audit` |
| 租借 | `vehicle_loans`、`vehicle_loan_actions` |
| 員工／通訊 | `staff_announcements`、`staff_calendar_events`、`staff_notes`、`admin_chat_messages`、`admin_chat_groups`、`admin_chat_group_members`、`admin_chat_group_messages` |
| 營運／招募 | `announcements`、`announcement_reads`、`personal_messages`、`payment_notices`、`marquee_messages`、`emergency_events`、`feedbacks`、`driver_links`、`driver_helper_articles`、`login_slogans`、`mail_recipients`、`mail_shipments`、`hiring_pages`、`hiring_applications` |

`supabase-schema.sql` 是早期基礎結構，不是最新正式資料庫完整 dump；必須搭配 migration 和當下正式 schema。新庫重建不能直接以此檔案推定成功。資料表列數會隨營運增加，11/17、11/18 發布文件的數字是當日查核值，不是本日全量筆數。

附件還原需同時處理表格／metadata 與實體物件：Supabase `attachments`、`vehicle-inspections`、Cloudflare R2，以及外部 Google Drive 來源可能並存。只還原 SQL 不會還原全部檔案。

## 5. 重要檔案與資料夾

| 路徑 | 用途／注意事項 |
| --- | --- |
| `AGENTS.md` | 後續 Codex 操作規範；新帳號先讀 |
| `PROJECT_HANDOVER.md` | 本文件，當前交接入口 |
| `app.js` | 主應用；角色畫面、狀態、表單、車務、匯入、聊天、登入等核心 |
| `index.html` | 主頁入口、資產載入順序與快取版號 |
| `config.js`／`config.example.js` | 公開 API／LINE 設定及範本，嚴禁服務端密鑰 |
| `styles.css`／`heycar-ui-enhance.css` | 全站基礎樣式與增強；全域 input 規則曾造成 checkbox 跑版 |
| `login.css`／`hiring.css`／`staff-home.css` | 登入、招募及員工首頁 |
| `assets/fleet-reports.js` | 車牌正規化、怠速／加油／罰單解析、可信里程與預測純計算 |
| `assets/driver-reporting.js`／`.css` | 報班前後台、規則、日曆、審核與管理員編輯 |
| `assets/vehicle-inspections.js`／`.css` | 檢查拍攝／壓縮／草稿／補拍／審核／批次管理 |
| `assets/workspace-refinements.css` | 車務及手機版細節覆寫；注意 CSS 載入順序 |
| `assets/` 圖片 | 現行 Logo、favicon、招募主視覺、壓縮飛機輪播等；不能未檢查引用就刪除舊素材 |
| `supabase/functions/data-api/index.ts` | API 入口、session／權限、欄位與資料保護、通用／專用 action 分派 |
| `…/insurance-workflow.mjs` | 保險狀態、角色操作、文件／金額／車輛同步 |
| `…/employee-workflow.mjs` | 個人頭像、保養排程／完成等工作流 |
| `…/onboarding-workflow.mjs` | 上線結案及駕駛狀態 |
| `…/driver-reporting.mjs` | 報班 API 驗證及 RPC 呼叫 |
| `…/vehicle-inspections.mjs` | 檢查權限、照片與簽名網址、批次／任務 API |
| `…/vehicle-loans.mjs` | 核准／還車／結案的專用 RPC adapter |
| `supabase/functions/flights/index.ts` | 航班來源、快取、狀態與班號整合 |
| `supabase/functions/storage-api/index.ts` | 既有 Supabase 附件 API，不能當作 R2 Worker |
| `supabase/migrations/` | 增量結構、資料保護、工作流 RPC 與權限；檔名有順序 |
| `supabase-schema.sql`／`supabase-update-20260530.sql` | 歷史建庫／更新檔，非最新一鍵安裝腳本 |
| `cloudflare/frontend-worker.js` | 靜態資產、同源 storage proxy、快取策略 |
| `cloudflare/office-weather.js` | 辦公室天氣代理／快取 |
| `cloudflare/r2-storage-worker.js` | Session 驗證、私有 R2、下載簽章、容量及附件操作 |
| `wrangler.toml` | 只部署 `heycar` 前端 Worker；binding ASSETS／STORAGE |
| `wrangler.storage.toml` | 只部署 `heycar-r2-storage`；R2 ATTACHMENTS binding |
| `scripts/build-cloudflare-frontend.ps1` | 複製前端至 `cloudflare-public/`，會遞迴清除該輸出目錄 |
| `scripts/preview-*.cjs` | 本機整合預覽、記憶體／磁碟 PGlite adapters；不是正式後端 |
| `scripts/test-*.cjs`／`test-*.sql` | 單元、資料庫、權限與瀏覽器流程測試；SQL 測試只供隔離測試庫 |
| `desktop/` | Electron 列印站；獨立 package.json、啟動器與 preload |
| `docs/` | 功能及發布驗證紀錄，按日期判讀；較舊文件可能已被後續發布取代 |
| `DEVELOPMENT-HANDOFF.md` | 原有長期歷史交接；先讀最上方最新註記 |
| `AUTH-AUDIT-FIX.md`、`CHAT-GROUPS.md` 等 | 個別功能歷史設計，不取代現行程式 |
| `.fleet-preview/`（Git 忽略） | 預覽 DB、fixture、私人正式備份／驗證；可能含個資，不能整包推 GitHub |
| `cloudflare-public/`、`.wrangler/`（忽略） | 產物、CLI 本機狀態；不是原始碼或交接憑證 |
| `tmp/`／`desktop/dist/`（原 main 未追蹤） | 未納管暫存／桌面產物，先分類查明，不當成可公開檔案 |

## 6. 安裝與本機啟動

### 全新電腦／新帳號

安裝 Git、Node.js 24 系列（本次執行為 24.12.0），需要瀏覽器流程時安裝 Microsoft Edge。正式發布另需要 Supabase／Cloudflare CLI 與各自被授權的帳號。

只複製以下程式碼區塊，不要連 PowerShell 的 `PS C:\…>` 提示字一起貼上：

```powershell
git clone https://github.com/feastogether/heycar.git heycar
cd heycar
git status --short --branch
git log -1 --oneline
# 可用自己的功能分支，不必建立新的網站／資料庫。
git switch -c work/next-change

# 現有測試硬編碼從 .fleet-preview/node_modules 載入 PGlite。
npm install --prefix .fleet-preview --no-save @electric-sql/pglite@0.5.15 playwright@1.65.0
$env:NODE_PATH = Join-Path (Get-Location) '.fleet-preview/node_modules'
```

這只安裝本機測試依賴，不代表前端需要 npm build。版本是本次已安裝查驗值；未來升級需回歸，不要直接認為最新版等價。現有測試多使用 `channel:'msedge'`；沒有 Edge 的平台需安裝對應瀏覽器並調整測試設定，不能只執行預設 Chromium 安裝就假設可跑。

### 安全的合成資料預覽

新 clone 不包含 `.fleet-preview/data.json`。可由已追蹤的測試 fixture 建立，不要向正式環境下載個資來取代它：

```powershell
node -e "const fs=require('fs');fs.mkdirSync('.fleet-preview',{recursive:true});fs.writeFileSync('.fleet-preview/data.json',JSON.stringify(require('./scripts/test-local-fixture.cjs').fixture));"
$env:REPORTING_PREVIEW_DB = 'memory'
$env:INSPECTION_PREVIEW_DB = 'memory'
node scripts/preview-fleet-workspace.cjs
```

在同一台電腦開啟 `http://127.0.0.1:4183/`，以頁面上預覽角色切換；僅綁 loopback，不可公開暴露預覽伺服器。停止按 Ctrl+C。記憶體 DB 重啟會清除測試報班／檢查；不要在既有工作目錄重跑 fixture 產生指令覆蓋原預覽進度。

本機 fixture 的資料操作會寫入本機 JSON／PGlite，預覽 API 替代正式端點；單純用靜態伺服器開正式 `config.js` 則可能仍連正式 API，兩者不可混淆。正式登入請勿用於測試寫入。

原開發機另有未追蹤依賴及私人預覽資料；新帳號若換機，依上面合成流程啟動，不要求搬運全部 `.fleet-preview`。

### 桌面程式

```powershell
cd desktop
npm install
npm start
# 僅要打包安裝程式時：
npm run dist
```

Electron 目前為載入正式網站的全螢幕殼，不是本機資料庫，也不是免登入後門。EXE 為未簽署發行的可能情況，Windows 智慧型應用程式控制問題不能以要求使用者關閉系統保護作為預設解法；先確認發行簽章及可信安裝方式。

## 7. 測試方式與目前驗證

先在專案根目錄設定上述 NODE_PATH。測試使用 Node stripTypeScriptTypes／VM、PGlite 及 Playwright；不要在正式資料庫直接執行 `test-*.sql`。

```powershell
node --check app.js
node --check assets/driver-reporting.js
node --check assets/vehicle-inspections.js
node scripts/test-auth-audit.cjs
node scripts/test-dispatch.cjs
node scripts/test-service-completion.cjs
node scripts/test-driver-reporting.cjs
node scripts/test-reporting-range-rules.cjs
node scripts/test-shared-inspections.cjs
node scripts/test-admin-leave-and-batches.cjs
node scripts/test-vehicle-inspections.cjs
node scripts/test-vehicle-loans.cjs
```

| 測試組 | 主要檢查 |
| --- | --- |
| `test-login`／`test-auth-audit`／`test-storage-signing` | 登入、舊共用碼拒絕、成功失敗稽核、分頁、儲存簽章 |
| `test-dispatch` | 派趟匯入／車商隔離／航班快取及可選瀏覽器檢查 |
| `test-legacy-service-baselines`／`test-service-completion` | 獨立基準、不自動寫工單、排程通知與完成／工單連結 |
| `test-driver-reporting`／`test-reporting-range-rules` | 資格、月份／禁休、超額、條件限休、角色與資料保護 |
| `test-admin-leave-and-batches` | 不受限管理編輯、審核歷史、批號、刪除復原、取消、權限與版本衝突 |
| `test-shared-inspections`／`test-vehicle-inspections` | 同車單任務、領取互斥、十張與補拍、版本保留及照片恢復 |
| `test-driver-reporting-ui`／`test-mobile-reporting-ui` | 前後台實際入口、手機月份列／返回／日曆、頭像、限休及共用任務 |
| `test-vehicle-inspections-ui` | 十位置點拍、壓縮／草稿／補拍／審核、批次刪除復原、借還車 UI |
| `test-workspace-refinements-ui` | 車務及手機版整合介面 |
| `test-onboarding-workflow`／`test-staff-home`／`test-chat-groups` 等 | 上線結案、首頁、通訊、招募與營運回歸 |

瀏覽器測試另外逐支執行：

```powershell
node scripts/test-driver-reporting-ui.cjs
node scripts/test-mobile-reporting-ui.cjs
node scripts/test-vehicle-inspections-ui.cjs
node scripts/test-workspace-refinements-ui.cjs
```

預覽／UI 測試使用 4183、4191、4194、4195 等本機埠，逐支啟動最安全。占用時先辨識擁有程序，不要殺掉所有 Node。既有腳本可能有 timeout 或依賴網路／CDN，失敗須確認原因，不要直接略過。

本次 2026-11-20 重跑主程式與兩個功能模組語法檢查，及 `test-admin-leave-and-batches.cjs` 通過；沒有宣稱本日重跑整套測試。11/18 完整功能與手機驗證結果見當日發布文件。

## 8. 部署方式與回復原則

### 工具與服務登入

原機查驗 CLI：Supabase 3.0.0、Wrangler 4.152.0。可安裝對應版本工具或使用 npx Wrangler；Supabase CLI 用官方平台套件／正式安裝方式。**新帳號不會繼承舊帳號 CLI 授權**，先以自己的 GitHub、Cloudflare、Supabase 帳號取得公司授權並登入。各版本 flag 以該版 `--help` 為準。

### 發布前檢查

1. fetch，確認工作目錄、差異、原始資料保護修補及目前遠端 SHA；保留所有未提交檔案。
2. 先以唯讀 metadata 查正式 migration／schema，確認只需套用哪些新增檔。不得把全部歷史 migration 直接 `db push` 到正式。
3. 對正式 schema、函式、索引、觸發器、資料與附件做可復原備份；實體附件另備份，不是只有物件 metadata。
4. 在完整備份的隔離庫演練必要增量 migration，檢查原欄位、筆數與資料。正式執行採交易、合理 timeout／鎖定、提交前資料保留檢查。
5. 先相容資料庫增量，再相依 API，最後前端；同時保留舊 API／前端版本的回復方式。功能測試與角色／手機驗證通過才發布。

### 正式命令範例（會修改線上，非交接時直接執行）

```powershell
# 先唯讀確認目標，不是本機 Go 2：
supabase db query --remote=chnvwziuqcqnllcjqobj --read-only "select max(version) from supabase_migrations.schema_migrations;"

# 僅在已審查增量 SQL 與備份完成後：
supabase db query --remote=chnvwziuqcqnllcjqobj --file <已審查的增量交易SQL路徑> --yes

# 專用應用 Session 驗證在 handler 中實作，保留既有部署旗標：
supabase functions deploy data-api --remote=chnvwziuqcqnllcjqobj --no-verify-jwt --use-api --yes

# 執行 build 前核對腳本解析的 output 是當前 repo/cloudflare-public。
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/build-cloudflare-frontend.ps1
npx wrangler@4.152.0 deploy --dry-run --config wrangler.toml
npx wrangler@4.152.0 deploy --config wrangler.toml --message "本次功能與資料保護摘要"
```

Shell 命令的 `<…>` 是說明用占位符，實際執行要替換成已確認路徑，不要原樣貼入。只改前端不用重部署未變 API；只改 data-api 不要順便發布 flights／storage-api。

R2 Worker 只有在其程式／設定確實改動時另用 `--config wrangler.storage.toml` 部署；不能用該設定覆蓋前端，也不要重新建立現有 bucket。flight 服務依獨立變更範圍另行部署並保留其現有存取規則。

有 `?v=` 的 JS／CSS 在 Cloudflare 設為一年 immutable。修改任何該資產必須同時改 `index.html` 對應版本，不可沿用舊 URL。資產輸出不要手動改後漏回原始碼。

發布後確認首頁與功能 JS 版號、角色隔離、原駕駛歷程／文件／保險日期、修改範圍內工作流及手機 320／390／768／1440px。檢查照片頁「開始」可能真的領取任務；正式驗證不可點實際任務造成業務狀態變更。必要測試用短效 Session／合成資料須完成清理，從不寫進 Git。

回復應用程式版本與回復資料是兩件事。不能為回退 UI 把幾天前的 SQL 全庫還原，抹除期間新增資料；先評估相容性，針對確認範圍修復。未經明確授權不刪表、清空資料或覆蓋歷史。

## 9. 環境變數及外部服務設定（只有名稱／用途）

| 所在 | 名稱 | 設定方式／用途 |
| --- | --- | --- |
| 公開 `AFIDE_CONFIG` | `SUPABASE_URL`、`DATA_API_URL`、`FLIGHT_INFO_URL`、`STORAGE_API_URL` | `config.js`；端點可公開，正式 storage 使用同源 `/api/storage` |
| 公開 LINE 識別 | `LIFF_ID`、`LINE_CHANNEL_ID` | `config.js`，對應公司 LINE Developers 應用；網域／LIFF callback 需一起設定 |
| Supabase Functions | `SUPABASE_URL`、`SUPABASE_SERVICE_ROLE_KEY` | Supabase 提供／Dashboard Secrets；服務端使用，絕不傳給瀏覽器 |
| data-api secret | `ADMIN_ACCESS_CODE` | 最高管理員驗證來源；既有值不抄入文件，不擅自旋轉 |
| LINE secrets | `LINE_CHANNEL_ACCESS_TOKEN`、`LINE_LOGIN_CHANNEL_ID`（或 `LINE_CHANNEL_ID`） | Supabase Function Secrets；通知及身分驗證使用 |
| 衛星犬 secrets | `EUP_COMPANY_CODE`、`EUP_ACCOUNT`、`EUP_PASSWORD` | Supabase Function Secrets；伺服器查詢，不能放前端或文件 |
| TDX secrets | `TDX_CLIENT_ID`、`TDX_CLIENT_SECRET` | flights Function Secrets；沒有設定時不能假設所有來源可用 |
| R2 Worker | `SUPABASE_URL`、`STORAGE_QUOTA_BYTES` | `wrangler.storage.toml` vars；容量目前設定 10 GiB |
| R2 Worker secrets | `SUPABASE_SERVICE_ROLE_KEY`、`FILE_SIGNING_SECRET` | Cloudflare Secrets／`wrangler secret put <名稱> --config wrangler.storage.toml`，不要將值列在命令列或提交 |
| Worker bindings | `ASSETS`、`STORAGE`、`ATTACHMENTS` | 分別為前端資產、既有附件 Worker、私有 R2 bucket；非一般文字 secret |
| 舊 storage-api | `STORAGE_QUOTA_BYTES` | 舊 API 自己的容量設定與預設值，不能拿它推定 R2 容量 |
| 本機預覽 | `FLEET_PREVIEW_PORT`、`FLEET_PREVIEW_DATA` | 指定本機埠、fixture 路徑，不應設定正式資料庫 URL 取代 fixture |
| 本機測試 | `REPORTING_PREVIEW_DB`、`INSPECTION_PREVIEW_DB`、`INSPECTION_PREVIEW_FILES`、`NODE_PATH` | 記憶體／磁碟測試庫、照片測試目錄、JS 測試依賴路徑 |

其他服務：機場公開航班資料、Open-Meteo 天氣、OpenStreetMap／Leaflet、jsDelivr／cdnjs 的 XLSX／OCR／截圖函式庫。Google Drive 若要新增同步需另外設計 OAuth／權限、增量／稽核及失敗處理，不能把目前連結當成已有同步服務。

GitHub／Cloudflare／Supabase 的帳號授權以各新帳號個別邀請為原則；不要搬 `.wrangler`、CLI credential store、瀏覽器 profile、Session、舊帳號登入碼。根目錄目前沒有已追蹤的通用 `.env` 模板；不要將所有服務 secrets 蒐集到公開 repo。備份 private 資料夾也不得當成可公開下載包。

## 10. 必須遵守的業務邏輯與計算規則

### 絕不可覆蓋既有車輛資料

- 上傳文件／保單只改該文件與必要保險欄位，不能把 `driver_history`、`current_driver_id`、`vehicle_files`、指派駕駛或其他車輛欄位變成空值。
- 不使用載入不完整的整筆物件做廣泛 upsert；省略欄位不是清空指令，明確清空與未提供必須分開。既有保護及 expected revision／updated_at 必須保留。
- 內部借還車只是內部小紀錄，不改正式駕駛與駕駛歷程。
- 正式資料勝過舊站與本機 fixture；資料遷移以 stable ID／車牌／來源證據差異比對，不做整庫覆蓋。

### 保養／調胎與工單

流程：上傳加油里程 → 系統預測 → 管理員手動排程 → 保養日曆 → 通知司機（含內容與廠商）→ 司機點完成 → 更新完成狀態／預測 → 車輛履歷提示待補工單 → 管理員實際登錄工單。

- 舊系統基準放 `fleet_service_baselines`，與 `vehicle_service_records` 真實工單分離；司機完成確認也不自動製造工單。
- 廠商來源以廠商管理 `insurance_partners` 分類資料為準；安排預設目前駕駛，管理員可以改派，不能建立互不相干的第二套名單。
- 加油有效讀數至少 3 筆、跨度至少 7 天才計日均；採 21 天指數衰減權重。日均為各段公里加權總和／天數加權總和，四捨五入至小數 1 位。
- 預測里程＝最近可信里程＋日均×距今天數，四捨五入；加油資料超過 30 天或未來日期不外推。可疑／倒退里程不直接算出誤導預測，保留資料待核對。
- 保養預設間距 10,000 km、調胎 20,000 km，已有明確下次里程優先；剩餘 ≤0 為已達里程，≤500 km 或預估 ≤7 天為即將到期。
- 有排程優先顯示排程；過期未完成顯示「排程已過期，請改排」，不並列互相矛盾的建議日期。

### 工單類型與稅金

- 類型可複選，每個零件也有類型；同一類型全系統顏色一致。對外顯示送修原因與實際維修。
- 上方明細總和為輸入金額 S。未稅：net=S、tax=round(S×5%)、gross=net+tax。含稅：gross=S、net=round(S/1.05)、tax=gross−net。
- S=3650：未稅輸入 → 未稅3650／稅183／含稅3833；含稅輸入 → 未稅3476／稅174／含稅3650。列表及編輯當下都須一致。
- 防連點、同車同日相同項目重複及資料庫版本檢查都不可移除。

### 報班

- 司機資格受所屬車商權限與狀態控管；既有預設為亞菲得股份有限公司且跑趟中／待上線，歷史報班仍須可追溯，不因資格異動刪除舊紀錄。
- 當月開放期間、禁休日、多組區間限休均在後端檢查；區間重疊需同時滿足，0 天代表整段禁休。每月預設 4 天，超額可送出待督導審核，與區間硬性上限不同。
- 司機送出即鎖定，已核准綠色、待審核紅色；一般設定不能覆蓋已送出的休假。
- 授權後台可以日曆編輯該月份，不受上述限制，但保存原審核結果、送出時間、修改前後及操作者。此為個別例外，不取消其他司機的一般規則。

### 車輛檢查

- 10 個位置＝外觀四邊＋四角、駕駛座往後拍室內、儀表里程；拍攝壓縮後上傳，保留照片版本，全部完成才能送出。
- 同車雙司機共享一筆任務，兩人可見，首次開始者領取，另一位不能混拍／送出；兩人都能看通過結果。
- 退回只允許指定角度補拍；完成／送出／非本人領取時不能任意改照片。
- 日期批號採台北日期＋當日序號；取消停止未完成任務，已通過保留。刪除為可復原隱藏，照片／稽核不物理刪除；復原不會順便取消原取消狀態。

### 其他權限與呈現

- 車商只能查自家資料與指派自己資料庫司機；匯入司機空白就是待指派，不因電話存在就任意推定人員。
- 罰單自繳期限／繳款期限、零金額、里程異常需走既有校驗／人工核對，不靜默修改或丟棄來源。
- 一律以 Asia/Taipei 解讀業務日期；報表沒資料顯示缺值，不把未知當零。分鐘是累計時間，可超過 24 小時，不可用當天時鐘截斷。
- 手機避免重複大標題／統計阻擋列表；Modal 的儲存／編輯不可被聊天浮鈕蓋住，側欄保留捲動位置。
- 航班至少沿用十分鐘共用查詢快取，不因進頁自動撈全部；不得為方便刷新而增加流量。

## 11. 已知風險與下一階段建議

以下是依實際檔案及歷史證據整理的工作，不代表全部是目前可重現的線上錯誤：

1. **公開 repo 與歷史資訊**：早期文件／Git 歷史曾出現敏感驗證資訊的風險，不能以目前檔案沒值就宣稱所有歷史安全。應另做 secret／歷史掃描及帳號權限盤點；已暴露的憑證按確認範圍輪換，不能把值抄進 issue 或本文件，也不能擅自重寫 Git 歷史。
2. **依賴可重現性**：補根目錄受控開發依賴 manifest／lockfile、統一測試命令與 CI，逐步取消 `.fleet-preview` 硬編碼依賴路徑；目前給定安裝步驟可接續，不必先重建架構。
3. **新機啟動與遷移缺口**：正式新庫不等於執行早期 schema 即可；需要完整 migration 依賴驗證、附件備份／還原與服務設定。Go 2 切換應獨立規劃演練、增量同步、回復及可用性，不能直接代替目前雲端。
4. **效能／維護成本**：`app.js` 是大型單檔，逐功能測試後拆分，不做一次性改框架。保留 scope load、分頁、快取、避免重複查詢與輪詢；改版需實測，不宣稱文件更新會讓系統變快。
5. **外部來源／舊站**：舊車務資料後續更新需差異核對；Google Drive 持續同步未完成；第三方航班／衛星犬／CDN 可失效，要保留 timeout／錯誤提示及來源時間。
6. **部署可觀測性與復原**：私人演練腳本及備份不在 clone 內；可將去識別化備份校驗／部署流程另整理成可維護工具，仍不能公開原始資料。前端、資料庫、函式與物件儲存需各自有版本及還原策略。
7. **原主目錄未追蹤檔案**：`desktop/dist/`、`desktop/package-lock.json`、`tmp/` 等待持有人分類；可能是必要產物或私人備份，不能擅自刪除或加入 Git。

建議接續順序：先完成新帳號 clone＋合成預覽＋關鍵測試 → 盤點服務權限與備份存取 → 以當前正式資料差異確認使用者下一個需求 → 小範圍增量修改與回歸 → 備份、部署、資料保留查核。不要先清資料或建立全新產品取代既有系統。

## 12. 安全移交給另一個 ChatGPT Business 帳號

1. 讓新帳號在已取得公司授權的電腦／工作區 clone 同一 repo，先讀本文件及 `AGENTS.md`，以 `git log -1` 確認包含交接文件提交。不同電腦路徑可不同，不能照抄原機絕對路徑。
2. 舊 Codex 對話、私人資料夾及 CLI 身分不會自動移交。新帳號不用舊對話即可從本文件和程式碼接續；需要具體歷史決策時再讀 `docs/` 最新發布紀錄。
3. GitHub 可 clone 不代表可 push。另授予適當的公司 GitHub repo 權限；正式管理需另邀請 Cloudflare 與 Supabase 權限，並以新帳號登入 CLI。不要共用舊帳號密碼／Token。
4. 原始碼與規範經 Git 移交；必要備份、附件及使用者檔案經公司核准的加密／受限管道獨立交付，先分類，不上傳公開 repo 或聊天。預覽可先用合成資料，不必為啟動就搬個資。
5. 接手先執行 `git status --short --branch`、`git worktree list`、`git fetch origin`、`git log -1`、`git rev-list --left-right --count HEAD...origin/main`。共享原機時保留既有 worktree 與未追蹤資料，不重設或清理。
6. 完成新環境驗證後，記錄服務授權持有人、備份位置與可還原證據，明確約定後續發布範圍；不直接在正式 UI 以實際司機／車輛測試會改狀態的流程。

### 新 Codex 起始指令範本

> 請先讀 PROJECT_HANDOVER.md、AGENTS.md 與最新 docs 發布紀錄，實際確認 Git／worktree／未提交及未推送差異。延續此 HEYCAR 系統，不重建，不覆蓋正式或私人資料。先用合成 fixture 跑本機預覽及相關測試，再依我的新需求增量修改。任何正式資料操作前先確認當下 schema、備份、差異、工作流與既有資料保護；不要使用文件中的歷史快照覆蓋正式環境。憑證由授權的外部設定提供，不寫入 Git 或聊天。

## 13. 相關現行發布文件

- `docs/production-release-20261117.md`：正式整合、舊資料接入與資料保護。
- `docs/mobile-workflows-release-20261118.md`：頭像、報班、限休、共用車檢查。
- `docs/admin-leave-and-inspection-batches-20261118.md`：最新管理日曆及檢查批次。
- `docs/driver-reporting.md`、`docs/vehicle-inspections-and-loans-20261117.md`：功能規格，須搭配後續發布修訂。
- `docs/local-update-and-production-rollback-20261113.md`：舊回退事件，只作事故背景，不再代表當前僅本機狀態。

本文件描述查核時點，不是未來永遠有效的版本清單；功能／部署／資料策略改動後應同步維護此文件與對應發布紀錄。

正式前端版本：e5692c17-df7d-427c-af30-7807f5d413ac；20261123-12 五項資產下載雜湊一致。data-api 已部署，R2 服務未變。

2026-11-24 正式發布：前端 86f9f6d2-f059-4a86-b24c-7e7b1f22b742、資產 20261124-4；六檔雜湊與測試來源一致。data-api 與增量 migration 已發布；R2 服務未變。正式唯讀驗證通過，臨時檢查 Session 已清除。

正式前端 a6a67e77-7ea3-4e5d-abfb-e198a3050922；資產 20261124-5，六檔正式下載雜湊與測試來源一致。純前端，未部署 data-api／R2 或更動資料庫。

### 司機手機介面、空間桌面與行駛狀態

- 車輛管理搜尋直改結果區，保留原輸入框及 IME。手機顯示緊湊車輛卡，編輯仍透過 workspace_record 讀完整欄位。手機主輸入欄維持 16px，保留瀏覽器自主縮放。
- 桌面擺設包含原有物件，按座位尺寸檢查邊界與重疊。以既有 owner、revision 傳回位置。盆栽及魚按台北日照護，跨兩個日期未照護時顯示枯萎或死亡，須重新種植或養魚。部署時須先套用 20261211070000 增量，保留原日期和擺設。
- 空間高速公路僅在可見時每五分鐘檢查，沿用衛星犬現有十分鐘快取。後端只回傳自有車隊且 GPS 未過期、速度達 5 km/h 的司機名，無座標或車牌。衛星犬地圖仍由原權限限制。手機空間隱藏停車模型及懸浮卡的車牌。

正式發布版本為 Cloudflare Worker 61e37240-a2dc-488f-9764-35bb3e84700e，前端資產版號 20261211-office-road1。資料庫增量經備份、交易回滾演練與既有座位／擺設比對；正式驗證通過共用桌面、座位所有者限制、衛星犬看板 API 與 13 個前端檔案。先前逾時的手機頂欄與保養異況測試於發布前重跑通過。

2026-12-11 空間高速公路改為辦公室後方的高架 3D 場景；手機停車牌保留小字並縮小車身牌面。衛星犬帳號的快照範圍才是看板來源，供應商未填自有車隊標記的車仍可通過有效定位及 5 km/h 門檻。一般員工讀取衛星犬須有 satelliteMonitor 權限。員工管理新增側欄與操作權限清單，司機班表沿用報班權限，最高管理員功能與退隊部門簽認維持原邊界。一次性調整已為 20 位啟用員工開放 38 個一般功能權限，保留原個人或部門權限來源；交易含原始設定備份及 audit。前端正式版本 cdf61cf3-3ed9-4e51-a5a7-c84b7b99e058 已核對 9 個檔案，正式以繼承部門的員工驗證衛星犬 40 台與 3 台有效行駛資料。

2026-12-11 前端版本 20261211-roadflat 已改用貼地道路、手機 9px 車牌與雙指平移／定點縮放，並過濾手勢結束時的誤觸。行駛動畫更新上限約每秒 5 次，使用者切到不顯示道路的視角或背景分頁會暫停道路查詢。正式 Worker f50a22e8-8e77-4ccc-bc0d-88e9b584f4f7 已逐一核對七個資產。Edge 模擬雙指捏合和平移，Edge／WebKit 測試停車場、9px 車牌及借還車。

2026-12-12 上線大園休息室及華信／大園停車區。3D 房間依大園玻璃門面與室內描述自繪，兩張椅子屬場景設施；既有 24 席共用座位資料仍由原 API 管理。停車查詢由 office_moving_vehicles 一併回傳，綁定衛星犬權限，僅查已登錄車牌的必要欄位並隨衛星快取共用。華信以門牌 35 公尺、大園以街景對面的停車區 25 公尺，需 15 分鐘內定位且時速至多 2 km/h；非公務車前端只標司機名，公務車沿用既有借用判斷。手機駕駛編輯保留原欄位、七個文件入口及底部兩個操作。正式版本 3fb3b3c0-084c-4c60-b995-f83703f6ae9f 已核對八個資產及正式定位 API。

2026-12-12 空間停車更新（前端版本 20261212-dayuan3，Worker 3b52d652-a309-4a24-964f-12b58570c5d1）。華信和大園改用 500 公尺半徑，修正衛星犬的數字 0 時速辨識。停車判定維持時速 0–2 km/h。超過 15 分鐘、72 小時內的最後定位標記為「定位待更新」，且不能覆蓋公務車的借出狀態。正式核對時華信有 2 台公務車及 1 台車隊車，大園有 3 台車隊車，均為待更新。大園在全景中位於府中右側，依平面草圖配置 A、B 座位、C 櫃檯、D 長桌、四組 E 餐桌、F 中島與 G 廚房。

2026-12-12 空間配置更新（20261212-dayuan4，Worker e3bc2146-56c9-4e3d-8893-bba87729dac5）。府中在 3D 場景的長寬放大 32%，座位儲存座標保留。大園取消獨立道路，主高速公路延伸至大園停車場外緣。大園下方四張餐桌垂直玻璃，每桌三椅。定位待更新改為具可及名稱的小沙漏。大園固定四個車格，超過四台以頁碼切換，沿用衛星犬既有回應，無額外查詢，公務車排序優先。

2026-12-12 大園餐桌貼齊玻璃且每桌三椅分列兩側，廚房側開放。停車模型使用 office-vehicle-models.mjs，由既有品牌／車款欄位選擇車身、燈組與比例，未知車款使用通用模型。模型為本機幾何，沿用定位、租借及翻頁資料與原快取。正式前端 20261212-dayuan5，Worker 41b83bf5-a587-4145-a4b7-ac10b25b1fdb。

2026-12-12 大園櫃台增加 G01、G02，座位表 v6 共 26 席。舊配置讀入時追加兩個空位，既有指派、座標、revision 與稽核皆經正式唯讀核對。共用儲存沿用員工管理權限與原本並行更新保護，儲存 v6 後拒絕舊版覆蓋。大園座位加入員工頭像、我的座位及有指派才顯示的筆電。正式資料庫 migration 20261212010000，前端 20261212-dayuan6（Worker 6b3da069-f66c-4602-8e48-a07c3572fb66）。

2026-12-12 空間效能更新（20261212-spaceperf1，Worker ac5a5b67-d8a2-4eea-8b9a-79ca5fd6abd4）。進入空間後併行載入共用座位資料、首頁共用資料及渲染模組。全景起始直接定位，合併重複的固定桌椅並共用幾何，拖曳時降低渲染解析度與暫隱座位標籤，停手時恢復完整畫質和遮擋計算。滑鼠左鍵旋轉、右鍵或中鍵平移、滾輪對游標縮放；保留雙指手勢與點擊互動。本機 Edge 軟體渲染視角量測單幀繪製呼叫由 2153 降至 1305，第一幀約 1.25 秒降至 1.10 秒。正式 GPS 及資料庫查詢頻率沿用原設定。

2026-12-12 大園五張餐桌椅統一為同方向，一側兩張、另一側一張。保留貼玻璃的餐桌與原有櫃台座位。正式 20261212-spaceperf2，Worker 44c064b3-2291-4468-a01f-fe310e29b7a0。

2026-12-12 大園櫃台後方新增居中掛牌，使用系統既有的 HEYCAR 亞菲得字標；五張餐桌改為每桌四椅、兩側各二。正式前端 20261212-dayuan7，Worker 18723bba-53f4-4d36-a733-c4ce72d27226。

2026-12-12 手機司機搜尋修正（20261212-picker1，Worker 6741435d-70fd-4d0e-942b-8fbc60e14664）。新增退隊以表單內的可點選清單取代 datalist，使用現有司機目錄搜尋姓名／車商，確認選取才送司機 ID。事故／費用搜尋在窄螢幕不使用浮動結果，觸控不因滑鼠離開或停頓自動收起；交付／返還收合非目前的候選列表，換車及共用駕駛選單實際更新原生選項。保留權限、離職篩選及原資料格式。Edge／WebKit 的退隊、費用、事故、交付、換車、車輛／駕駛篩選、安椅選人操作已核對。另在修改前版本重現兩個完整套件的非本次目標斷言，768px 報班審核欄及未提供工單時照片格的隱藏。

2026-12-13 司機「我的車輛」新增按需定位（20261213-drivergps1，Worker a8e65acc-913f-430f-b00a-460e1bbe08b1）。點擊才查詢，後端驗證啟用司機、當日配車及實際歸還時間。只回傳單車的定位、回報時間及 15 分鐘標記。單車短暫共用快取避免連點，地圖連結由司機決定開啟。正式驗證本人配車可查，訪客、後台帳號及他車拒絕。

2026-12-13 華信、大園停車場 A 款機械車架（20261213-stacker1，Worker 605ed3d2-12b2-445e-985d-6b184e6ff6cb）。各自超過 4 輛停放車輛時改成上下各四格，空格保留平台與格號，超過 8 筆可翻頁。公務車沿用車牌及借還，其他車輛顯示司機姓名。模型以正式車款欄位在本機挑選尺寸、輪廓、燈具與裝飾，保留未知車款的通用模型，不增加外部圖片請求或衛星犬查詢。Edge、WebKit 已測兩側滿位、空格、10 車翻頁及借還互動。

2026-12-13 大園櫃台及 G01/G02 的模型用共同位移前移，保留 v6 座位表資料與座標。後方新增 A 長桌會議室六席與 B 寢室三組上下舖，上側兩組、下側靠左一組，現有餐桌及廚房維持原位。停車標籤不再顯示樓層格號，空平台保留。車模改為曲面輪拱、分片玻璃和共用程序反射貼圖。高速公路標線和路面以高度、深度偏移分離，非座位視角提高近裁切平面以改善遠景。正式 20261213-dayuan9，Worker 1ddf00f1-6417-434c-973a-2af2aa0e146b。

## 2026-12-13 近景擬真車模與半小時預約

華信及大園停車區的 STARIA、Corolla Cross、VITO、Granvia 使用分級車模。遠景與拖曳期間沿用原車模，鏡頭靜止且靠近車輛才按需載入本地車模模組，逐台建立近景並共用車款設定。空間工具列的「擬真車模」可比較兩種呈現。GPS 快取和資料查詢流程維持原設計。

保養、維修、調胎共用排程編輯器改為 48 個半小時選項，時段結束時間只用來顯示，送出以 event_time 儲存起始時間。既有非整點、半點紀錄仍能保留原值。其他行事曆類型使用原時間欄。發布僅更新 Cloudflare 前端 20261213-cartrial1，Worker 080fb749-caaf-4265-896a-5390cdfe0dfe。
