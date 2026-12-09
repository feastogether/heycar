# 2026-12-09 安椅管理更正目前借用人

安椅後台的借用中安全座椅／增高墊卡新增「編輯借用人」。按需開啟獨立視窗，顯示目前借用人、原借出時間，搜尋選擇新司機、必填更正原因、確認原姓名與新姓名後儲存；歷次更正顯示原／新姓名、正式員工姓名、伺服器時間及原因。搜尋只顯示前20個符合姓名，可繼續輸入找人，不能手填不存在的司機或選離職者。手機／桌面沿用現有 Modal、集中操作、可捲動內容。

這是更正仍在借用中的同一筆紀錄，不是替司機拍照借用、直接歸還或新增另一筆借用。只更新 equipment_loans.driver_id 與 revision，原 item_id、borrowed_at、狀態、照片與實體檔不改；已歸還的歷史不開放編輯。新借用人在司機端取得該筆歸還操作，原借用人不能再歸還；仍必須上傳本人歸還照片，不放寬原拍照流程。舊借用照片維持原拍攝者與私人路徑，後台仍可讀取，不能為更正借用人重寫照片 owner。

增量 `20261209010000_equipment_borrower_edit.sql` 加入 equipment_loans.revision（舊列預設1）、每次更新遞增trigger、私人 equipment_borrower_changes 及專用 equipment_borrower_info／equipment_borrower_change RPC。新表RLS及所有直接CRUD封鎖，RPC僅service_role；API兩個action只准有equipmentManagement的後台。更正RPC以p_staff讀正式啟用員工，或API驗證後的super-admin；不信任瀏覽器actor。本人司機、其他功能權限都不能使用這兩個action。

更正使用穩定request_id、request actor／payload比對、用品與借用鎖、loan revision CAS；已歸還／更正衝突須重新整理，不可靜默覆蓋。hey_operation_audit記錄before／after與原新姓名；即使再次更正，歷史不消失。這次不改現有hey_operations函式或借還／點數流程，不更改既有員工權限，不發LINE。

正式發布：僅新增增量、更新data-api及前端Worker `ea439f6f-f3f6-4f9c-ba86-780148f3cd92`；app、driver-benefits JS／CSS版本20261209-1，R2未變。沒有替正式用品更換任何借用人。

驗證：

- `test-equipment-borrower-edit.cjs`：後台權限、司機拒絕、確認、離職選人阻擋、正式員工姓名、CAS與精確重試／payload衝突、時間與照片不變、司機端歸屬／拍照歸還規則、已歸還不可改、私人RPC與直接CRUD封鎖。
- `test-equipment-borrower-edit-ui.cjs`：Edge／WebKit，姓名搜尋、選人、原因／確認／儲存、更正紀錄，320／390／768／1440不溢出。
- 原driver-benefits、auth-audit、operation-action-routing、media-store回歸通過。
- 正式當下96張public表私人備份；副本還原實際functions／constraints／triggers／defaults／identity，演練增量、原欄位雜湊校驗、合成借用更正與稽核後回滾。正式套用同樣交易及雜湊守衛，原資料所有欄位保留，只新增revision預設。
- 正式目前沒有借用中的用品，因此只核對列表、角色拒絕、無借用人RPC回應及四資產雜湊，未以正式資料開更正視窗；完整選人／四尺寸視窗已由合成資料驗證，沒有送出實際更正、拍照、借還或通知；短效驗證session清除。

忽略目錄 `.fleet-preview/equipment-borrower-20261209/` 的備份與驗證檔不可提交、公開或重播。既有未追蹤output及桌面產物保留。
