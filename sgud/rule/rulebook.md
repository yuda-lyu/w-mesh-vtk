# 規則帳本

本檔為套件設計與開發階段之規則帳本,為要求程式碼須長成什麼樣,或由規格產出之測試(項目/說明/流程)有哪些,包含軸、單一擁有者、已知限制、破壞性變更紀錄,以及對應是哪些測試檔案或指令等,由agent自行編列、擴充與維護.

套件現況(各規則做到哪裡)見 `sgud/state/state.md`;累積經驗見 `sgud/exp/experience.md`.原始檔為 `src/WMeshVtk.mjs`(對外入口,函數為 `readVtk`〔尚待開發〕與 `writeVtk`)與 `src/_fileOut.mjs`(內部檔,不對外匯出:輸出檔名之推導、長度與同名之判定).

跨套件之依據:輸入參數之檢測機制(使用者 2026-10-31 起之規格:K8 保留值不得改寫成 0、K9 錯誤訊息不回顯輸入值、V19 訊息格式 `invalid <名稱>: must be <種類描述>`、§7.2 有效數字之入口檢測)與自有套件只用 wsemi 公開介面之原則.

## 規則總表

| 條 | 規則 | 狀態 |
|---|---|---|
| R-VTK-01 | 寫出前全檢:任何檢測先於開檔,整批(全部 mne 與全部輸出檔路徑)驗畢才寫第一個檔 | 已套 |
| R-VTK-02 | 座標 x、y、z 須為有效數字(缺漏、null、NaN、±Infinity、非數字字串、布林、物件一律拋錯,不補 0),絕對值不超過 32 位元浮點之最大值 | 已套 |
| R-VTK-03 | node 之 mat、type 缺漏(undefined)寫 0,有給須為 32 位元有號整數 | 已套 |
| R-VTK-04 | ele.nodes 須為 8 個 1 至節點數之整數編號 | 已套 |
| R-VTK-05 | name:缺漏、空字串或非字串改用 1 開頭序號字串;單筆只寫標題列,須單行且無孤立代理碼元;多筆用於檔名,須為單一檔名、不過長、各檔不同名、不為既存資料夾;標題列內容至多 255 個 UTF-8 位元組,超過者截短 | 已套 |
| R-VTK-06 | fpOut 須為非空白字串(無 NUL),不以分隔字元結尾;呼叫當下轉為絕對路徑,其後之判定與寫入皆用該路徑:無空白段、非既存資料夾、檔名不過長、不為寫檔函數只看路徑文字即拒收者(孤立代理碼元、裝置路徑、Windows 不接受之檔名字元);各輸出檔依目前之狀態寫得出(非連結、上層資料夾存在、Windows 上非唯讀),不合者之 `Error` 帶 `code` | 已套 |
| R-VTK-07 | 每檔整檔取代:先寫同資料夾暫存檔,關閉後才 rename 取代目標;失敗刪暫存檔、目標維持原狀;是否失敗以旗標記,不以錯誤值判定;文字每滿約 1 MB 為一段,待寫之量達串流之緩衝上限時先等其寫出才寫入下一段(待寫之量至多為該上限加一段),每段之間讓出事件圈;串流失敗即不再組成其餘內容 | 已套 |
| R-VTK-08 | 拋出之值一律為 `Error`(輸入資料之存取器所拋者除外);錯誤訊息只帶參數名、索引與種類,不回顯輸入值(K9);檢測訊息依 V19 | 已套 |
| R-VTK-09 | readVtk 尚未實作:一律 reject Error('readVtk is not implemented'),不 resolve(null)、不輸出至 console | 已套 |
| R-VTK-10 | 合法輸入之寫出位元組逐位不變(以真實樣本 mne.json→mesh.vtk 為 oracle) | 已套 |
| R-VTK-11 | 呼叫當下(同步)完成全部檢測與複製:每個值只讀一次,寫出時只用副本,不再讀呼叫端之物件 | 已套 |

## R-VTK-01 寫出前全檢

- **規則**:`writeVtk` 之全部輸入檢測於任何 I/O 之前完成(`writeVtk` 之檢測迴圈先於 `pmSeries` 寫檔);無效即 throw Error(reject),不建立任何檔案(含暫存檔、整批之前幾個檔).次序:mnes → fpOut(只看文字與是否為既存資料夾)→ 各 mne 依序(name → nodes、eles → 輸出檔)→ 各輸出檔目前能否寫出(`chkTar`),回報最先遇到者.
- **盤點指令**:`Grep "throw new Error" src/WMeshVtk.mjs`(`-n`),命中 21 列:下表前 20 列(註明訊息為 `msg` 之四列用 `chkPath`、`chkFpWrite` 回傳之文字)與 `readVtk` 一列.`Grep "new Error\(r\." src/WMeshVtk.mjs` 命中 2 列:`new Error(r.msg)` 為下表最末列之檢測(先補 `code` 才拋);取代失敗時之 `new Error(r.error)` 不是檢測,見 R-VTK-08.

| 站點(函數) | 檢測 | 訊息 | 測試 |
|---|---|---|---|
| writeVtk | mnes 為非空物件或陣列(`iseobj`、`isarr1`) | `invalid mnes: must be a non-empty object or array` | write:mnes, nodes and eles must be non-empty |
| writeVtk | fpOut 為非空、非純空白字串、無 NUL、任一段不為純空白(`chkPath` 之 `nonBlank`;訊息為 `msg`) | `invalid fpOut: must be a non-empty string`、`… must not contain a NUL character`、`… must be a non-blank string`、`… must not contain a blank path segment` | write:fpOut 之 not a non-empty string、a blank string;unit-write-input:a path segment of blanks only |
| writeVtk | fpOut 非尾分隔字元、解析後非既存資料夾 | `invalid fpOut: must be a file path` | write:fpOut 之 an existing folder;unit-write-input:an existing folder reached through a missing folder |
| writeVtk | Windows 上任一段名稱可用(`chkPath` 之 `winName`,以解析後之路徑判;訊息為 `msg`) | `… must not contain a name that is reserved on Windows or ends with a dot or space`、`… must not contain a name with control characters or <>:"\|?*`(檔名;wsemi 1.9.134 起)、`… must not contain a parent folder name with control characters or <>:"\|?*`(上層資料夾) | write:on Windows, a name in the path that ends with a dot;unit-write-input:on Windows, a file name with a character that is not allowed there |
| writeVtk | 單筆時 fpOut 之檔名不過長 | `invalid fpOut: must have a file name within 255 characters (Windows) or 255 UTF-8 bytes (other systems)` | unit-write-input:one mesh: a file name that is too long |
| writeVtk | 寫檔函數收得下 fpOut 之文字(`chkFpWrite`;訊息為 `msg`) | `invalid fpOut: must not contain a lone surrogate`、`invalid fpOut: must be a file path`(Windows 之裝置路徑、具名管道、分享根) | unit-write-input:a lone surrogate in fpOut、on Windows, a file name with a character that is not allowed there, a device path and a pipe;unit-fileOut:chkFpWrite |
| chkName | 多筆:單一檔名(`chkPath` 之 `segment`;訊息為 `msg`) | `invalid mnes[i].name: must be a single file or folder name (…)` | write:name: fallback and containment |
| chkName | 單筆:單行 | `invalid mnes[i].name: must be a single-line string without control characters` | write:a single object: a name with a line break |
| chkName | 單筆:無孤立代理碼元(`chkOrmStr`) | `invalid mnes[i].name: must be a well-formed string without lone surrogates` | unit-write-input:a lone surrogate is rejected |
| chkMne | nodes 為非空陣列(`isarr1`) | `invalid mnes[i].nodes: must be a non-empty array` | write:mnes, nodes and eles must be non-empty |
| chkMne | eles 為非空陣列(`isarr1`) | `invalid mnes[i].eles: must be a non-empty array` | 同上 |
| chkMne | x、y、z 有效數字 | `invalid mnes[i].nodes[j].x: must be a valid number` | write:invalid coordinates |
| chkMne | x、y、z 不超出 float | `invalid mnes[i].nodes[j].x: must be a number from -3.4028234663852886e+38 to 3.4028234663852886e+38` | unit-write-input:values outside the types declared in the file |
| chkMne | mat、type 整數 | `invalid mnes[i].nodes[j].mat: must be an integer` | write:invalid node mat and type |
| chkMne | mat、type 不超出 int | `invalid mnes[i].nodes[j].mat: must be an integer from -2147483648 to 2147483647` | unit-write-input:values outside the types declared in the file |
| chkMne | ele.nodes 為 8 個編號之陣列 | `invalid mnes[i].eles[j].nodes: must be an array of 8 node numbers` | write:invalid element nodes |
| chkMne | 各編號為 1 至節點數之整數 | `invalid mnes[i].eles[j].nodes[k]: must be a node number (…)` | write:invalid element nodes |
| writeVtk | 多筆時輸出檔名不過長 | `invalid mnes[i].name: must give a file name within 255 characters (Windows) or 255 UTF-8 bytes (other systems)` | unit-write-input:several meshes: the name with the mesh name added is too long |
| writeVtk | 多筆時輸出檔不為既存資料夾 | `invalid mnes[i].name: must not match an existing folder` | write:in an array the output file name keeps dots |
| writeVtk | 各輸出檔不同名(`getFileKey`) | `invalid mnes[i].name: must be unique among the output files` | write:two elements resolving to the same file;unit-fileOut:getFileKey;unit-write-input:names that are the same file on macOS、on Windows, names that are the same file |
| writeVtk | 全部 mne 通過後,各輸出檔目前寫得出(`chkTar`;訊息為 `r.msg`,`Error` 帶 `code`) | `… must be in an existing folder`(`ENOENT`;上層為檔案者 `ENOTDIR`)、`… must be a file or not exist`(連結,`EINVAL`)、`… must not be read-only`(Windows,`EPERM`);參數名見 R-VTK-06 | unit-write-input:an output file that cannot be written as things are;unit-fileOut:chkTar |

- **判準**:新增任何檢測站點須(1)先於 `bdw.create`/任何寫檔,(2)訊息不含輸入值,(3)有測試斷言訊息全文與「不開任何檔」,(4)為同步(R-VTK-11).

## R-VTK-02 ~ R-VTK-04 資料之有效性(依輸入參數之檢測機制 K8、§7.2)

- **規則**:
  - 座標為 N2 有效數字:`isenum(v)`(數字、十進位數字字串,去頭尾空白;NaN、±Infinity、`'0x10'`、`'1e400'`、`''`、`'-'`、布林、物件、陣列、null、undefined 皆無效);通過者以 `Number(v)` 轉換後才寫出(K4)。缺漏之座標不得補 0(K8);此為相對舊版之行為改變。檔案宣告座標為 `float`,轉換後絕對值大於 `3.4028234663852886e38`(`FLOAT_MAX`)者拋錯;精度高於 float 者照寫原數字(R-VTK-10)。
  - mat、type:缺漏(undefined)維持預設 0(舊版即如此);有給(含 null)須 `iseint`(安全整數或其數字字串),否則拋錯;檔案宣告為 `int`,轉換後超出 -2147483648 至 2147483647 者另以含範圍之訊息拋錯;以 `Number(v)` 寫出。
  - ele.nodes:陣列且恰 8 個(`NODES_PER_ELE`,元素型態 12 為 VTK_HEXAHEDRON),每個 `iseint(v, { min: 1, max: 節點數 })`;寫出值為 `Number(v) - 1`(VTK 為 0 開頭)。
- **刻意不套**:同一 ele 內重複節點編號(退化六面體)不拒收,屬網格品質而非檔案格式有效性;ele 之其他欄位(mat、inde 等)不讀。
- **盤點指令**:`Grep "isenum\(|iseint\(" src/WMeshVtk.mjs`(命中 3 列,檢測站點全在 `chkMne`);`Grep "Number\(" src/WMeshVtk.mjs`(命中 3 列,亦全在 `chkMne`:通過檢測者即轉為數字存入副本,寫出時不再轉換)。
- **測試**:`test/write.test.mjs` 之 invalid coordinates(3 軸 × 18 種無效值〔含 BigInt、Number 包裝物件、`'Infinity'`、`'true'`、`'NP'`〕 + 缺鍵 + 非物件 node + 索引)、invalid node mat and type(2 鍵 × 13 種〔含超出安全整數、BigInt、包裝物件〕)、invalid element nodes(8 個位置逐一檢測、17 種無效編號);合法邊界:編號 1 與節點數、數字字串;`test/unit-write-input.test.mjs` 之 values outside the types declared in the file(float 與 int 之上下界外一步、字串形)與 the text of numbers(上下界本身照寫)。

## R-VTK-05 name

- **規則**:`name = get(mne, 'name', '')`,非有效字串(缺漏、`''`、數字、null、物件等)改用 `cstr(i + 1)`(1 開頭之序號,單筆為 `'1'`),替代名確實用於標題列與(多筆時)檔名.
  - 單筆(單一物件或陣列只有 1 個):名稱只寫入標題列,須無控制字元(0x00–0x1F,換行會破壞標頭)與孤立代理碼元(寫成 UTF-8 時會變成另一字元).
  - 多筆:名稱用於輸出檔名,須通過 `chkPath(name, 'mnes[i].name', { segment: true })`(不含 `/`、`\`、`:`、`<>"|?*`、控制字元,非 `.`/`..`,結尾非點或空白,非 Windows 保留裝置名;含 NUL 者訊息為 `must not contain a NUL character`,chkPath 先判).
  - 輸出檔名(`getFpMulti`):`<fpOut 檔名(不含副檔名)>_<name>.<副檔名>`,無副檔名者結尾不帶點.資料夾與檔名以 node `path` 對絕對路徑切分,不用 wsemi 之 `getPathParent`、`getFileTrueName`(不分平台皆把反斜線當成分隔字元,POSIX 上會寫到別的資料夾);副檔名取最後一個點之後,不用 `path.parse`(對 `.vtk` 之結果不同,會改變既有檔名).
  - 檔名長度(`isNameTooLong`):Windows 以 UTF-16 碼元計,其他平台以 UTF-8 位元組計,上限 255.
  - 各輸出檔不同名(`getFileKey`):Windows 為逐字元之小寫與大寫皆同者,macOS 為轉 NFC 後逐字元小寫同者,其他平台為字串全同者;不得改用整串 `toLowerCase()`(依前後文轉換字尾之 `Σ`,會漏判而使後寫者取代先寫者).
  - 標題列(`TITLE_MAX`):VTK 舊格式之標題列連同換行至多 256,名稱超過 255 個 UTF-8 位元組者以 `strleft(name, 255, { byUtf8Bytes: true })` 截短(不拆字元),不拒絕,輸出檔名不受影響.
- **刻意不套**:同名判定於 Windows 仍會拒收少數可並存之名稱(`Ǆ` 與 `ǅ`、較新 Unicode 之大小寫對),寧可拒收而不漏判.
- **盤點指令**:`Grep "getPathParent|getFileTrueName|getFileNameExt" src` 只命中 `_fileOut.mjs` 之註解 1 列;`Grep "toLowerCase|toUpperCase" src` 命中 3 列(`_fileOut.mjs`,註解 1、程式 2).
- **測試**:write 之 name: fallback and containment;unit-fileOut(`path.posix`、`path.win32` 替身與三平台;Windows 上以真實建檔為答案);unit-write-input 之 name in the title line 與 the output file is checked before any file is opened.

## R-VTK-06 fpOut

- **規則**:`chkPath(fpOut, 'fpOut', { nonBlank: true })` 後立即 `fpAbs = path.resolve(fpOut)`,其後之資料夾、名稱、長度判定與暫存檔、取代皆用 `fpAbs`(分次解析者,其間工作目錄改變即檢測與寫入不同位置);尾分隔字元以原字串判(解析後即消失).受保護路徑(根、UNC 分享根、裝置路徑等)不自寫判定,一律用 wsemi 之 `fsChkFileTargetCore`(`_fileOut.mjs` 之 `chkTar`,該檔唯一之站點),與寫檔函數同一判定.
- **`chkTar` 之用法**:給 `{ fs, path, atomic: true, createParent: false, returnDetail: true }`;不建立、不修改任何項目.回傳之 `code` 為 `null` 者只看路徑文字即不可,有值者依目前之狀態而不可(值為寫入時將得之錯誤碼).`atomic: true` 不可省:未給者不分平台皆以 Windows 之規則判檔名,會拒收 POSIX 上合法之名稱與 `nul.txt` 等寫得出之名稱.
- **寫檔函數只看路徑文字即拒收者,於入口先拒**(`_fileOut.mjs` 之 `chkFpWrite`,2026-12-31 起):wsemi 1.9.132 起,串流與改名函數於自己之入口拒收孤立代理碼元(各平台)、裝置路徑與具名管道、Windows 不接受之檔名字元.本套件不先檢測者,使用端看到的是 `invalid fp: …`、`invalid fpNew: …`,且檔名不合者(暫存檔名不帶該前綴而開得成)於寫完整份暫存檔後才失敗.
  - 次序:nonBlank → 尾分隔字元、既存資料夾 → winName(含上層資料夾名)→ 單筆之檔名長度 → `chkFpWrite`.排於 fpOut 各項之最後,使原已被拒收者之訊息不變;仍先於各 mne 之檢測.
  - 以 `fpAbs` 判而不以原字串判:以 `..` 消去之段含孤立代理碼元者寫得出,不拒.
  - Windows:取 `chkTar` 結果中 `code` 為 `null` 之部分.不可只用 `winName` 加 `wellFormed`:`winName` 只判各段之名稱,裝置路徑、具名管道與分享根皆會放行.也不用 `chkPath` 之 `file`:連 `nul.txt` 等寫得出之名稱亦拒收(既有案釘住).
  - 其他平台:只用 `wellFormed`.檔名以 `\.` 結尾者為 `chkTar` 所拒,而多筆時檔名另加 `_name` 寫得出,故不於此處拒收(單筆者由下項之狀態檢測拒收).
  - 訊息:沿用 wsemi 之文字(V19),孤立代理碼元為 `invalid fpOut: must not contain a lone surrogate`,其餘為 `invalid fpOut: must be a file path`.檔名含 Windows 不接受之字元者已由前一步之 `winName` 拒收(`must not contain a name with control characters or <>:"|?*`).
- **依目前之狀態寫不出者,於寫檔前先拒**(`writeVtk` 之 `chkTar` 迴圈,2027-01-01 起):上層資料夾不存在或為檔案、輸出檔為連結、Windows 之唯讀檔.不先檢測者於開檔或取代時才失敗,其時已寫完整份暫存檔,多筆時前面各檔亦已寫出.
  - 排於全部 mne 通過之後:此類不合只在原本開檔後才失敗者發生,排於最後即不改變原已被拒收者之訊息.
  - 參數名:單筆或上層資料夾不合者為 `fpOut`(多筆之各輸出檔同一上層資料夾,其不合為 fpOut 之誤),其餘為 `mnes[i].name`.
  - `Error` 帶 `code`,與不檢測而寫入時所得者同(上層為檔案者例外:`ENOTDIR`,寫入時 Windows 得 `ENOENT`).
  - 上層資料夾以跟進連結判定(`fsIsFolder(…, { followLink: true })`):指向資料夾之連結可用,懸空者拒收.
  - 檢測後至寫入之間狀態改變者,仍由 R-VTK-07 之寫檔函數拒收.
- **已知限制**:POSIX 上檔名以 `\.` 或 `\..` 結尾之單筆輸出,因 wsemi 把反斜線視為分隔字元而拒收(`invalid fpOut: must be a file path`);多筆者檔名另加 `_name` 而寫得出.以 `path.posix` 替身與讀碼得知,未於 POSIX 實機驗證.
- **盤點指令**:`Grep "path\.resolve\(" src` 命中 2 列(`writeVtk` 之 `fpAbs`、`getFpMulti` 對已為絕對之路徑);`Grep "chkPath\(" src` 命中 4 列(`chkName` 1、`writeVtk` 2、`chkFpWrite` 1);`Grep "fsChkFileTargetCore\(" src` 命中 1 列(`chkTar`);`Grep "chkTar\(" src` 命中 2 列(`chkFpWrite`、`writeVtk`).
- **測試**:write 之 fpOut: invalid target is rejected before any file is created;unit-write-input 之 the working folder: a relative fpOut is the one of the call(子行程)、an existing folder reached through a missing folder、a lone surrogate in fpOut、a path segment of blanks only、on Windows, a file name with a character that is not allowed there, a device path and a pipe、order of the checks of fpOut、an output file that cannot be written as things are(上層不存在或為檔案、上層為連結、輸出檔為連結、唯讀、次序);unit-fileOut 之 chkFpWrite(含與改名函數本身逐一核對)、chkTar.

## R-VTK-07 整檔取代(不留半檔)

- **規則**:`writeVtkCore(title, data, fpAbs)` 以串流寫入同資料夾(同磁碟)之暫存檔,檔名由 wsemi `genTmpFilePath('tmp', { fd, prefix: '<輸出檔名>.' })` 產生(前綴過長即截短,故輸出檔名達 255 字元亦寫得出;2026-12-24 前為「輸出檔名＋隨機碼」相接,219 字元起即開檔失敗);寫入階段之同步拋錯以 try/catch 接住,走同一條清理路徑(結束串流、等關閉、刪暫存檔、重拋該錯誤),`bdw.end()` 之 close 後才 `fsRenameFileSafe(tmp, fpAbs, { overwrite: true })`(暫存與取代用同一解析後路徑,fpOut 含 `..` 時不致以未解析路徑多建中間資料夾);串流失敗(`pm` reject)或 rename 失敗皆 `fsDeleteFileSafe(tmp)` 後原樣 throw 其錯誤。是否失敗以旗標 `bErr` 記,不以錯誤值判定(拋出之值可為 `null`、`undefined`,以值判定會把寫了一半之檔當成完成而取代目標)。文字每累積 `CHUNK`(1 MB)為一段才 `write` 一次(逐行寫入時每行各留一筆待寫紀錄)。文字恰於滿一段處結束時不得再寫(`bdw.write('')` 會使檔尾多一空行)。保留串流(不改為先組完整字串再 `fsWriteTextAtomic`):全樣本為 58 MB,更大網格會超過 V8 字串長度上限。
- **背壓**(`put`,2026-12-31 起):每段寫入之前先 `await bdw.drain()`:待寫之量達串流之緩衝上限(`writableHighWaterMark`)者等其全部寫出,未達者立即落定.故待寫之量至多為該上限加一段(一段為 1,048,576 字元加至多一行;最後一段亦先等)。上限為 Node 之預設值(依版本與平台為 16 KB 或 64 KB);應用程式以 `stream.setDefaultHighWaterMark` 調高者隨之增加:以慢寫入之替身實測(20 萬節點、全文 9.0 MB),上限為預設值、1、4、8 MB 者,待寫之量最多 1.0、1.0、4.0、8.0 MB.本套件不另設上限,依應用程式所設者。
  - 等候置於寫入之前而非之後:寫入後即等候者(`if (!bdw.write(…)) { await bdw.drain() }`),組成文字與寫出不能同時進行,磁碟較慢時耗時為兩者相加。實測每 1 MB 延後 10、60 毫秒之替身(10 萬節點),寫入後等候者為改前之 1.25、1.15 倍,寫入前等候者(現行)為 0.97、0.98 倍;本機磁碟 10、20、60 萬節點為 0.95、0.99、0.83 倍(皆為新舊交錯執行之中位數)。
  - `drain()` 之後仍 `await nextTurn()`(`setImmediate`),不可刪,兩個理由各有案釘住:①`write` 回 `true`(待寫量未達串流之上限)時 `drain()` 立即落定而不讓出,此上限由 wsemi 與 Node 決定,不在本套件;實測把上限調為 1 GB(20 萬節點),不讓出者計時器最久 229～296 毫秒得不到執行且待寫量累積至整份輸出(18.8 MB),讓出者 27～43 毫秒、2.0 MB(各三次)。②串流失敗時 `drain()` 先落定、`create` 之 Promise 後拒絕(實測差一個微任務),其後 `write` 不動作而回 `true`、`drain()` 立即落定:不讓出者看不到失敗,會多組成一段。
  - 先併成一段文字並放開各行,才等候前一段:等候期間仍留著逐行字串(每段上萬個)者,60 萬節點之行程記憶體增量為 157～165 MB(3 次,中位數 160),先併者 133～145 MB(10 次,中位數 144),改前為 120～151 MB(7 次,中位數 137)。此為記憶體之差別,寫出之內容相同,測試不釘。
  - 串流失敗即離開寫入迴圈(`bFail`,由 `create` 之 Promise 之拒絕設定),不再組成其餘內容;失敗當時已組成之下一段(至多一段)除外。離開後走同一條清理路徑,拋出之值為 `create` 之 Promise 之拒絕值。
- **限制**:fpOut 為連結(符號連結、junction)或特殊項目時無法取代,於寫檔前即 reject(R-VTK-06;檢測後才變成連結者由 wsemi `fsRenameFileSafe` 拒收;舊版會穿過連結寫入其指向之檔;本機以 junction 實測〔目標為資料夾之 junction 與懸空 junction 皆 reject、連結不動、無暫存檔〕,符號連結〔指向檔案〕因本機無建立權限未實測);多筆時各檔各自取代,I/O 失敗時先前已完成之檔保留(各檔皆完整);暫存檔刪除失敗(占用)時殘留不另報;目標檔之既有 ACL、硬連結關係不保留(新檔取代目錄項)。
- **測試**:writing is all-or-nothing per file(成功無暫存檔、獨占鎖目標〔僅 Windows〕、junction 目標與懸空 junction 目標、寫入階段同步拋錯〔拋出值為 Error、null、undefined,各於第 1、2、末段;串流已關閉、舊檔不變、其後可再寫〕、分段寫入〔段數與每段後之讓出;段之界線:恰滿 1 MB、差 1 字元、全文恰為 1 MB〕、長檔名〔219、255 字元、中文 253 位元組〕、串流中途注入失敗〔須 reject 為注入之原因〕〔以替換 `fs.createWriteStream` 注入,不依賴磁碟寫滿〕、失敗後可再寫、驗證失敗不動既有目標);unit-write-input 之 a failed write rejects with an Error that has a code(含多段之檔遇資料夾不存在時無未處理之拒絕);unit-write-stream(以替換串流之 `fs` 與 `highWaterMark` 重現:扣住每次寫入 50 輪事件圈時待寫之量不累積、以 `stream.setDefaultHighWaterMark` 調高上限者至多為該上限加一段、串流從不要求等候時仍讓出、第 1 段／第 2 段／最後一次寫入得 `ENOSPC`、關閉得 `EIO`、開檔得 `EMFILE` 與真實之 `ENOENT`,各驗目標檔、暫存檔、`code`、未處理之拒絕與有無組成其餘內容)。
- **盤點指令**(以錯誤值判定成敗者):`Grep "if \((err|e|r\.error)" src` 命中 1 列(`fsRenameFileSafe` 之 `r.error`;該函數之 `error` 恆為真值,無虞)。

## R-VTK-08 錯誤訊息

- 拋出之值一律為 `Error`:wsemi 之 fs 系函數引數無效時之 `error` 為字串,`writeVtkCore` 取代目標之站點轉為同訊息之 `Error`;已為 `Error` 者原樣拋出(保留 `code` 與訊息).不用 `chkFsResult`:它一律以呼叫端給定之訊息另建 `Error`,會把既有之 `operation failed (code EPERM)` 等訊息換掉,且判讀字串之原因須改讀 `reason`.寫法同 w-mesh-tecplot.
- 檢測失敗以 `Error` reject,訊息只含參數名(如 `mnes[1].nodes[3].x`)、索引與種類,不含輸入值(K9),格式依 V19;有範圍者訊息寫出範圍.
- I/O 失敗時 reject wsemi fs 系函數所回報之錯誤:帶 `code` 之 `Error`(如 `ENOSPC`、`EPERM`),訊息不帶路徑.輸入資料之存取器所拋之值原樣 reject(使用端自己之值,可非 `Error`).
- **盤點指令**:`Grep "is not an effective" src` 應為 0 列;`Grep "throw (err|r\.error)" src` 命中 3 列(`writeVtkCore` 之 `throw err`:`create` 之 Promise 之拒絕值〔wsemi 1.9.132 起恆為 `Error`〕或寫入階段同步拋出之值;`throw r.error instanceof Error ? …`;`writeVtk` 之 `throw err`:狀態檢測所建之 `Error`,帶 `code`).
- **測試**:各檢測案皆斷言訊息全文;I/O 之型別與 `code` 見 unit-write-input 之 a failed write rejects with an Error that has a code、unit-write-stream 之 what replacing the target reports is always given as an Error.

## R-VTK-09 readVtk

- **規則**:尚未實作,不得假裝成功:`readVtk(fpDat, name, fpOut)` 任何輸入皆 reject `Error('readVtk is not implemented')`,不讀檔、不 `console.log`。實作 readVtk 時再改本條(須先補特性測試並釘住 writeVtk 之輸出可被讀回)。
- **測試**:`test/read.test.mjs`(不輸出一案攔截 console 之 log、info、warn、error 與直接寫 stdout、stderr,並以對照證明六者皆攔得到)。

## R-VTK-10 合法輸入之寫出位元組逐位不變

- **規則**:標頭 `# vtk DataFile Version 4.2`、名稱列、`ASCII`、`DATASET UNSTRUCTURED_GRID`、`POINTS <nd> float`、座標行(`String(number)` 以空白連接)、`CELLS <ne> <9*ne>`、各 cell 行(`8 ` 加 8 個 0 開頭編號)、`CELL_TYPES <ne>` 加 `12`、`POINT_DATA <nd>`、`SCALARS mat int 1`、`LOOKUP_TABLE default`、各 mat、`SCALARS type int 1`、`LOOKUP_TABLE default`、各 type;行尾 `\n`,檔尾有 `\n`。
- **oracle**:`_mesh/mne.json`(630972 node、516319 ele)經 `writeVtk({ ...m, name: 'mesh' }, fp)` 須與 `_mesh/mesh.vtk`(58392530 位元組)逐位相同;`_mesh/` 不入版控,無樣本時該案略過。小樣本(前 24 個 node、前 5 個 ele)內嵌於測試,其預期各行取自 mesh.vtk,骨架依格式逐行組成而與被測碼無關。
- **測試**:`test/write.test.mjs` 之 characterization 與 real sample。

## R-VTK-11 呼叫當下完成檢測與複製

- **規則**:`writeVtk` 自進入至第一個 `await`(`pmSeries`)之間為同步:fpOut 轉為絕對路徑、全部檢測、各 mne 之副本(`chkMne` 回傳:座標 `Float64Array`,mat、type `Int32Array`,節點編號 `Uint32Array`〔已減 1〕)皆於此完成;呼叫端之每個值只讀取一次,檢測之值即寫出之值;寫檔階段(`genLines`、`writeVtkCore`)只用副本.
- **why**:寫檔期間會讓出事件圈,若於寫出時再讀原物件,呼叫端於其間之改動即未經檢測而寫入檔案,相對路徑亦會隨工作目錄改變而寫到別處.
- **判準**:新增之輸入欄位須於 `chkMne`(或 `writeVtk` 之檢測迴圈)讀取一次並存入副本;檢測迴圈內不得有 `await`;寫檔階段不得取用 `mnes`、`mne`.
- **盤點指令**:`Grep "await " src/WMeshVtk.mjs` 命中 9 列(`writeVtkCore` 內 7 列〔含註解 1 列〕與 `writeVtk` 之 `pmSeries` 及其回呼各 1 列).
- **測試**:unit-write-input 之 the input is checked and copied when writeVtk is called(各種改動 × 呼叫後立即、寫第一檔期間)與 every value is read once.

## 測試對應與執行

| 項 | 內容 |
|---|---|
| 全套指令 | `npm test`(mocha `--parallel`,`test/*.test.mjs`,逾時 180 秒;含全樣本案,約 15 秒) |
| 改動範圍 → 測試檔 | `src/WMeshVtk.mjs` 任何改動 → `test/write.test.mjs`、`test/unit-write-input.test.mjs`、`test/unit-write-stream.test.mjs` 與 `test/read.test.mjs`;`src/_fileOut.mjs` → 另加 `test/unit-fileOut.test.mjs`(皆為單元層,無 e2e、無瀏覽器、無對外連線;`test/tools/writeThenChdir.mjs` 為 unit-write-input 所起之子行程) |
| 平台相依案 | 獨占鎖目標案僅 Windows(且先驗證獨占開檔確使改名失敗,否則略過);「大小寫相異之檔名互異」案僅非 Windows 且非 macOS(Windows 環境為 pending 1 案);「大小寫相異之檔名相撞」案僅 Windows 與 macOS;另有一案以替換 `process.platform`(`win32`、`darwin`)驗證判定依平台而與主機無關(重複判定先於寫檔,不寫出檔案) |
| 測試暫存 | `test/_tmp/<案名>/`(write、unit-fileOut、unit-write-input、unit-write-stream;測試自建自刪,不入版控) |
