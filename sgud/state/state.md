# 套件現況(state)

本檔只記現況(各功能做到哪裡、對應之規則帳本條目與測試檔、已知缺口與待辦、最近一次驗證或發布之版本),不寫過程(過程見 `sgud/exp/experience.md`);藍圖見 `sgud/rule/rulebook.md`.

最近更新:2026-12-24(長檔名可寫出、寫入階段同步拋錯不留暫存檔,見 R-VTK-07);前次:2026-12-06(發布版本 1.0.75;本檔所述含尚未發布之工作樹改動)

## 功能

| 功能 | 狀態 | 規則 | 測試 |
|---|---|---|---|
| `writeVtk(mnes, fpOut)` 寫出 VTK legacy ASCII(UNSTRUCTURED_GRID,元素型態 12 六面體;POINT_DATA 之 mat、type) | 完成;全樣本(630972 node、516319 ele)寫出位元組與 `_mesh/mesh.vtk` 逐位相同 | R-VTK-10 | `test/write.test.mjs`(characterization、real sample) |
| 輸入全檢先於開檔(座標、mat/type、ele.nodes、name、fpOut,整批) | 完成(2026-12-06) | R-VTK-01 ~ 06、08 | `test/write.test.mjs`(invalid …、name、fpOut、batch) |
| 整檔取代,不留半檔與暫存檔 | 完成(2026-12-06) | R-VTK-07 | `test/write.test.mjs`(all-or-nothing) |
| `readVtk(fpDat, name, fpOut)` | **尚待開發**:一律 reject `readVtk is not implemented` | R-VTK-09 | `test/read.test.mjs` |

## 測試

`npm test`:132 passing、1 pending(Windows 下略過「大小寫相異之檔名互異」案;macOS 同略過該案而執行「相撞」案;非 Windows 則略過獨占鎖案與 junction 案之平台相依部分,以實跑環境為準),約 15 秒。無 e2e、無對外連線。機械變異檢查(2026-12-06,改動行 102 項變異):殺 102/102(初跑存活 2 項〔首個節點編號未檢測、串流失敗之重拋〕,補案後殺)。外部審查(2026-12-06,Go 方案 1 位,11 條,據以補案與修正 6 處)已併入。

## 已知缺口與待辦

- `readVtk` 未實作(實作時須先釘住 writeVtk 輸出可被讀回,並改 R-VTK-09)。
- 三則既有檢測訊息(`mnes is not an effective object or array`、`nodes is not an effective array`、`eles is not an effective array`)尚未改為 V19 格式(R-VTK-08)。
- fpOut 之受保護路徑(根、UNC 分享根、裝置路徑等)之完整判定為 wsemi 內部檔,本套件只拒收純空白、尾分隔字元、既存資料夾與 Windows 不接受之名稱(2026-12-28 起),其餘於 rename 時由 wsemi 拒收(R-VTK-06、07);若 wsemi 提供公開之檔案路徑檢測或串流原子寫入,可簡化(見 `sgud/feedback/feedback.md`)。
- 指向檔案之符號連結作為 fpOut 之拒收未實測(本機無建立權限),僅 junction(資料夾型、懸空型)已實測,且舊版對該二型亦 reject,故連結拒收之「前後差異」只在檔案型符號連結(舊版穿過連結寫入)。
- 暫存檔刪除失敗(占用)時殘留不另報(`fsDeleteFileSafe` 結果未檢查)。
- `docs/`(jsdoc 產物)與 `dist/` 未重產(發布時由建置腳本產製)。

## 破壞性變更(尚未發布,待下次發布於 README〈Breaking changes〉對外說明)

見 README〈Breaking changes〉與規則帳本各條之 why。
