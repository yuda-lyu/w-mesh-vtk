# 套件現況(state)

本檔只記現況(各功能做到哪裡、對應之規則帳本條目與測試檔、已知缺口與待辦、最近一次驗證或發布之版本),不寫過程(過程見 `sgud/exp/experience.md`);藍圖見 `sgud/rule/rulebook.md`.

`package.json` 為 1.0.96(mv2006 之改動即於此版發布).本檔所述含晚於 1.0.96 之改動(al2068,見末段).

## 功能

| 功能 | 狀態 | 規則 | 測試 |
|---|---|---|---|
| `writeVtk(mnes, fpOut)` 寫出 VTK legacy ASCII(UNSTRUCTURED_GRID,元素型態 12 六面體;POINT_DATA 之 mat、type) | 完成;全樣本(630972 node、516319 ele)寫出位元組與 `_mesh/mesh.vtk` 逐位相同 | R-VTK-10 | `test/write.test.mjs`(characterization、real sample) |
| 輸入全檢先於開檔(座標與其範圍、mat/type 與其範圍、ele.nodes、name、fpOut〔含寫檔函數只看路徑文字即拒收者〕、檔名長度、同名、各輸出檔目前能否寫出〔連結、上層資料夾不存在、Windows 唯讀〕,整批) | 完成 | R-VTK-01 ~ 06、08 | `test/write.test.mjs`、`test/unit-write-input.test.mjs`、`test/unit-fileOut.test.mjs` |
| 呼叫當下完成檢測與複製,其後呼叫端之改動不影響寫出 | 完成 | R-VTK-11 | `test/unit-write-input.test.mjs` |
| 整檔取代,不留半檔與暫存檔;約 1 MB 為一段,待寫之量至多為串流之緩衝上限加一段,串流失敗即不再組成其餘內容 | 完成 | R-VTK-07 | `test/write.test.mjs`(all-or-nothing)、`test/unit-write-stream.test.mjs` |
| 拋出之值一律為 `Error`(輸入資料之存取器所拋者除外) | 完成 | R-VTK-08 | `test/unit-write-stream.test.mjs`、`test/unit-write-input.test.mjs` |
| `readVtk(fpDat, name, fpOut)` | **尚待開發**:一律 reject `readVtk is not implemented` | R-VTK-09 | `test/read.test.mjs` |

## 測試

`npm test`(最近一次 2027-01-02,wsemi 1.9.137):227 passing、0 failing、1 pending(Windows 下略過「大小寫相異之檔名互異」案;macOS 同略過該案而執行「相撞」案;非 Windows 則略過獨占鎖案與 junction 案之平台相依部分,以實跑環境為準).無 e2e、無對外連線.

## 已知缺口與待辦

- `readVtk` 未實作(實作時須先釘住 writeVtk 輸出可被讀回,並改 R-VTK-09)。
- macOS、Linux 未於實機驗證:檔名推導、長度與同名判定以 `path.posix` 與平台參數之替身驗證;macOS 上 `σ` 與 `ς` 等是否同名未實測(R-VTK-05)。
- POSIX 上檔名以 `\.` 或 `\..` 結尾之 fpOut,單筆者於寫檔前拒收,多筆者寫得出(以 `path.posix` 替身得知,未於實機驗證;R-VTK-06)。
- 指向檔案之符號連結作為 fpOut 之拒收未實測(本機無建立權限),僅 junction(資料夾型、懸空型)已實測。
- 暫存檔刪除失敗(占用)時殘留不另報(`fsDeleteFileSafe` 結果未檢查)。

## 最近一輪(al2068,2027-01-01)

輸出檔之檢測改用 wsemi 1.9.136 之 `fsChkFileTargetCore`(R-VTK-06):只看路徑文字即不可者去掉檔名加 `_` 之寫法,拒收範圍與訊息不變;各輸出檔目前寫不出者(連結、上層資料夾不存在、Windows 唯讀)改於寫檔前拒收,`Error` 帶 `code`.待寫之量之說明改為緩衝上限加一段(R-VTK-07).寫出之位元組不變.行為改變見 README〈Breaking changes〉之 Later than 1.0.96.
