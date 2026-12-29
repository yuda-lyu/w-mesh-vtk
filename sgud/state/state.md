# 套件現況(state)

本檔只記現況(各功能做到哪裡、對應之規則帳本條目與測試檔、已知缺口與待辦、最近一次驗證或發布之版本),不寫過程(過程見 `sgud/exp/experience.md`);藍圖見 `sgud/rule/rulebook.md`.

最近發布版本:1.0.94.本檔所述含晚於 1.0.94 之改動.

## 功能

| 功能 | 狀態 | 規則 | 測試 |
|---|---|---|---|
| `writeVtk(mnes, fpOut)` 寫出 VTK legacy ASCII(UNSTRUCTURED_GRID,元素型態 12 六面體;POINT_DATA 之 mat、type) | 完成;全樣本(630972 node、516319 ele)寫出位元組與 `_mesh/mesh.vtk` 逐位相同 | R-VTK-10 | `test/write.test.mjs`(characterization、real sample) |
| 輸入全檢先於開檔(座標與其範圍、mat/type 與其範圍、ele.nodes、name、fpOut、檔名長度、同名,整批) | 完成 | R-VTK-01 ~ 06、08 | `test/write.test.mjs`、`test/unit-write-input.test.mjs`、`test/unit-fileOut.test.mjs` |
| 呼叫當下完成檢測與複製,其後呼叫端之改動不影響寫出 | 完成 | R-VTK-11 | `test/unit-write-input.test.mjs` |
| 整檔取代,不留半檔與暫存檔;約 1 MB 寫一次 | 完成 | R-VTK-07 | `test/write.test.mjs`(all-or-nothing) |
| `readVtk(fpDat, name, fpOut)` | **尚待開發**:一律 reject `readVtk is not implemented` | R-VTK-09 | `test/read.test.mjs` |

## 測試

`npm test`:201 passing、1 pending(Windows 下略過「大小寫相異之檔名互異」案;macOS 同略過該案而執行「相撞」案;非 Windows 則略過獨占鎖案與 junction 案之平台相依部分,以實跑環境為準).無 e2e、無對外連線.

## 已知缺口與待辦

- `readVtk` 未實作(實作時須先釘住 writeVtk 輸出可被讀回,並改 R-VTK-09)。
- 寫出時之待寫量無上限(R-VTK-07):`fsBuildWriteStreamText` 不提供等候寫出;待 wsemi 提供後改為等候(回饋 #4)。
- macOS、Linux 未於實機驗證:檔名推導、長度與同名判定以 `path.posix` 與平台參數之替身驗證;macOS 上 `σ` 與 `ς` 等是否同名未實測(R-VTK-05)。
- fpOut 之受保護路徑(根、UNC 分享根、裝置路徑等)之完整判定為 wsemi 內部檔,本套件只拒收純空白、尾分隔字元、既存資料夾、過長與 Windows 不接受之名稱,其餘由 wsemi 之寫檔函數拒收;裝置路徑之 reject 值為字串而非 Error(R-VTK-06;回饋 2026-12-06 之 wsemi 檔案路徑檢測、#6)。
- fpOut 含孤立代理碼元時,檔名被作業系統改寫為 U+FFFD(R-VTK-06;回饋 #5)。
- 指向檔案之符號連結作為 fpOut 之拒收未實測(本機無建立權限),僅 junction(資料夾型、懸空型)已實測。
- 暫存檔刪除失敗(占用)時殘留不另報(`fsDeleteFileSafe` 結果未檢查)。

## 最近一輪(vt1815,2026-12-30)

外審四份之發現逐條查證後修正:呼叫當下完成檢測與複製、約 1 MB 分段寫入、檔名推導與同名判定依平台、檔名長度與數值範圍先檢、標題列截短、三則訊息改 V19、失敗以旗標判定。查證後不成立者一項(Windows 上 `σ` 與 `ς` 等可並存,不拒收)。行為改變見 README〈Breaking changes〉之 Later than 1.0.94。
