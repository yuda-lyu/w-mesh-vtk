# 套件現況(state)

本檔只記現況(各功能做到哪裡、對應之規則帳本條目與測試檔、已知缺口與待辦、最近一次驗證或發布之版本),不寫過程(過程見 `sgud/exp/experience.md`);藍圖見 `sgud/rule/rulebook.md`.

最近發布版本:1.0.95(依版控之版號與同一提交重建之 `dist` 判定).本檔所述含晚於 1.0.95 之改動.

## 功能

| 功能 | 狀態 | 規則 | 測試 |
|---|---|---|---|
| `writeVtk(mnes, fpOut)` 寫出 VTK legacy ASCII(UNSTRUCTURED_GRID,元素型態 12 六面體;POINT_DATA 之 mat、type) | 完成;全樣本(630972 node、516319 ele)寫出位元組與 `_mesh/mesh.vtk` 逐位相同 | R-VTK-10 | `test/write.test.mjs`(characterization、real sample) |
| 輸入全檢先於開檔(座標與其範圍、mat/type 與其範圍、ele.nodes、name、fpOut〔含寫檔函數只看路徑文字即拒收者〕、檔名長度、同名,整批) | 完成 | R-VTK-01 ~ 06、08 | `test/write.test.mjs`、`test/unit-write-input.test.mjs`、`test/unit-fileOut.test.mjs` |
| 呼叫當下完成檢測與複製,其後呼叫端之改動不影響寫出 | 完成 | R-VTK-11 | `test/unit-write-input.test.mjs` |
| 整檔取代,不留半檔與暫存檔;約 1 MB 為一段,前一段寫出後才寫入下一段(待寫之量至多一段),串流失敗即不再組成其餘內容 | 完成 | R-VTK-07 | `test/write.test.mjs`(all-or-nothing)、`test/unit-write-stream.test.mjs` |
| 拋出之值一律為 `Error`(輸入資料之存取器所拋者除外) | 完成 | R-VTK-08 | `test/unit-write-stream.test.mjs`、`test/unit-write-input.test.mjs` |
| `readVtk(fpDat, name, fpOut)` | **尚待開發**:一律 reject `readVtk is not implemented` | R-VTK-09 | `test/read.test.mjs` |

## 測試

`npm test`:220 passing、1 pending(Windows 下略過「大小寫相異之檔名互異」案;macOS 同略過該案而執行「相撞」案;非 Windows 則略過獨占鎖案與 junction 案之平台相依部分,以實跑環境為準).無 e2e、無對外連線.

## 已知缺口與待辦

- `readVtk` 未實作(實作時須先釘住 writeVtk 輸出可被讀回,並改 R-VTK-09)。
- macOS、Linux 未於實機驗證:檔名推導、長度與同名判定以 `path.posix` 與平台參數之替身驗證;macOS 上 `σ` 與 `ς` 等是否同名未實測(R-VTK-05)。
- fpOut 之受保護路徑(根、UNC 分享根、裝置路徑等)之完整判定為 wsemi 內部檔,本套件於入口拒收純空白、尾分隔字元、既存資料夾、過長、孤立代理碼元與(Windows)裝置路徑、具名管道、不接受之名稱,其餘(如連結)由 wsemi 之寫檔函數拒收(R-VTK-06;回饋 #7)。
- POSIX 上檔名以 `\.` 或 `\..` 結尾之 fpOut,於寫完暫存檔後才由改名函數拒收(讀碼推得,未於實機驗證;R-VTK-06)。
- 指向檔案之符號連結作為 fpOut 之拒收未實測(本機無建立權限),僅 junction(資料夾型、懸空型)已實測。
- 暫存檔刪除失敗(占用)時殘留不另報(`fsDeleteFileSafe` 結果未檢查)。

## 最近一輪(mv2006,2026-12-31)

配合 wsemi 1.9.132 之 `drain()`:每段寫入前先等前一段寫出,待寫之量至多一段(R-VTK-07);fpOut 於入口拒收孤立代理碼元、裝置路徑、具名管道與 Windows 不接受之檔名字元(R-VTK-06);取代目標失敗時亦一律拋 `Error`(R-VTK-08).寫出之位元組不變.行為改變見 README〈Breaking changes〉之 Later than 1.0.95.
