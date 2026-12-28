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
> **Link:** [[dev source code](https://github.com/yuda-lyu/w-mesh-vtk/blob/master/g-read.mjs)]
```alias
尚待開發
```
`readVtk` is not implemented yet: it always rejects with `Error('readVtk is not implemented')`.

#### Example for write:
> **Link:** [[dev source code](https://github.com/yuda-lyu/w-mesh-vtk/blob/master/g-write.mjs)]
```alias
import fs from 'fs'
import wmv from './src/WMeshVtk.mjs'

let fpIn = './_mesh/mne.json'
let fpOut = './_mesh/mesh.vtk'
let name = 'mesh'

console.log('reading...')
let j = fs.readFileSync(fpIn, 'utf8')
let m = JSON.parse(j)
m = {
    ...m,
    name,
}
// console.log('m', m)

console.log('writing...')
wmv.writeVtk(m, fpOut)
    .then((r) => {
        console.log('finish.')
    })
    .catch((err) => {
        console.log(err)
    })
```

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

## Breaking changes
### Later than 1.0.93

* **Several meshes written to an `fpOut` without an extension are now named `<name>_<mesh name>`, without a dot at the end.** Since wsemi 1.9.127 the old name (`mesh_a.`) always failed on Windows; on other systems it was written with the dot. *What to do*: on Linux or macOS, look for the files under the name without the dot.
* On Windows, an `fpOut` with a name in its path that ends with a dot or a space, or that is a reserved name without an extension such as `nul` (`nul.txt` is accepted), is refused before anything is written, with `invalid fpOut: must not contain a name that is reserved on Windows or ends with a dot or space`. Before, it failed only after a whole temporary file had been written.
* An `fpOut` of blanks only is refused with `invalid fpOut: must be a non-blank string`.

### Earlier
Valid input made of numbers is written byte for byte as before (the full sample mesh of 630972 nodes and 516319 elements is checked against its reference `.vtk`); numeric strings are now written as the numbers they denote (for example `' 12 '` as `12`). Invalid input that used to be written silently, or to fail half way, is now rejected before any file is created.

* `writeVtk` validates everything before opening any file (all meshes of an array, then the output path). An invalid input rejects with an `Error` whose message holds only the parameter name, the index and the kind (never the value), for example `invalid mnes[0].nodes[3].x: must be a valid number` (the three existing messages `mnes is not an effective object or array`, `nodes is not an effective array` and `eles is not an effective array` are unchanged):
  * `x`, `y`, `z` of every node must be a valid number (a number, or a decimal numeric string, which is written as the number it denotes). `null`, `NaN`, `Infinity`, non-numeric strings, booleans, objects and a missing key are rejected. Before, `null` made the field disappear from the line and a missing key was written as `0`.
  * `mat` and `type` of a node are written as `0` when missing; when given they must be integers (`null`, `NaN`, fractions, non-numeric strings are rejected).
  * `nodes` of every element must be an array of exactly 8 node numbers, each an integer from 1 to the number of nodes. Before, a missing `nodes` was written as `8 ` and reported as success.
  * `name`: a missing, empty or non-string `name` now falls back to the 1-based index of the mesh (before, `invalid name` was thrown although the fallback had been computed). With one mesh, `name` is only written to the header line and must not contain control characters (a line break would corrupt the header). With several meshes, `name` becomes part of the output file name (`<fpOut name>_<name>.<ext>`) and must be a single file name (no path separators, `.`/`..`, control characters or `<>:"|?*`, no trailing dot or space, no Windows reserved device name), so a name such as `../x` can no longer write outside the output folder (a name with a NUL character is reported as `invalid mnes[1].name: must not contain a NUL character`); two meshes may not resolve to the same output file (names that differ only by case count as the same on Windows and macOS), nor to an existing folder.
  * `fpOut` must be a non-empty string that is not an existing folder and does not end with a path separator.
* Each file is replaced as a whole: it is written to a temporary file in the same folder (its name starts with the target name, cut when it is too long, and ends with `.tmp`), which replaces the target only after it has been written completely and closed. On any failure the temporary file is removed and the previous target is left as it was, so no half-written file remains. A target that is a link (symbolic link, junction) cannot be replaced and is rejected (before, the write went through the link). With several meshes each file is replaced on its own.
* `readVtk` (not implemented) now rejects with `Error('readVtk is not implemented')`; before, it printed a message to the console and resolved `null`.
* The `Promise` of `writeVtk` still resolves `undefined`; I/O failures still reject with the error text of the file-system helpers.

## Documentation
To view documentation or get support, visit [docs](https://yuda-lyu.github.io/w-mesh-vtk/global.html).
