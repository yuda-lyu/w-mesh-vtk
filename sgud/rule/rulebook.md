# 規則帳本

本檔為套件設計與開發階段之規則帳本,為要求程式碼須長成什麼樣,或由規格產出之測試(項目/說明/流程)有哪些,包含軸、單一擁有者、已知限制、破壞性變更紀錄,以及對應是哪些測試檔案或指令等,由agent自行編列、擴充與維護.

套件現況(各規則做到哪裡)見 `sgud/state/state.md`;累積經驗見 `sgud/exp/experience.md`.本套件只有 `src/WMeshVtk.mjs` 一支原始檔,對外函數為 `readVtk`(尚待開發)與 `writeVtk`.

跨套件之依據:輸入參數之檢測機制(使用者 2026-10-31 起之規格:K8 保留值不得改寫成 0、K9 錯誤訊息不回顯輸入值、V19 訊息格式 `invalid <名稱>: must be <種類描述>`、§7.2 有效數字之入口檢測)與自有套件只用 wsemi 公開介面之原則.

## 規則總表

| 條 | 規則 | 狀態 |
|---|---|---|
| R-VTK-01 | 寫出前全檢:任何檢測先於開檔,整批(全部 mne 與全部輸出檔路徑)驗畢才寫第一個檔 | 已套 |
| R-VTK-02 | 座標 x、y、z 須為有效數字(缺漏、null、NaN、±Infinity、非數字字串、布林、物件一律拋錯,不補 0) | 已套 |
| R-VTK-03 | node 之 mat、type 缺漏(undefined)寫 0,有給須為整數 | 已套 |
| R-VTK-04 | ele.nodes 須為 8 個 1 至節點數之整數編號 | 已套 |
| R-VTK-05 | name:缺漏、空字串或非字串改用 1 開頭序號字串;單筆只寫標頭須單行;多筆用於檔名須為單一檔名且各檔不重複、不為既存資料夾 | 已套 |
| R-VTK-06 | fpOut 須為非空字串(無 NUL)、非既存資料夾、不以分隔字元結尾 | 已套 |
| R-VTK-07 | 每檔整檔取代:先寫同資料夾暫存檔,關閉後才 rename 取代目標;失敗刪暫存檔、目標維持原狀 | 已套 |
| R-VTK-08 | 錯誤訊息只帶參數名、索引與種類,不回顯輸入值(K9);新增之檢測訊息依 V19 | 已套;三則既有訊息未改為 V19(見下) |
| R-VTK-09 | readVtk 尚未實作:一律 reject Error('readVtk is not implemented'),不 resolve(null)、不輸出至 console | 已套 |
| R-VTK-10 | 合法輸入之寫出位元組逐位不變(以真實樣本 mne.json→mesh.vtk 為 oracle) | 已套 |

## R-VTK-01 寫出前全檢

- **規則**:`writeVtk` 之全部輸入檢測於任何 I/O 之前完成(`writeVtk` 之檢測迴圈先於 `pmSeries` 寫檔);無效即 throw Error(reject),不建立任何檔案(含暫存檔、整批之前幾個檔)。
- **盤點指令**:`Grep "throw " src/WMeshVtk.mjs`(`-n`);站點全集(2026-12-06,行號隨改動而變,以指令重列):

| 站點(函數) | 檢測 | 訊息 | 測試(test/write.test.mjs) |
|---|---|---|---|
| writeVtk | mnes 為有效物件或陣列 | `mnes is not an effective object or array`(既有訊息,不改) | mnes, nodes and eles must be effective |
| writeVtk | fpOut 為非空字串、無 NUL | `invalid fpOut: must be a non-empty string`、`… must not contain a NUL character` | fpOut: not a non-empty string |
| writeVtk | fpOut 非尾分隔字元、非既存資料夾 | `invalid fpOut: must be a file path` | fpOut: an existing folder |
| writeVtk | fpOut 非純空白;Windows 上任一段名稱可用(`chkPath` 之 `winName`,以解析後之路徑判) | `… must be a non-blank string`、`… must not contain a name that is reserved on Windows or ends with a dot or space` | fpOut: a blank string、a name that Windows does not accept |
| writeVtk | 多筆而 fpOut 無副檔名者,檔名為 `<名>_<name>`,結尾不帶點 | (無) | several elements and an fpOut without an extension |
| chkName | 名稱(單筆:單行;多筆:單一檔名) | `invalid mnes[i].name: …` | name: fallback and containment |
| chkMne | nodes、eles 為有效陣列 | `nodes is not an effective array`、`eles is not an effective array`(既有訊息,不改) | mnes, nodes and eles must be effective |
| chkMne | x、y、z 有效數字 | `invalid mnes[i].nodes[j].x: must be a valid number` | invalid coordinates |
| chkMne | mat、type 整數 | `invalid mnes[i].nodes[j].mat: must be an integer` | invalid node mat and type |
| chkMne | ele.nodes 為 8 個編號之陣列 | `invalid mnes[i].eles[j].nodes: must be an array of 8 node numbers` | invalid element nodes |
| chkMne | 各編號為 1 至節點數之整數 | `invalid mnes[i].eles[j].nodes[k]: must be a node number (…)` | invalid element nodes |
| writeVtk | 多筆時輸出檔不為既存資料夾、各檔不重複 | `invalid mnes[i].name: must not match an existing folder`、`… must be unique among the output files` | name: …existing folder、two elements resolving to the same file |

- **判準**:新增任何檢測站點須(1)先於 `bdw.create`/任何寫檔,(2)訊息不含輸入值,(3)有測試斷言訊息全文與「資料夾無任何檔案」。

## R-VTK-02 ~ R-VTK-04 資料之有效性(依輸入參數之檢測機制 K8、§7.2)

- **規則**:
  - 座標為 N2 有效數字:`isenum(v)`(數字、十進位數字字串,去頭尾空白;NaN、±Infinity、`'0x10'`、`'1e400'`、`''`、`'-'`、布林、物件、陣列、null、undefined 皆無效);通過者以 `Number(v)` 轉換後才寫出(K4)。缺漏之座標不得補 0(K8);此為相對舊版之行為改變。
  - mat、type:缺漏(undefined)維持預設 0(舊版即如此);有給(含 null)須 `iseint`(安全整數或其數字字串),否則拋錯;以 `Number(v)` 寫出。
  - ele.nodes:陣列且恰 8 個(`NODES_PER_ELE`,元素型態 12 為 VTK_HEXAHEDRON),每個 `iseint(v, { min: 1, max: 節點數 })`;寫出值為 `Number(v) - 1`(VTK 為 0 開頭)。
- **刻意不套**:同一 ele 內重複節點編號(退化六面體)不拒收,屬網格品質而非檔案格式有效性;ele 之其他欄位(mat、inde 等)不讀。
- **盤點指令**:`Grep "isenum\(|iseint\(" src/WMeshVtk.mjs`(檢測站點全在 `chkMne`);`Grep "Number\(" src/WMeshVtk.mjs`(寫出站點全在 `writeVtkCore`,每個通過檢測之值寫出前皆 `Number()`)。
- **測試**:`test/write.test.mjs` 之 invalid coordinates(3 軸 × 18 種無效值〔含 BigInt、Number 包裝物件、`'Infinity'`、`'true'`、`'NP'`〕 + 缺鍵 + 非物件 node + 索引)、invalid node mat and type(2 鍵 × 13 種〔含超出安全整數、BigInt、包裝物件〕)、invalid element nodes(8 個位置逐一檢測、17 種無效編號);合法邊界:編號 1 與節點數、數字字串。

## R-VTK-05 name

- **規則**:`name = get(mne, 'name', '')`,非有效字串(缺漏、`''`、數字、null、物件等)改用 `cstr(i + 1)`(1 開頭之序號,單筆為 `'1'`),替代名確實用於標頭列與(多筆時)檔名;單筆(單一物件或陣列只有 1 個)名稱只寫入標頭列,須無控制字元(0x00–0x1F,換行會破壞標頭);多筆名稱用於 `<fpOut 檔名(不含副檔名)>_<name>.<副檔名>`,須通過 `chkPath(name, 'mnes[i].name', { segment: true })`(wsemi 1.9.104;不含 `/`、`\`、`:`、`<>"|?*`、控制字元,非 `.`/`..`,結尾非點或空白,非 Windows 保留裝置名),且解析後之輸出檔(Windows 與 macOS 之檔案系統預設不分大小寫,比對時轉小寫;其餘平台區分大小寫)互異、不為既存資料夾。多筆名稱含 NUL 者訊息為 `must not contain a NUL character`(chkPath 先判)。
- **why**:舊版算了替代名卻仍傳原物件而拋 `invalid name`;名稱含分隔字元(如 `../x`)可寫到輸出夾外。
- **測試**:name: fallback and containment(單筆 7 種缺漏形、多筆序號、22 種無效檔名、標頭換行、重複、大小寫)。

## R-VTK-06 fpOut

- **規則**:`chkPath(fpOut, 'fpOut')` 後再拒 `/[\\/]$/` 與 `fsIsFolder(fpOut)`;wsemi 之受保護路徑判定(根、UNC 分享根、裝置路徑等全集)為其內部檔而非公開介面,故不自寫其全集,尚未涵蓋者由 R-VTK-07 之 `fsRenameFileSafe` 在取代時拒收(此時暫存檔已寫完,會刪除)。
- **測試**:fpOut: invalid target is rejected before any file is created。

## R-VTK-07 整檔取代(不留半檔)

- **規則**:`writeVtkCore` 先取 `fpAbs = path.resolve(fpOut)`,以串流寫入同資料夾(同磁碟)之暫存檔,檔名由 wsemi `genTmpFilePath('tmp', { fd, prefix: '<輸出檔名>.' })` 產生(前綴過長即截短,故輸出檔名達 255 字元亦寫得出;2026-12-24 前為「輸出檔名＋隨機碼」相接,219 字元起即開檔失敗);寫入階段之同步拋錯以 try/catch 接住,走同一條清理路徑(結束串流、等關閉、刪暫存檔、重拋該錯誤),`bdw.end()` 之 close 後才 `fsRenameFileSafe(tmp, fpAbs, { overwrite: true })`(暫存與取代用同一解析後路徑,fpOut 含 `..` 時不致以未解析路徑多建中間資料夾);串流失敗(`pm` reject)或 rename 失敗皆 `fsDeleteFileSafe(tmp)` 後原樣 throw wsemi 之錯誤說明字串。保留串流(不改為先組完整字串再 `fsWriteTextAtomic`):全樣本為 58 MB,更大網格會超過 V8 字串長度上限。
- **限制**:fpOut 為連結(符號連結、junction)或特殊項目時無法取代而 reject(wsemi `fsRenameFileSafe` 之規格;舊版會穿過連結寫入其指向之檔;本機以 junction 實測〔目標為資料夾之 junction 與懸空 junction 皆 reject、連結不動、無暫存檔;舊版對此二者亦 reject,故此二案為前後皆綠之失敗安全特性案〕,符號連結〔指向檔案〕因本機無建立權限未實測);多筆時各檔各自取代,I/O 失敗時先前已完成之檔保留(各檔皆完整);暫存檔刪除失敗(占用)時殘留不另報;目標檔之既有 ACL、硬連結關係不保留(新檔取代目錄項)。
- **測試**:writing is all-or-nothing per file(成功無暫存檔、獨占鎖目標〔僅 Windows〕、junction 目標與懸空 junction 目標、寫入階段同步拋錯〔第 1、4、12 行各一;串流已關閉、舊檔不變、其後可再寫〕、長檔名〔219、255 字元、中文 253 位元組〕、串流中途注入失敗〔須 reject 為注入之原因〕〔以替換 `fs.createWriteStream` 注入,不依賴磁碟寫滿〕、失敗後可再寫、驗證失敗不動既有目標)。

## R-VTK-08 錯誤訊息

- 檢測失敗以 `Error` reject,訊息只含參數名(如 `mnes[1].nodes[3].x`)、索引與種類,不含輸入值(K9),格式依 V19。I/O 失敗時 reject 為 wsemi fs 系函數之錯誤說明字串(不帶路徑與輸入值)。
- **刻意不套**(待套件統一改 V19 時一併處理,避免無關之訊息變更):`mnes is not an effective object or array`、`nodes is not an effective array`、`eles is not an effective array` 三則為舊版既有訊息,測試釘住其全文。

## R-VTK-09 readVtk

- **規則**:尚未實作,不得假裝成功:`readVtk(fpDat, name, fpOut)` 任何輸入皆 reject `Error('readVtk is not implemented')`,不讀檔、不 `console.log`。實作 readVtk 時再改本條(須先補特性測試並釘住 writeVtk 之輸出可被讀回)。
- **測試**:`test/read.test.mjs`。

## R-VTK-10 合法輸入之寫出位元組逐位不變

- **規則**:標頭 `# vtk DataFile Version 4.2`、名稱列、`ASCII`、`DATASET UNSTRUCTURED_GRID`、`POINTS <nd> float`、座標行(`String(number)` 以空白連接)、`CELLS <ne> <9*ne>`、各 cell 行(`8 ` 加 8 個 0 開頭編號)、`CELL_TYPES <ne>` 加 `12`、`POINT_DATA <nd>`、`SCALARS mat int 1`、`LOOKUP_TABLE default`、各 mat、`SCALARS type int 1`、`LOOKUP_TABLE default`、各 type;行尾 `\n`,檔尾有 `\n`。
- **oracle**:`_mesh/mne.json`(630972 node、516319 ele)經 `writeVtk({ ...m, name: 'mesh' }, fp)` 須與 `_mesh/mesh.vtk`(58392530 位元組)逐位相同;`_mesh/` 不入版控,無樣本時該案略過。小樣本(前 24 個 node、前 5 個 ele)內嵌於測試,其預期各行取自 mesh.vtk,骨架依格式逐行組成而與被測碼無關。
- **測試**:`test/write.test.mjs` 之 characterization 與 real sample。

## 測試對應與執行

| 項 | 內容 |
|---|---|
| 全套指令 | `npm test`(mocha `--parallel`,`test/*.test.mjs`,逾時 180 秒;含全樣本案,約 15 秒) |
| 改動範圍 → 測試檔 | `src/WMeshVtk.mjs` 任何改動 → `test/write.test.mjs` 與 `test/read.test.mjs`(皆為單元層,無 e2e、無瀏覽器、無對外連線) |
| 平台相依案 | 獨占鎖目標案僅 Windows(且先驗證獨占開檔確使改名失敗,否則略過);「大小寫相異之檔名互異」案僅非 Windows 且非 macOS(Windows 環境為 pending 1 案);「大小寫相異之檔名相撞」案僅 Windows 與 macOS;另有一案以替換 `process.platform`(`win32`、`darwin`)驗證判定依平台而與主機無關(重複判定先於寫檔,不寫出檔案) |
| 測試暫存 | `test/_tmp/write/`(測試自建自刪,不入版控) |
