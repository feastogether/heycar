# 2026-12-03 LINE 通知補漏與品牌分享預覽

已發布原正式站：前端 Worker `738df932-2475-4a4a-b23c-859e86e975c8`、data-api、唯一新增增量 `20261203020000_line_delivery_tracking.sql`。R2 Worker、登入設計與正式原有業務資料未改。

## 確認與修正

舊 generic 新增公告／私人訊息／保養通知／費用通知已有 LINE 推播，但專用保養排程／群發／車檢流程繞過 generic insert，先前沒有發 LINE。現在由 `line-notifications.mjs` 統一通知，補上安排／同步保養、保養群發、一般／抽檢／交付／返還車檢、批次新增車輛、退回補拍及下線核准建立返還檢查。補拍優先首次領取的司機；一般同車多人向 eligible_driver_ids 各自通知，同一筆任務仍只需一人執行。批次編輯只通知新加入車輛，取消／刪除／完成不當成新檢查群發。不重播歷史資料。

原公告、私人訊息、保養及費用沿用來源與收件人規則，保留原取消勾選推播選項；薪資仍只發登入提醒，絕不把薪資內容送 LINE。手動依紀錄推播另檢查該表原功能權限。

新增私人 `line_notification_deliveries` 紀錄表，事件＋司機唯一、claim lease、結果狀態與錯誤碼、LINE request id。函式僅 service_role，表不開放直接 CRUD，generic 路由拒絕。已受理事件不重送；失敗／逾時再試沿用同一 LINE retry key，並行 claim 不重複。沒有背景重發或新增輪詢；LINE 失敗不回滾已儲存的案件。未綁定略過、失敗、已受理、先前已受理、處理中分別回報；修正原本部分失敗仍顯示推播完成的問題。記錄不存 LINE token、LINE user id 或訊息原文。

最高管理員專用 `line_health`：以正式後端 token 檢查 bot info、訊息格式驗證與額度／使用量，健康檢查不發訊息，不回 token。LINE 的 200 表示 API 受理，封鎖／未加好友等仍可能收不到，不能冒充已送達或已讀。正式檢查通道／格式／額度正常；當次只對使用者明確指定且確認身分的一位綁定帳號送一則測試，使用者已在對話確認收到。未對其他人試發或群發。綁定數量與實際收件人資料只留私人檢查檔。

司機先加官方帳號好友，再在 LINE 內透過原 LIFF 入口開啟系統，以自己的司機代碼登入一次完成綁定。沿用後端 id_token 驗證，不接受前端自行指定 LINE user id；不改舊綁定或猜姓名配對。

## 連結預覽與圖示

`index.html` 在原始 HTML 提供 Open Graph／Twitter title、description、1200×630 PNG 與絕對網址。圖片和 32px／180px／SVG 圖示直接由現有 `heycar-wordmark.svg` 的原品牌圖片製作，不使用其他舊 LOGO、不改登入圖。新增來源：`assets/heycar-share-20261203.png` 與 `assets/heycar-icon*`。未放登入身分、案件或司機資料。

新 LINE 訊息網址加入固定公開版本 `?v=20261203-line`，舊聊天卡片可能仍有 LINE 快取；不能宣稱可強制更新已送出的預覽。瀏覽器 favicon／Apple icon 使用新版網址。

## 驗證與保留

- PGlite 實際 claim／finish RPC：未綁定、部分失敗、重試 key、已受理防重、共享車檢司機與保養補漏、健康檢查不發訊息、匿名與直接表權限封鎖。
- Deno 入口路由、登入審計、BOM／保養完成與原資料保護回歸通過。
- 正式當日 92 張 public 表私人備份、完整隔離演練；新增 migration 交易核對全部原 public 表內容雜湊不變。沒有回灌／清空業務表或改綁定。
- 正式健康檢查與指定單人實際收訊、短效 session 清除；六個部署資產雜湊、原始 HTML 爬蟲預覽與 Edge／WebKit 手機登入檢查。

私人備份／受理回應在忽略目錄 `.fleet-preview/line-notifications-20261203/`，不可提交／公開或重跑實際發送測試。只在使用者再次指定時才可發新測試。

LINE 官方限制：[Push message API](https://developers.line.biz/en/reference/messaging-api/#send-push-message)、[Retry API requests](https://developers.line.biz/en/docs/messaging-api/retrying-api-request/)。
