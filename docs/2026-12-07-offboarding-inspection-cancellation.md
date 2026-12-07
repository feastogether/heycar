# 2026-12-07 下線返還車檢取消與移除修復

正式查核 RFS-3227 有兩筆下線返還車檢：20261126-001 所屬下線案件已取消，批次有 cancelled_at，但任務仍為 pending；20261204-001 的案件仍 approved。使用者明確指定只移除前者。舊問題是 offboarding_write(cancel) 只更新批次 cancelled_at，inspection_load 仍以任務狀態顯示待回報；明細再次取消則被 inspection_assert_batch_open 擋下。不是外鍵造成硬刪除失敗。

新增增量 `20261207010000_cancelled_offboarding_inspections.sql`：批次取消後的 trigger 在同一交易同步尚未完成的任務，revision+1、保留前後 audit；已通過結果不改。歷史修復只限定批次和下線案件都已取消且任務未同步的資料，當次正式僅一筆。任務、照片、駕駛、配車、工單及原下線案件不刪除。trigger 不開放直接呼叫。

已取消批次明細不再出現無效的任務取消／審核操作；新增「移除此批檢查」，走既有 inspection_batch_action(delete) 的後台權限、confirmed、batch revision CAS 與稽核。確認文字明示整批移除及保留原檔，可在批次管理「已刪除」復原。移除成功清除 taskId／當前 batchId，回到清單，避免仍載入被隱藏的明細；復原不重啟已取消任務。司機編輯判斷也排除已取消／已刪除批次。

使用者指定的 20261126-001 已以既有可復原方式隱藏並記錄原因，20261204-001 的任務、批次及下線案件未變；不取消正在進行的下線程序、不解除配車、不停用司機。API 與 R2 服務未變，未重新部署。前端 app／vehicle-inspections JS 版本 20261207-1，Cloudflare Worker `6221b587-3b23-44ec-9983-19c15ba99216`。

驗證：

- `test-cancelled-offboarding-inspections.cjs` 重現舊取消→再次取消失敗，歷史修復、移除／重試／復原、司機拒絕、新取消同步、已通過及配車資料保留。
- `test-cancelled-offboarding-inspections-ui.cjs` Edge／WebKit，320／390／768／1440，已取消明細無失效按鈕、移除確認及返回清單、原案件保留。
- 原 test-driver-offboarding、test-offboarding-departments、test-vehicle-inspections 通過。
- 正式當下 96 張 public 表私人快照，副本還原實際 functions／constraints／triggers／defaults／identity，完整交易演練與原欄位雜湊守衛；只容許指定 task 的狀態／審核資訊／revision、指定 batch 隱藏欄位／revision 及兩筆新增車檢 audit，其餘資料完全一致。正式套用相同守衛，失敗即回滾。
- 正式 API 查核舊批次不再列出、可復原、進行中的任務 revision／狀態未變；Edge／WebKit 已刪除清單及四尺寸、三資產雜湊驗證。只讀檢查，沒有觸發領取車檢、LINE、實際照片或返還結案；短效驗證 session 清除。

私人備份、目標 ID、修復 SQL 與驗證檔在忽略目錄 `.fleet-preview/offboarding-inspection-20261207/`，不得提交或重播。未追蹤 output 與另一工作目錄的桌面產物保持原狀。
