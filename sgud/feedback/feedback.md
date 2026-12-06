# 回饋

本檔為任務中發現之自有套件、全域技能、全域設定之調整與抽提提案,只增不改(處置結果另記一列,寫明承接哪一列).

| 日期 | 類別 | 對象 | 內容 | 依據 |
|---|---|---|---|---|
| 2026-12-06 | 自有套件 | wsemi | 提供串流之原子寫入(如 `fsBuildWriteStreamTextAtomic`:寫入暫存檔,close 後 rename 取代目標,失敗刪暫存檔),使大檔(數十至數百 MB,不宜組成完整字串)之寫出者不必各自重做「暫存檔 + rename + 清理」;目前只有 `fsWriteTextAtomic`/`fsWriteBufferAtomic`(須整份內容在記憶體)與非原子之 `fsBuildWriteStreamText` | `src/WMeshVtk.mjs` 之 `writeVtkCore`(暫存檔 + `fsRenameFileSafe` + `fsDeleteFileSafe`) |
| 2026-12-06 | 自有套件 | wsemi | 提供公開之檔案路徑檢測(如 `chkPath` 增 `file: true` 選項,拒收根、UNC 分享根、裝置路徑、尾分隔字元、`.`/`..` 結尾),使要「先於任何寫入」拒收受保護路徑者不必自寫不完整之子集;目前此判定在內部檔 `_fsLink.mjs`(`isProtectedFilePath`),`fsBuildWriteStreamText`、`fsRenameFileSafe`、`fsDeleteFile` 皆內用 | `src/WMeshVtk.mjs` 之 `writeVtk`(自寫 `/[\\/]$/` 與 `fsIsFolder` 之子集) |
| 2026-12-06 | 全域技能 | dispatch-opencode(派工後之監看) | 外審以 `dispatchAiFallback` 派工時,函數於結束前無任何輸出(事件只有 `try`,結束才有 `ok`),任務書之「10 分鐘無輸出即終止」無法照字面套用(本輪 Go 方案 16 分鐘完成,期間事件日誌只有 `try`);建議技能補一則判斷「進行中或卡住」之作法:取樣 opencode 子行程之 CPU 時間是否增加、opencode 資料目錄下 snapshot 與資料庫檔之更新時間(本輪逾 10 分鐘時 CPU 8 秒內 +0.2 秒、snapshot 2 分鐘內仍更新,判為進行中而未終止) | 本輪外審派工腳本之事件日誌;以 Get-Process 與 Get-CimInstance 取樣行程 |
