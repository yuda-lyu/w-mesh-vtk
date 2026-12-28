import path from 'path'
import get from 'lodash-es/get.js'
import each from 'lodash-es/each.js'
import map from 'lodash-es/map.js'
import size from 'lodash-es/size.js'
import join from 'lodash-es/join.js'
import isestr from 'wsemi/src/isestr.mjs'
import iseobj from 'wsemi/src/iseobj.mjs'
import isearr from 'wsemi/src/isearr.mjs'
import isarr from 'wsemi/src/isarr.mjs'
import isenum from 'wsemi/src/isenum.mjs'
import iseint from 'wsemi/src/iseint.mjs'
import chkPath from 'wsemi/src/chkPath.mjs'
import cstr from 'wsemi/src/cstr.mjs'
import genTmpFilePath from 'wsemi/src/genTmpFilePath.mjs'
import pmSeries from 'wsemi/src/pmSeries.mjs'
import getPathParent from 'wsemi/src/getPathParent.mjs'
import getFileTrueName from 'wsemi/src/getFileTrueName.mjs'
import getFileNameExt from 'wsemi/src/getFileNameExt.mjs'
import fsIsFolder from 'wsemi/src/fsIsFolder.mjs'
import fsRenameFileSafe from 'wsemi/src/fsRenameFileSafe.mjs'
import fsDeleteFileSafe from 'wsemi/src/fsDeleteFileSafe.mjs'
import fsBuildWriteStreamText from 'wsemi/src/fsBuildWriteStreamText.mjs'


//每個元素(cell)使用之節點數, 元素型態12為6面體(VTK_HEXAHEDRON)
let NODES_PER_ELE = 8

//標頭名稱不得含之控制字元(換行會使名稱溢出標頭列而破壞檔案格式)
let RE_CTRL = /[\x00-\x1f]/ // eslint-disable-line no-control-regex


/**
 * 讀取Vtk的ASCII檔(尚待開發)
 *
 * 本函數尚未實作，不讀檔、不輸出至console，一律reject Error('readVtk is not implemented')，不以resolve(null)假裝讀取成功
 *
 * @param {String} fpDat 輸入檔案位置字串(尚待開發，目前不使用)
 * @param {String} [name] 輸入名稱字串(尚待開發，目前不使用)
 * @param {String} [fpOut] 輸入輸出檔案位置字串(尚待開發，目前不使用)
 * @return {Promise} 回傳Promise，一律reject Error('readVtk is not implemented')
 * @example
 *
 * wmv.readVtk('{path of file}')
 *     .catch((err) => {
 *         console.log(err.message)
 *         // => readVtk is not implemented
 *     })
 *
 */
async function readVtk(fpDat, name, fpOut) {

    throw new Error('readVtk is not implemented')

}


//檢測名稱(i為mnes之索引, n為mnes之個數): 輸入多筆時名稱用於輸出檔名須為單一檔名, 單筆時名稱只寫入標頭須為單行
function chkName(name, i, n) {
    let nm = `mnes[${i}].name`
    if (n > 1) {
        let msg = chkPath(name, nm, { segment: true })
        if (msg !== '') {
            throw new Error(msg)
        }
    }
    else if (RE_CTRL.test(name)) {
        throw new Error(`invalid ${nm}: must be a single-line string without control characters`)
    }
}


//檢測單一mne之nodes與eles內容(於開檔前, 無效即throw, 訊息只帶索引與種類, 不回顯輸入值)
function chkMne(mne, i) {
    let nm = `mnes[${i}]`

    //nodes
    let nodes = get(mne, 'nodes', [])
    if (!isearr(nodes)) {
        throw new Error(`nodes is not an effective array`)
    }

    //eles
    let eles = get(mne, 'eles', [])
    if (!isearr(eles)) {
        throw new Error(`eles is not an effective array`)
    }

    //nd, ne
    let nd = size(nodes)
    let ne = size(eles)

    //nodes, x,y,z須為有效數字(不得缺漏, 不得以0取代); mat,type缺漏時預設0, 有給則須為整數
    for (let j = 0; j < nd; j++) {
        let node = nodes[j]
        for (let k of ['x', 'y', 'z']) {
            if (!isenum(get(node, k))) {
                throw new Error(`invalid ${nm}.nodes[${j}].${k}: must be a valid number`)
            }
        }
        for (let k of ['mat', 'type']) {
            let v = get(node, k)
            if (v !== undefined && !iseint(v)) {
                throw new Error(`invalid ${nm}.nodes[${j}].${k}: must be an integer`)
            }
        }
    }

    //eles, nodes須為NODES_PER_ELE個節點編號(1開頭, 不得超過節點數)
    for (let j = 0; j < ne; j++) {
        let vs = get(eles[j], 'nodes')
        if (!isarr(vs) || size(vs) !== NODES_PER_ELE) {
            throw new Error(`invalid ${nm}.eles[${j}].nodes: must be an array of ${NODES_PER_ELE} node numbers`)
        }
        for (let k = 0; k < NODES_PER_ELE; k++) {
            if (!iseint(vs[k], { min: 1, max: nd })) {
                throw new Error(`invalid ${nm}.eles[${j}].nodes[${k}]: must be a node number (an integer from 1 to the number of nodes)`)
            }
        }
    }

}


//寫入單一已檢測之mne, 先寫入同資料夾之暫存檔, 完整寫完後才取代目標檔, 失敗則刪除暫存檔(目標檔維持原狀, 不留半份檔案)
async function writeVtkCore(mne, name, fpOut) {

    // let t = `

    // # vtk DataFile Version 4.2
    // Two Hexahedra (POINT_DATA example)
    // ASCII
    // DATASET UNSTRUCTURED_GRID

    // POINTS 12 float
    // 0 0 0
    // 1 0 0
    // 1 1 0
    // 0 1 0
    // 0 0 1
    // 1 0 1
    // 1 1 1
    // 0 1 1
    // 0 0 2
    // 1 0 2
    // 1 1 2
    // 0 1 2

    // CELLS 2 18
    // 8 0 1 2 3 4 5 6 7
    // 8 4 5 6 7 8 9 10 11

    // CELL_TYPES 2
    // 12
    // 12

    // POINT_DATA 12
    // SCALARS mat int 1
    // LOOKUP_TABLE default
    // 1
    // 1
    // 1
    // 1
    // 1
    // 1
    // 1
    // 1
    // 2
    // 2
    // 2
    // 2

    // SCALARS type int 1
    // LOOKUP_TABLE default
    // 15
    // 15
    // 15
    // 15
    // 15
    // 15
    // 15
    // 15
    // 25
    // 25
    // 25
    // 25

    // `

    //nodes, eles, 已由chkMne檢測
    let nodes = get(mne, 'nodes', [])
    let eles = get(mne, 'eles', [])

    //fpAbs, 暫存檔與取代皆用同一解析後路徑(fpOut含..時, 以未解析之路徑取代會多建中間資料夾或失敗)
    let fpAbs = path.resolve(fpOut)

    //fpTmp, 與目標檔同資料夾(同磁碟, rename才為原子取代)
    //檔名由genTmpFilePath截短前綴, 使輸出檔名接近單段上限(255)者亦寫得出; 不可改為「輸出檔名+隨機碼」相接(會超過上限)
    let fpTmp = genTmpFilePath('tmp', { fd: path.dirname(fpAbs), prefix: `${path.basename(fpAbs)}.` })

    //fsBuildWriteStreamText
    let bdw = fsBuildWriteStreamText()

    //create
    let pm = bdw.create(fpTmp)

    //write, 內容已由chkMne檢測; 寫入階段若仍同步拋錯(如串流之write同步拋錯)亦不使例外直接跳出, 改走下方同一條清理路徑(結束串流、刪除暫存檔、再拋出)
    let err = null
    try {
        bdw.write(`# vtk DataFile Version 4.2`)
        bdw.write(`${name}`)
        bdw.write(`ASCII`)
        bdw.write(`DATASET UNSTRUCTURED_GRID`)

        //nd
        let nd = size(nodes)
        // console.log('nd', nd)

        //ne
        let ne = size(eles)
        // console.log('ne', ne)

        bdw.write(`POINTS ${nd} float`)

        each(nodes, (node) => {
            // console.log('node', node)
            // => node {
            //   indn: 5859,
            //   key: '23-95-1',
            //   x: 313850,
            //   y: 2732050,
            //   z: -20,
            //   mat: 1,
            //   active: 0
            // }
            let vs = [
                Number(get(node, 'x')), //已檢測為有效數字, 數字字串轉為數字
                Number(get(node, 'y')),
                Number(get(node, 'z')),
            ]
            let t = join(vs, ' ')
            bdw.write(t)
        })

        bdw.write(`CELLS ${ne} ${(NODES_PER_ELE + 1) * ne}`) //每個cell使用8節點, 開頭須給8, 故每行有9個數字

        each(eles, (ele) => {
            // console.log('ele', ele)
            // => ele {
            //   inde: 2136,
            //   nodes: [
            //      53023,  53285,
            //      53286,  53024,
            //     131885, 132147,
            //     132148, 131886
            //   ],
            //   mat: 4
            // }
            let vs = get(ele, 'nodes')
            vs = map(vs, (v) => {
                return Number(v) - 1 //外部ele給予nodes是1開頭, vtk是0開頭, 故須-1
            })
            let t = join(vs, ' ')
            t = `${NODES_PER_ELE} ${t}`
            bdw.write(t)

        })

        bdw.write(`CELL_TYPES ${ne}`)

        each(eles, (ele) => {
            bdw.write(`12`) //元素型態12, 為6面體(VTK_HEXAHEDRON)
        })

        bdw.write(`POINT_DATA ${nd}`)

        bdw.write(`SCALARS mat int 1`) //mat為整數, 1為提供1數字
        bdw.write(`LOOKUP_TABLE default`) //舊版須讀取head
        each(nodes, (node) => {
            bdw.write(Number(get(node, 'mat', 0)))
        })

        bdw.write(`SCALARS type int 1`) //type為整數, 1為提供1數字
        bdw.write(`LOOKUP_TABLE default`) //舊版須讀取head
        each(nodes, (node) => {
            bdw.write(Number(get(node, 'type', 0)))
        })
    }
    catch (e) {
        err = e
    }

    //end, 須待stream關閉後才能取代目標檔或刪除暫存檔
    let pmEnd = bdw.end()

    //await, 開檔或寫入失敗時pm為reject(同步拋錯已記於err者優先)
    try {
        await pm
    }
    catch (e) {
        if (err === null) {
            err = e
        }
    }
    await pmEnd

    //寫入失敗, 刪除暫存檔(目標檔不動)
    if (err !== null) {
        fsDeleteFileSafe(fpTmp)
        throw err
    }

    //取代目標檔, 失敗(含占用, 目標為資料夾或連結)則刪除暫存檔(目標檔不動)
    let r = fsRenameFileSafe(fpTmp, fpAbs, { overwrite: true })
    if (r.error) {
        fsDeleteFileSafe(fpTmp)
        throw r.error
    }

}


/**
 * 輸出數據至Vtk檔案
 *
 * 全部檢測(含各mne之名稱、nodes與eles內容及輸出檔案路徑)先於開檔，無效即throw Error(reject)，不建立任何檔案，錯誤訊息只帶參數名、索引與種類，不回顯輸入值：
 * (1)mnes須為有效物件或陣列，訊息'mnes is not an effective object or array'，其內各物件之nodes與eles須為有效陣列，訊息'nodes is not an effective array'、'eles is not an effective array'
 * (2)fpOut須為非空字串且不含NUL，不得為既存資料夾或以'/'、'\'結尾，訊息'invalid fpOut: must be a non-empty string'、'invalid fpOut: must not contain a NUL character'、'invalid fpOut: must be a non-blank string'、'invalid fpOut: must be a file path'；Windows上路徑之任一段名稱以點或半形空白結尾、或為不帶副檔名之保留名(如nul)時，訊息'invalid fpOut: must not contain a name that is reserved on Windows or ends with a dot or space'
 * (3)各node之x、y、z須為有效數字(數字或十進位數字字串，去頭尾空白後轉為數字再寫出；缺漏、null、NaN、Infinity、非數字字串、布林、物件等無效，缺漏不以0取代)，訊息'invalid mnes[i].nodes[j].x: must be a valid number'
 * (4)各node之mat、type缺漏(undefined)時寫入0，有給則須為整數(整數字串轉為整數再寫出)，訊息'invalid mnes[i].nodes[j].mat: must be an integer'
 * (5)各ele之nodes須為8個節點編號之陣列(缺漏或個數不符無效)，各節點編號須為1至節點數之整數(整數字串亦可)，訊息'invalid mnes[i].eles[j].nodes: must be an array of 8 node numbers'、'invalid mnes[i].eles[j].nodes[k]: must be a node number (an integer from 1 to the number of nodes)'
 * (6)name缺漏、為空字串或非字串時，改用mnes內1開頭之序號字串(如第2個為'2')；輸入單個物件(或陣列只有1個物件)時，name只寫入標頭列，不得含控制字元(含換行)，訊息'invalid mnes[i].name: must be a single-line string without control characters'；輸入多個物件時，name用於輸出檔名，須為單一檔名(不含路徑分隔字元、'.'與'..'、控制字元與<>:"|?*，結尾非點或空白，非Windows保留裝置名，同wsemi之chkPath之segment規則)，訊息'invalid mnes[i].name: must be a single file or folder name (...)'(含NUL字元者為'invalid mnes[i].name: must not contain a NUL character')，且各輸出檔(Windows與macOS不分大小寫)不得相同，訊息'invalid mnes[i].name: must be unique among the output files'，輸出檔亦不得為既存資料夾，訊息'invalid mnes[i].name: must not match an existing folder'
 *
 * 輸入單個物件(或陣列只有1個物件)時寫入fpOut；輸入多個物件時，第i個寫入「fpOut之資料夾/fpOut之檔名(不含副檔名)_name.副檔名」，fpOut無副檔名時為「…_name」(結尾不帶點)
 *
 * 各檔皆為整檔取代：先寫入同資料夾之暫存檔(檔名以輸出檔名起首〔過長者截短〕，副檔名為.tmp)，完整寫完並關閉後才以rename取代目標檔，寫入失敗或取代失敗則刪除暫存檔，目標檔維持原狀(原有內容或不存在)，不留半份檔案；故fpOut為連結(符號連結、junction)時無法取代，會reject。輸入多個物件時各檔各自取代，I/O失敗時先前已完成之檔會保留
 *
 * 寫入(I/O)失敗時reject，其值為wsemi之fs系函數之錯誤說明字串(不帶輸入值)；檢測失敗時reject Error
 *
 * @param {Object|Array} mnes 輸入數據物件或陣列，輸入物件須包含name(選填)、nodes、eles，nodes各元素為{x,y,z,mat,type}，eles各元素為{nodes}(8個節點編號，1開頭)，輸入陣列時則各元素為物件(name、nodes、eles)
 * @param {String} fpOut 輸入儲存檔案位置字串
 * @return {Promise} 回傳Promise，resolve回傳undefined(全部檔案寫完且已取代目標檔)，reject回傳錯誤(Error或錯誤說明字串)
 * @example
 *
 * let name = 'abc'
 * let nodes = [...]
 * let eles = [...]
 * let fpOut = '{path of file}'
 *
 * console.log('writing...')
 * writeVtk({ name, nodes, eles }, fpOut)
 *     .then((r) => {
 *         console.log('finish.')
 *     })
 *     .catch((err) => {
 *         console.log(err)
 *     })
 *
 */
async function writeVtk(mnes, fpOut) {

    //check
    if (!iseobj(mnes) && !isearr(mnes)) {
        throw new Error(`mnes is not an effective object or array`)
    }
    if (iseobj(mnes)) {
        mnes = [mnes]
    }

    //check fpOut
    let msg = chkPath(fpOut, 'fpOut', { nonBlank: true })
    if (msg !== '') {
        throw new Error(msg)
    }
    if (/[\\/]$/.test(fpOut) || fsIsFolder(fpOut)) {
        throw new Error(`invalid fpOut: must be a file path`)
    }

    //check fpOut, 名稱不為Windows所接受者: 不檢測亦會於取代時失敗, 惟已寫完整份暫存檔(以解析後之路徑檢測, 因實際取代者為該路徑; 非Windows不拒)
    msg = chkPath(path.resolve(fpOut), 'fpOut', { winName: true })
    if (msg !== '') {
        throw new Error(msg)
    }

    //plans, 先檢測全部並決定各檔之名稱與路徑, 之後才開始寫檔
    let n = size(mnes)
    let plans = []
    let fps = new Set()
    for (let i = 0; i < n; i++) {
        let mne = mnes[i]

        //name, 缺漏時用序號
        let name = get(mne, 'name', '')
        if (!isestr(name)) {
            name = cstr(i + 1)
        }
        chkName(name, i, n)

        //mne
        chkMne(mne, i)

        //fp
        let fp = fpOut
        if (n > 1) {
            let fd = getPathParent(fpOut)
            let ftn = getFileTrueName(fpOut)
            let ext = getFileNameExt(fpOut)
            fp = path.resolve(fd, ext === '' ? `${ftn}_${name}` : `${ftn}_${name}.${ext}`) //fpOut無副檔名時不留結尾之點(Windows不接受以點結尾之名稱)
            if (fsIsFolder(fp)) {
                throw new Error(`invalid mnes[${i}].name: must not match an existing folder`)
            }
        }

        //重複(Windows與macOS之檔案系統預設不分大小寫)
        let key = path.resolve(fp)
        if (process.platform === 'win32' || process.platform === 'darwin') {
            key = key.toLowerCase()
        }
        if (fps.has(key)) {
            throw new Error(`invalid mnes[${i}].name: must be unique among the output files`)
        }
        fps.add(key)

        plans.push({ mne, name, fp })
    }

    //pmSeries
    await pmSeries(plans, async(plan) => {
        await writeVtkCore(plan.mne, plan.name, plan.fp)
    })

}


/**
 * 讀寫Vtk的ASCII檔檔
 *
 * @return {Object} 回傳物件，其內有readVtk與writeVtk函式
 * @example
 *
 * import wmv from './src/WMeshVtk.mjs'
 * wmv.writeVtk({ name, nodes, eles }, fpOut)

 *
 */
let WMeshVtk = {
    readVtk,
    writeVtk,
}


export default WMeshVtk
