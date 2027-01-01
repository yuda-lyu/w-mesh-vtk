# 回饋

本檔為任務中發現之自有套件、全域技能、全域設定之調整與抽提提案,只增不改(處置結果另記一列,寫明承接哪一列).

| 日期 | 類別 | 對象 | 內容 | 依據 |
|---|---|---|---|---|
| 2026-12-06 | 自有套件 | wsemi | 提供串流之原子寫入(如 `fsBuildWriteStreamTextAtomic`:寫入暫存檔,close 後 rename 取代目標,失敗刪暫存檔),使大檔(數十至數百 MB,不宜組成完整字串)之寫出者不必各自重做「暫存檔 + rename + 清理」;目前只有 `fsWriteTextAtomic`/`fsWriteBufferAtomic`(須整份內容在記憶體)與非原子之 `fsBuildWriteStreamText` | `src/WMeshVtk.mjs` 之 `writeVtkCore`(暫存檔 + `fsRenameFileSafe` + `fsDeleteFileSafe`) |
| 2026-12-06 | 自有套件 | wsemi | 提供公開之檔案路徑檢測(如 `chkPath` 增 `file: true` 選項,拒收根、UNC 分享根、裝置路徑、尾分隔字元、`.`/`..` 結尾),使要「先於任何寫入」拒收受保護路徑者不必自寫不完整之子集;目前此判定在內部檔 `_fsLink.mjs`(`isProtectedFilePath`),`fsBuildWriteStreamText`、`fsRenameFileSafe`、`fsDeleteFile` 皆內用 | `src/WMeshVtk.mjs` 之 `writeVtk`(自寫 `/[\\/]$/` 與 `fsIsFolder` 之子集) |
| 2026-12-06 | 全域技能 | dispatch-opencode(派工後之監看) | 外審以 `dispatchAiFallback` 派工時,函數於結束前無任何輸出(事件只有 `try`,結束才有 `ok`),任務書之「10 分鐘無輸出即終止」無法照字面套用(本輪 Go 方案 16 分鐘完成,期間事件日誌只有 `try`);建議技能補一則判斷「進行中或卡住」之作法:取樣 opencode 子行程之 CPU 時間是否增加、opencode 資料目錄下 snapshot 與資料庫檔之更新時間(本輪逾 10 分鐘時 CPU 8 秒內 +0.2 秒、snapshot 2 分鐘內仍更新,判為進行中而未終止) | 本輪外審派工腳本之事件日誌;以 Get-Process 與 Get-CimInstance 取樣行程 |
| 2026-12-30 | 自有套件 | wsemi | #4 `fsBuildWriteStreamText`(與同類之 Binary)提供等候寫出之介面:`write` 於待寫量達上限時回傳 Promise(待寫內容寫出後 resolve,串流失敗亦落定),或另給 `drain()`;現行 `write` 不回傳串流 `write()` 之結果,呼叫端無從得知須等候,寫大檔時待寫內容可累積至整份輸出.無效或已失敗時須立即落定,不得懸置 | 本套件 `writeVtkCore` 逐行寫入時,20 萬節點(輸出 18.7 MB)之待寫量最高 18.72 MB(即整份輸出)、978,390 次 `write`、記憶體增加 294 MB;改為約 1 MB 寫一次並讓出事件圈後,待寫量最高 3 MB、19 次、增加 87 MB,但仍無上限(磁碟慢於組成文字時照樣累積) |
| 2026-12-30 | 自有套件 | wsemi | #5 `chkPath` 給 `segment` 時拒收含孤立代理碼元之名稱,未給時(整條路徑)與 fs 系函數則不拒收:作業系統把該字元改寫為 U+FFFD,寫出之檔名與給定者不同而不報錯(兩個不同之路徑可落在同一檔);建議整條路徑亦以同一判準拒收,或另給選項 | wsemi 1.9.130 實測:`fpOut` 之檔名含單一高位代理碼元時 resolve,資料夾內之檔名為 U+FFFD |
| 2026-12-30 | 自有套件 | wsemi | #6 `fsBuildWriteStreamText` 之 `create` 失敗時,reject 值之型別不一:開檔、寫入失敗為帶 `code` 之 `Error`,路徑無效或受保護者為字串;`fsRenameFileSafe` 之同類情形為帶 `code: 'EINVAL'` 之 `Error`.建議統一為 `Error`,呼叫端才能一律以 `err.code`、`err.message` 處理 | wsemi 1.9.130 實測:裝置路徑得字串 `invalid fp: must be a file path`;目標為連結時 `fsRenameFileSafe` 得 `Error`(code `EINVAL`) |
| 2026-12-31 | 自有套件 | wsemi | 承接 #4:已修.wsemi 1.9.132 之 `fsBuildWriteStreamText` 提供 `drain()`,`write` 回傳串流是否仍可寫入;本套件已改用(R-VTK-07) | `src/WMeshVtk.mjs` 之 `put`;`test/unit-write-stream.test.mjs` |
| 2026-12-31 | 自有套件 | wsemi | 承接 #5:已修.wsemi 1.9.132 之 fs 系函數拒收含孤立代理碼元之路徑,`chkPath` 另有 `wellFormed` 選項;本套件於入口先拒(R-VTK-06) | `src/_fileOut.mjs` 之 `chkFpWrite` |
| 2026-12-31 | 自有套件 | wsemi | 承接 #6:部分已修.`create` 之 reject 值已一律為 `Error`(路徑無效者帶 `code: 'EINVAL'`);`fsRenameFileSafe` 於引數無效時之 `error` 仍為字串,見 #8 | wsemi 1.9.132 實測 |
| 2026-12-31 | 自有套件 | wsemi | 承接 2026-12-06 之檔案路徑檢測:已提供 `chkPath` 之 `file` 選項;惟其判定比寫檔函數嚴,見 #7 | wsemi 1.9.132 之 `src/chkPath.mjs` |
| 2026-12-31 | 自有套件 | wsemi | #7 `chkPath` 提供與寫檔函數同一判定之選項(只拒寫檔函數看路徑文字即拒收者):現行 `file: true` 連 `nul.txt`、`con.dat` 等寫得出之名稱亦拒收,且不分平台皆套用 Windows 之檔名規則,於 POSIX 會拒收含冒號等合法之名稱.要於寫檔前先拒者只能自行繞過(本套件於檔名前加 `_` 再判,非 Windows 只給 `wellFormed`),上游判定改變時會再次不一致 | `src/_fileOut.mjs` 之 `chkFpWrite`;`test/unit-fileOut.test.mjs` 與改名函數逐一核對之案 |
| 2026-12-31 | 自有套件 | wsemi | #8 `fsRenameFileSafe` 等 fs 系函數之 `error`,引數無效時為字串、作業系統失敗時為 `Error`.建議比照 `fsBuildWriteStreamText` 之 `create` 統一為 `Error`(帶 `code: 'EINVAL'`),或於文件載明[重拋前須轉換];否則呼叫端 `throw r.error` 會拋出字串 | wsemi 1.9.132 實測:目標檔名含 `?` 時 `error` 為字串 `invalid fpNew: must be a file path` |
| 2026-12-31 | 自有套件 | wsemi | #9 `fsBuildWriteStreamText`(與 Binary)之 `drain()` 說明宜補兩點:①範例[寫入後回 `false` 即等候]於寫入段落大、磁碟較慢時,使組成內容與寫出不能重疊,耗時為兩者相加;[寫入前先等前一段]同樣有上限而較快;②`drain()` 於串流失敗時亦立即落定,且早於 `create` 之 Promise 拒絕一個微任務,迴圈要提早離開者須於其後讓出事件圈再看是否失敗.或令 `drain()` 之落定值能表示串流是否仍可寫入 | 10 萬節點、每 1 MB 延後 10、60 毫秒之替身:寫入後等候為改前之 1.25、1.15 倍,寫入前等候為 0.97、0.98 倍 |
| 2026-12-31 | 自有套件 | w-mesh-tecplot | #10 其寫入迴圈為寫入後才等候 `drain()`,且串流失敗後不提早離開,會組成其餘全部內容;可比照本套件 R-VTK-07〈背壓〉改寫 | 讀碼所見(未實測) |
| 2026-12-31 | 自有套件(處置) | wsemi、w-mesh-tecplot | 主控裁定(承接 #7～#10):#7 改以 `winName` 處理——其說明為與寫檔函數之名稱拒收相同,而最末段之特殊字元未跟上,已列入 wsemi 下一輪;完成後本套件可去掉檔名前加 `_` 之寫法.`file` 為刻意較嚴,維持.#8 不改:fs 系函數之 `error` 於引數無效時為說明字串,屬既定並載於說明之契約,重拋前由使用端轉為 `Error`.#9 已列入 wsemi 下一輪之文件.#10 已列入 w-mesh-tecplot 之待辦 | 主控於 Windows 與 Linux 以同一批檔名實測 |
| 2027-01-01 | 處置 | 承接 #7 | 已去掉檔名前加 `_` 之寫法.惟不能只用 `winName`:它判各段之名稱,裝置路徑、具名管道與分享根皆會放行;改取 `fsChkFileTargetCore`(`atomic: true`、`returnDetail: true`)結果中 `code` 為 `null` 之部分,以 1,040 格(Windows)比對與原結果全同 | `src/_fileOut.mjs` 之 `chkTar`、`chkFpWrite`;R-VTK-06 |
