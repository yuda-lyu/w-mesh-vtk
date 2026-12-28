# 累積經驗

本檔為執行工作時特有之累積經驗,留給後續之嘗試、執行與判斷,由agent自行編列、擴充與維護.

## 2026-12-06 補測試與壞資料靜默照寫之修正(1.0.75 之後)

- **特性測試之 oracle**:`_mesh/mne.json`(79 MB)→ `writeVtk` → 與 `_mesh/mesh.vtk`(58 MB)逐位相同(寫出約 10 秒、含解析 JSON 全案約 12 秒);小樣本取其前 24 個 node 與前 5 個 ele,預期各行取自 mesh.vtk 之對應行,骨架(標頭、POINTS、CELLS、CELL_TYPES、POINT_DATA、SCALARS)依格式逐行組成。`_mesh/` 為 `.gitignore` 項目,無樣本時全樣本案 `this.skip()`,小樣本案照跑。
- **舊版之壞資料行為**(修前紅之依據):座標 `null` → `join` 把 null 寫成空字串使該欄消失;`undefined`(缺鍵)靜默寫 0;`ele.nodes` 缺漏 → `map(undefined)` 得空陣列,寫出 `8 ` 且回成功;`ele` 為 `null` → `ele.nodes` 拋 TypeError 於串流寫到一半(留半檔且串流未關);`name` 缺漏時 `writeVtk` 算了序號替代名卻傳原物件而拋 `invalid name`;多筆時名稱 `../x` 可寫到輸出夾外。
- **wsemi `fsBuildWriteStreamText`**(1.9.104):`create(fp)` 無效路徑以 reject(字串)回報、不同步拋;`write(c)` 寫 `c + '\n'`(數字、`null` 皆被字串化);`end()` 於 close 後 resolve;`pm` 已預先標記為已處理。串流寫入失敗後 `write` 變成不動作。沒有原子取代模式,故本套件自行「暫存檔 + `fsRenameFileSafe(overwrite)`」。
- **失敗注入之測法**:替換 `fs.createWriteStream`(wsemi 內 `import fs from 'fs'` 為同一物件)於暫存檔之串流第 3 次 `write` 時 `s.destroy(new Error())`,可決定性重現「暫存檔已建立而內容不完整」,不需寫滿磁碟;須 `finally` 還原。獨占鎖目標(`fs.openSync(fp, O_RDONLY | 0x10000000)`)使 rename 失敗,僅 Windows。
- **junction 之夾具**:`fs.symlinkSync(目標, 路徑, 'junction')` 無須系統管理員權限;符號連結(`'file'`)在本機非管理員下 `EPERM`,無法測。測完以 `fs.rmSync(連結)` 拆連結(不會刪目標內容),再由 `after` 遞迴刪除夾具。
- **檔名與路徑之行為**:`fpOut` 無副檔名且為多筆時,檔名為 `<名>_<name>`,結尾不帶點(1.0.93 以前帶點;wsemi 1.9.127 起 Windows 拒收尾端點,該寫法成為必定失敗而單筆不受影響——只測單筆看不出來);`getPathParent('a.vtk')` 為空字串,`path.resolve('', …)` 落在工作目錄。
- **輸出檢測不改用 wsemi `fsChkFileTarget`**:它另拒 `nul.txt`、`con.dat` 等寫得出之名稱(實測),與「只拒寫檔函數會拒者」不合;改以 `chkPath` 之 `winName`,同 w-mesh-tecplot 之 R-WT-09。
- **效能**:全樣本之 isenum×3 + iseint×2 驗證 630972 個 node 約 40 ms、`iseint(v, {min, max})` 驗證 4.1 百萬個編號約 350 ms,驗證兩趟(檢測與寫出各轉換一次)之成本可忽略。
- **機械變異與外審補出之測試缺口**(2026-12-06;皆為自寫測試時漏掉者,日後同類測試先對照):①「無效節點編號」案只設其中一個位置(第 6 個),迴圈起點 `0`→`1` 仍全綠——檢測迴圈類須逐一位置(首、尾、中間)各測一次;②串流中途失敗案只斷言「有 reject」,不重拋(`throw err` 刪除)時改由其後 rename 已刪暫存檔之失敗 reject、舊內容仍保留,故全綠——失敗路徑須斷言 reject 之**原因**;③外審指出連結目標案前後皆綠:舊版對指向資料夾之 junction 亦因 EISDIR/ENOENT reject,真正之前後差異只在**指向檔案之符號連結**(舊版穿過連結寫入),本機建立不了而未實測——寫文件時不可把前後皆綠之案說成「修了連結穿透」;④輸入矩陣(dspec 輸入參數之檢測機制 V24 第 1 點)之 BigInt、Number 包裝物件、`'Infinity'`、`'true'`、`'NP'`、超出安全整數須納入各數字欄之無效值表(`isenum`/`iseint` 對此皆回 false,已實測)。
- **`fsIsFolder` 不跟進連結**:對指向資料夾之 junction 回 false(以 lstat 判定),故 `fpOut` 為此類 junction 時不被「須為檔案路徑」之檢測擋下,而是於 `fsRenameFileSafe` 取代時以 `invalid fpNew: must be a file or not exist` 拒收(reject 值為字串)。
- **平台相依判定之測法**:大小寫不分之重複判定依 `process.platform`(win32、darwin),以 `Object.defineProperty(process, 'platform', { value, configurable: true })` 替換後驗證即可在任何主機上覆蓋兩條分支(重複判定先於寫檔,不會真的寫出檔案),`finally` 還原並斷言已還原。獨占鎖案以 `0x10000000` 製造 rename 失敗,另先以 `renameSync` 實測前提成立,不成立則略過。
- **`fpOut` 含 `..`**:暫存檔(已 `path.resolve`)與取代目標須用同一解析路徑;Windows 上未解析路徑亦不多建資料夾(核心已正規化),POSIX 上 `mkdirSync(recursive)` 對 `missing/..` 會建出 `missing`——此症狀於 Windows 無法重現,測試只證合法行為,不鑑別該變異。
- **測試之上層暫存夾**:`test/_tmp/write` 刪除後其上層 `test/_tmp` 仍留空夾,於 `after` 以 `rmdirSync`(非空即忽略)移除。
