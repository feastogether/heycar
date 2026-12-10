# 2026-12-10 3D辦公室設計預覽（僅本機、未發布）

本機開發版本，正式網站仍為dec8fcb。此變更未部署、未寫正式資料庫，也未新增可供正式使用的權限或資料表。

## 已完成

- 真正Three.js/WebGL2立體幾何，可旋轉、縮放、平面與個人座位視角，按需渲染，不持續空轉。
- 按使用者手繪圖安排A6／B4／C6／D2，共18席；A05為使用者標記的Andy位置。初始是位置參考、不猜正式員工ID；必須明確選人後才當作本人座位。
- 使用者補充每席要較大，已放大桌面與間距；藍灰與米灰交錯方塊地毯、灰色鋁屏風／穿孔下板／條紋玻璃、桌面電腦、椅子、收納櫃、植栽與天花燈板。
- 右側已確認兩間獨立辦公室，玻璃霧面橫帶、各自門框及中間實牆，室內未猜用途或配人。Andy補拍視角作為左側月曆／門／櫃與前方桌區的比例參考，仍非測量校準模型。
- 參考使用者指定[立體空間影片](https://www.youtube.com/shorts/GYO3TfsUZ00)的微縮房間、旋轉／點選和家具層次。已透過瀏覽器實際觀看；不是以影片取代真實辦公室配置。
- 點座位可安排員工、編輯x／z與朝向；同一員工不可兩席、位置範圍及匯入檔驗證。儲存後重開以本人座位向前，未配座位預設全景；可回我的座位。
- 配置僅localStorage，內部帳號分開；匯入／匯出JSON。這不是多員工共用的正式資料庫配置，不能宣稱跨裝置同步。
- 本機後台首頁「我們的夥伴」新增3D辦公室入口，沿用首頁最小員工id／姓名，不取得登入碼／權限附件，不另查全員工。編輯限本機root或adminUsers；點同事接原聊天。全新renderer只有開啟時才下載，關閉時釋放控制器、GPU資源與觀察器。
- 手機座位側欄可收合；WebGL失敗仍能從清單編輯，不以靜態圖片冒充可操作3D。

## 開啟及驗證

在repo執行：

    node scripts/preview-office-design.cjs

然後開啟 http://127.0.0.1:4250/office-3d.html ，或 http://127.0.0.1:4250/?review=admin 的首頁入口。只綁127.0.0.1，使用test-local-fixture合成資料；記憶體報班及車檢，正式config不使用。不要以普通靜態伺服器直接開正式config。

    node scripts/test-office-3d.cjs
    node scripts/test-office-3d-ui.cjs

UI測試需Playwright＋Edge/WebKit；合成獨立埠4251。已驗證兩引擎實際WebGL、18席、安排／儲存／重開個人視角、重複指派拒絕、壞JSON拒絕、320／390／768／1440無整頁橫溢、本機首頁延載及關閉清理；獨立設計頁只GET本站資產，不呼叫API或外部CDN。最後材質與隔間調整另以實際渲染截圖檢查。

## 檔案與依賴

- office-3d.html：獨立合成設計預覽，只含Andy示範人員，不含真正員工資料。
- assets/office-3d.mjs：DOM介面、座位配置驗證／匯出入、本機儲存、視角與清理。
- assets/office-3d-scene.mjs：立體幾何／材質／光影、點選與投影、動畫與資源釋放。
- assets/office-3d.css：限定元件範圍的樣式及手機布局。
- assets/vendor/office-three.mjs：three@0.181.2及OrbitControls的ESM精簡bundle，約529KB未壓縮，MIT授權另檔。
- scripts/build-office-three.cjs：可重建vendor；先在.fleet-preview/office-build安裝three@0.181.2和esbuild，或以OFFICE_THREE_SOURCE／ESBUILD_MODULE指定本機來源。不用遠端渲染／貼圖服務，不上傳辦公室照片。
- app.js：僅localhost／127.0.0.1／[::1]的後台入口；正式hostname不顯示。index app版本20261210-design1，未部署。

## 下一階段

使用者確認比例、實際尺寸、入口與兩間辦公室配置後，才進一步校準和精修模型。現階段是依照片手工建立的互動比例模型，非攝影測量或照片級還原。

正式共享版本需新增獨立空間配置／座位表、員工唯讀與專屬編輯權限、revision CAS、request防重及audit，專用API，不可直接信任此本機JSON作權威，也不能把座位寫回司機班表、車輛或員工權限。確認機密空間資訊的可見範圍後再開正式入口。員工停用仍保留歷史座位且提示待重新安排，不默默清掉其他配置。
