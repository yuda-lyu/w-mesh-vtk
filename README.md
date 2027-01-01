# w-mesh-vtk
A tool for Vtk data.

![language](https://img.shields.io/badge/language-JavaScript-orange.svg) 
[![npm version](http://img.shields.io/npm/v/w-mesh-vtk.svg?style=flat)](https://npmjs.org/package/w-mesh-vtk) 
[![license](https://img.shields.io/npm/l/w-mesh-vtk.svg?style=flat)](https://npmjs.org/package/w-mesh-vtk) 
[![npm download](https://img.shields.io/npm/dt/w-mesh-vtk.svg)](https://npmjs.org/package/w-mesh-vtk) 
[![npm download](https://img.shields.io/npm/dm/w-mesh-vtk.svg)](https://npmjs.org/package/w-mesh-vtk) 
[![jsdelivr download](https://img.shields.io/jsdelivr/npm/hm/w-mesh-vtk.svg)](https://www.jsdelivr.com/package/npm/w-mesh-vtk)

## 定位

將六面體網格資料輸出為VTK ASCII檔之工具

## 何時用 / 不適用

- 適用:把自有之六面體網格(節點座標與 8 節點元素)寫成 VTK 之 ASCII 檔(`UNSTRUCTURED_GRID`,附 `mat`、`type` 兩純量)
- 適用:多個網格一次輸出,各寫一檔
- 適用:輸入有缺漏或無效時,要在建立任何檔案之前拒收
- 不適用:讀取 VTK 檔(`readVtk` 尚未實作,一律 reject)
- 不適用:八節點六面體以外之元素型別
- 不適用:Tecplot 格式之輸出,請用 w-mesh-tecplot

## API 一覽
<!-- wpt:api:start -->

| 名稱 | 參數 | 說明 |
| --- | --- | --- |
| WMeshVtk.readVtk | fpDat, [name], [fpOut] | 讀取Vtk的ASCII檔(尚待開發) |
| WMeshVtk.writeVtk | mnes, fpOut | 輸出數據至Vtk檔案 |

<!-- wpt:api:end -->

## Installation

### Using npm(ES6 module):
```alias
npm i w-mesh-vtk
```

#### Example for read:
> **Link:** [[dev source code](https://github.com/yuda-lyu/w-mesh-vtk/blob/master/g.read.mjs)]
```alias
尚待開發
```
`readVtk` is not implemented yet: it always rejects with `Error('readVtk is not implemented')`.

#### Example for write:
> **Link:** [[dev source code](https://github.com/yuda-lyu/w-mesh-vtk/blob/master/g.write.mjs)]
```alias
import wmv from 'w-mesh-vtk'

//one hexahedron whose lower corner is at (x0, 0, 0): 8 nodes, and 1 element made of their numbers (from 1)
let genMesh = (name, x0) => {
    let nodes = [
        { x: x0, y: 0, z: 0, mat: 1 },
        { x: x0 + 1, y: 0, z: 0, mat: 1 },
        { x: x0 + 1, y: 1, z: 0, mat: 1 },
        { x: x0, y: 1, z: 0, mat: 1 },
        { x: x0, y: 0, z: 1, mat: 1 },
        { x: x0 + 1, y: 0, z: 1, mat: 1 },
        { x: x0 + 1, y: 1, z: 1, mat: 1 },
        { x: x0, y: 1, z: 1, mat: 1 },
    ]
    let eles = [{ nodes: [1, 2, 3, 4, 5, 6, 7, 8] }]
    return { name, nodes, eles }
}

//two meshes in one call: each one is written to its own file
console.log('writing...')
wmv.writeVtk([genMesh('a', 0), genMesh('b', 10)], './mesh.vtk')
    .then(() => {
        console.log('finish: mesh_a.vtk, mesh_b.vtk')
    })
    .catch((err) => {
        console.log(err)
    })
```
Save it as an `.mjs` file in the folder where the package is installed and run it with `node`.

## 用法

寫出單一元素之網格:

```js
import fs from 'fs'
import wmv from 'w-mesh-vtk'

async function test() {

    //8個節點與1個六面體元素(節點編號由1起算)
    let nodes = [
        [0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0],
        [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1],
    ].map(([x, y, z]) => ({ x, y, z, mat: 1 }))
    let eles = [{ nodes: [1, 2, 3, 4, 5, 6, 7, 8] }]

    fs.mkdirSync('./demo', { recursive: true })
    await wmv.writeVtk({ name: 'cube', nodes, eles }, './demo/mesh.vtk')
    console.log(fs.readFileSync('./demo/mesh.vtk', 'utf8').split('\n').slice(0, 6).join('\n'))

}
test()
    .catch((err) => {
        console.log(err)
    })
```

- 呼叫當下即完成全部檢測並複製輸入資料,其後再改動 `nodes`、`eles` 或改變工作目錄,不影響寫出之內容與位置.
- 輸入無效時 reject `Error`,不建立任何檔案;訊息指出參數名與索引,不含輸入值.各項規則見〈Documentation〉之 `writeVtk`.
- 檔案寫不出時 reject 帶 `code` 之 `Error`(如資料夾不存在為 `ENOENT`,目標被占用為 `EPERM`),訊息不含路徑;原有之目標檔維持原狀.

## 已知限制

- 記憶體:除使用端自有之 `nodes`、`eles` 外,寫出時另存一份數值副本(每個節點與每個元素各 32 位元組);輸出文字每滿約 1 MB 為一段寫入,等待寫出之文字達串流之緩衝上限時先等其寫出,故磁碟再慢,等待寫出之文字至多為該上限加一段.該上限為 Node 之預設值(依版本與平台為 16 KB 或 64 KB);應用程式以 `stream.setDefaultHighWaterMark` 調高者隨之增加(以緩慢之磁碟量測,調為 4 MB 時最多 4 MB,8 MB 時最多 8 MB).於 Windows 11、Node 26 之量測(寫入本機磁碟,3～14 次之中位數;因垃圾回收之時機,各次可相差約兩成):

  | 節點數 | 元素數 | 輸出檔 | 寫出所增加之記憶體 | 行程記憶體最高值 |
  | --- | --- | --- | --- | --- |
  | 50,000 | 43,659 | 4.3 MB | 39 MB | 138 MB |
  | 100,000 | 92,169 | 8.9 MB | 77 MB | 188 MB |
  | 200,000 | 189,189 | 18.8 MB | 92 MB | 243 MB |
  | 600,000 | 577,269 | 58.7 MB | 144 MB | 403 MB |

- 精度:檔案宣告座標為 `float`(32 位元浮點).寫出之文字為輸入值(雙精度)之全部位數,讀取端以 32 位元儲存者,約第 8 位有效數字起會捨入.
- 標題:`name` 寫入檔案第 2 行;該行連同換行至多 256,故超過 255 個 UTF-8 位元組者只寫入前段,輸出檔名不受影響.
- 多個網格一次輸出時各檔各自取代:寫出期間其中一檔失敗(如磁碟已滿、檔案被占用)即停止並 reject,先前已寫完之檔保留.開始前即可知寫不出者(資料夾不存在、輸出檔為連結、Windows 上為唯讀)於寫第一檔之前 reject.
- `fpOut` 之任一段不得為純空白(如 `out/ /a.vtk`、`./ `),各平台皆然,訊息 `invalid fpOut: must not contain a blank path segment`.
- 輸出檔不得為連結(符號連結、junction):寫出採整檔取代,無法保留連結.資料夾為連結者照寫.
- 輸出檔是否同名之判定,於 Windows 以實際建檔核對:會互相覆蓋者全數拒收,另有少數只差大小寫而 Windows 視為不同檔之名稱(如 `Ǆ` 與 `ǅ`,以及較新之 Unicode 文字)也會拒收.macOS 依其檔案系統之規則(不分大小寫與 Unicode 正規化形式)判定,尚未於實機核對.

## Breaking changes
### Later than 1.0.96

The content of the files is the same as before, byte for byte. What changes is when and how an `fpOut` that cannot be written is rejected:

* An output file that cannot be written as things are is rejected before any file is created, after all other checks, with an `Error` that has a `code`. With several meshes, the files of the meshes before it are no longer written either; the last two messages then name the mesh, for example `invalid mnes[1].name: must not be read-only`. Before, these failed only after a file had been opened or a whole temporary file had been written. *What to do*: change the code that compares the old messages.

  | The output file | Now | `code` | Before |
  | --- | --- | --- | --- |
  | its folder does not exist | `invalid fpOut: must be in an existing folder` | `ENOENT` | `operation failed (code ENOENT)`, same code |
  | its folder is a file | `invalid fpOut: must be in an existing folder` | `ENOTDIR` | `operation failed (code ENOENT)`, code `ENOENT` |
  | is a link (symbolic link, junction) | `invalid fpOut: must be a file or not exist` | `EINVAL` | `invalid fpNew: must be a file or not exist`, same code |
  | is read-only (Windows) | `invalid fpOut: must not be read-only` | `EPERM` | `operation failed (code EPERM)`, same code |

### Later than 1.0.95

* An `fpOut` with a lone surrogate in any part of its path is rejected with `invalid fpOut: must not contain a lone surrogate` before any file is created. Before, with a wsemi older than 1.9.132, the file was written under another name, with U+FFFD in place of that character. *What to do*: remove it, for example with `fpOut.toWellFormed()`.
* On Windows, an `fpOut` whose file name holds a control character or one of `<>:"|?*` is rejected with `invalid fpOut: must not contain a name with control characters or <>:"|?*`, and one that is a device path, a named pipe or the root of a network share with `invalid fpOut: must be a file path`, before any file is created. (With a wsemi older than 1.9.134 the message is `invalid fpOut: must be a file path` for both.) Such an `fpOut` could not be written before either, but the message depended on the version of wsemi (`invalid fp: must be a file path`, `invalid fpNew: must be a file path` or `operation failed (code ENOENT)`), and for a file name it came only after a whole temporary file had been written. *What to do*: change the code that compares those messages or reads `err.code`; use a file name without these characters.
* When a file cannot be written, the promise always rejects with an `Error`. Before, some failures rejected with a plain string, for example `invalid fpNew: must be a file path`. *What to do*: read `err.message` instead of comparing `err` with a string.

### Later than 1.0.94

* Three messages have a new text and now name the parameter. *What to do*: change the code that compares them.
  * `mnes is not an effective object or array` is now `invalid mnes: must be a non-empty object or array`
  * `nodes is not an effective array` is now `invalid mnes[0].nodes: must be a non-empty array`
  * `eles is not an effective array` is now `invalid mnes[0].eles: must be a non-empty array`
* An array whose only item is invalid is reported at that item, for example `invalid mnes[0].nodes[0].x: must be a valid number` for `nodes: [null]`. Before, the array itself was reported.
* Numbers that the types declared in the file cannot hold are rejected: a coordinate beyond ±3.4028234663852886e+38 (`float`), a `mat` or `type` outside -2147483648 to 2147483647 (`int`). Before, they were written as given. *What to do*: give such values in a larger unit, or number the materials from a smaller base.
* With one mesh, a `name` with a lone surrogate is rejected with `invalid mnes[0].name: must be a well-formed string without lone surrogates`. Before, that character was written as U+FFFD. *What to do*: remove it, for example with `name.toWellFormed()`.
* A `name` longer than 255 UTF-8 bytes is cut in the title line (line 2 of the file). The name of the output file is not changed. *What to do*: nothing, unless the full name is read back from that line.
* An output file name longer than 255 characters (Windows) or 255 UTF-8 bytes (other systems) is rejected before any file is written, and the message says which mesh it is. Before, it failed while writing, after the files of the meshes before it had been written. *What to do*: shorten `fpOut` or the mesh name.
* The input is checked and copied when `writeVtk` is called. Before, a change made to `nodes` or `eles` before the promise was settled could be written to the file without being checked, and a relative `fpOut` followed a later change of the working directory. *What to do*: make every change before the call.
* The check for two meshes that give the same output file follows the file system more closely:
  * On Windows, names that differ only by case are now also found when they hold a Greek word that ends with `Σ`; before, the later file replaced the earlier one. Names such as `ß` and `ẞ`, which Windows keeps apart, are accepted.
  * On macOS, names that differ only by their Unicode normalization form are rejected.
  * *What to do*: give the meshes names that differ by more than case or normalization form.
* On Linux and macOS, a backslash in the file name of `fpOut` is part of the name when several meshes are written. Before, it was taken as a folder separator and the files went to another folder. *What to do*: use `/` as the separator there.

### Later than 1.0.93

* **Several meshes written to an `fpOut` without an extension are now named `<name>_<mesh name>`, without a dot at the end.** Since wsemi 1.9.127 the old name (`mesh_a.`) always failed on Windows; on other systems it was written with the dot. *What to do*: on Linux or macOS, look for the files under the name without the dot.
* On Windows, an `fpOut` with a name in its path that ends with a dot or a space, or that is a reserved name without an extension such as `nul` (`nul.txt` is accepted), is refused before anything is written, with `invalid fpOut: must not contain a name that is reserved on Windows or ends with a dot or space`. Before, it failed only after a whole temporary file had been written.
* An `fpOut` of blanks only is refused with `invalid fpOut: must be a non-blank string`, and one in which any part of the path is blanks only, such as `out/ /a.vtk` or `./ `, with `invalid fpOut: must not contain a blank path segment`, on every system. *What to do*: remove the blank part; an empty part (`out//a.vtk`) and a name that only starts with a blank are accepted.

### Earlier
Valid input made of numbers is written byte for byte as before (the full sample mesh of 630972 nodes and 516319 elements is checked against its reference `.vtk`); numeric strings are now written as the numbers they denote (for example `' 12 '` as `12`). Invalid input that used to be written silently, or to fail half way, is now rejected before any file is created.

* `writeVtk` validates everything before opening any file (the output path, then every mesh of an array). An invalid input rejects with an `Error` whose message holds only the parameter name, the index and the kind (never the value), for example `invalid mnes[0].nodes[3].x: must be a valid number` (the messages for `mnes`, `nodes` and `eles` that are not an object or an array got this form later, see above):
  * `x`, `y`, `z` of every node must be a valid number (a number, or a decimal numeric string, which is written as the number it denotes). `null`, `NaN`, `Infinity`, non-numeric strings, booleans, objects and a missing key are rejected. Before, `null` made the field disappear from the line and a missing key was written as `0`.
  * `mat` and `type` of a node are written as `0` when missing; when given they must be integers (`null`, `NaN`, fractions, non-numeric strings are rejected).
  * `nodes` of every element must be an array of exactly 8 node numbers, each an integer from 1 to the number of nodes. Before, a missing `nodes` was written as `8 ` and reported as success.
  * `name`: a missing, empty or non-string `name` now falls back to the 1-based index of the mesh (before, `invalid name` was thrown although the fallback had been computed). With one mesh, `name` is only written to the header line and must not contain control characters (a line break would corrupt the header). With several meshes, `name` becomes part of the output file name (`<fpOut name>_<name>.<ext>`) and must be a single file name (no path separators, `.`/`..`, control characters or `<>:"|?*`, no trailing dot or space, no Windows reserved device name), so a name such as `../x` can no longer write outside the output folder (a name with a NUL character is reported as `invalid mnes[1].name: must not contain a NUL character`); two meshes may not resolve to the same output file (names that differ only by case count as the same on Windows and macOS), nor to an existing folder.
  * `fpOut` must be a non-empty string that is not an existing folder and does not end with a path separator.
* Each file is replaced as a whole: it is written to a temporary file in the same folder (its name starts with the target name and ends with `.tmp`; the target name is cut when it is too long, and left out when it has one of `<>:"|?*` or a backslash), which replaces the target only after it has been written completely and closed. On any failure the temporary file is removed and the previous target is left as it was, so no half-written file remains. A target that is a link (symbolic link, junction) cannot be replaced and is rejected (before, the write went through the link). With several meshes each file is replaced on its own.
* `readVtk` (not implemented) now rejects with `Error('readVtk is not implemented')`; before, it printed a message to the console and resolved `null`.
* The `Promise` of `writeVtk` still resolves `undefined`; when a file cannot be written it rejects with what the file-system helpers of wsemi report, now an `Error`, with a `code` when it comes from the file system (see 〈用法〉), in older versions its text only.

## Documentation
To view documentation or get support, visit [docs](https://yuda-lyu.github.io/w-mesh-vtk/global.html).
