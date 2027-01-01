import path from 'path'
import get from 'lodash-es/get.js'
import size from 'lodash-es/size.js'
import join from 'lodash-es/join.js'
import isestr from 'wsemi/src/isestr.mjs'
import iseobj from 'wsemi/src/iseobj.mjs'
import isarr from 'wsemi/src/isarr.mjs'
import isarr1 from 'wsemi/src/isarr1.mjs'
import isenum from 'wsemi/src/isenum.mjs'
import iseint from 'wsemi/src/iseint.mjs'
import chkPath from 'wsemi/src/chkPath.mjs'
import chkOrmStr from 'wsemi/src/chkOrmStr.mjs'
import cstr from 'wsemi/src/cstr.mjs'
import strleft from 'wsemi/src/strleft.mjs'
import genTmpFilePath from 'wsemi/src/genTmpFilePath.mjs'
import pmSeries from 'wsemi/src/pmSeries.mjs'
import fsIsFolder from 'wsemi/src/fsIsFolder.mjs'
import fsRenameFileSafe from 'wsemi/src/fsRenameFileSafe.mjs'
import fsDeleteFileSafe from 'wsemi/src/fsDeleteFileSafe.mjs'
import fsBuildWriteStreamText from 'wsemi/src/fsBuildWriteStreamText.mjs'
import { getFpMulti, isNameTooLong, chkTar, chkFpWrite, getFileKey } from './_fileOut.mjs'


//每個元素(cell)使用之節點數, 元素型態12為6面體(VTK_HEXAHEDRON)
let NODES_PER_ELE = 8

//標頭名稱不得含之控制字元(換行會使名稱溢出標頭列而破壞檔案格式)
let RE_CTRL = /[\x00-\x1f]/ // eslint-disable-line no-control-regex

//標題列之內容上限(UTF-8位元組): VTK舊格式之標題列連同換行至多256
let TITLE_MAX = 255

//檔案宣告mat、type為int(32位元有號整數), 座標為float(32位元浮點), 超出範圍之值讀取端無法表示
let INT_MIN = -2147483648
let INT_MAX = 2147483647
let FLOAT_MAX = 3.4028234663852886e38

//每累積此字元數(加至多一行)才寫入串流一次(一段)
let CHUNK = 1024 * 1024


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
    else if (chkOrmStr(name) !== null) {
        throw new Error(`invalid ${nm}: must be a well-formed string without lone surrogates`) //寫成UTF-8時會被改寫為U+FFFD
    }
}


//檢測單一mne之nodes與eles內容(於開檔前, 無效即throw, 訊息只帶索引與種類, 不回顯輸入值), 回傳已轉為數字之副本
//  各值只讀取一次, 寫出時只用此副本: 檢測與寫出之間會讓出事件圈, 若再讀原物件, 呼叫端於其間之改動即未經檢測而寫入檔案
function chkMne(mne, i) {
    let nm = `mnes[${i}]`

    //nodes, 以isarr1判定, 不用isearr: 其對只有一個元素而該元素為null、{}等之陣列回false, 會把「元素無效」誤報為「不是陣列」
    let nodes = get(mne, 'nodes')
    if (!isarr1(nodes)) {
        throw new Error(`invalid ${nm}.nodes: must be a non-empty array`)
    }

    //eles
    let eles = get(mne, 'eles')
    if (!isarr1(eles)) {
        throw new Error(`invalid ${nm}.eles: must be a non-empty array`)
    }

    //nd, ne
    let nd = size(nodes)
    let ne = size(eles)

    //xyz, props, cells, 副本(型別陣列之初值為0)
    let xyz = new Float64Array(3 * nd)
    let props = { mat: new Int32Array(nd), type: new Int32Array(nd) }
    let cells = new Uint32Array(NODES_PER_ELE * ne)

    //nodes, x,y,z須為有效數字(不得缺漏, 不得以0取代); mat,type缺漏時預設0, 有給則須為整數; 皆不得超出檔案所宣告之型別
    let ks = ['x', 'y', 'z']
    for (let j = 0; j < nd; j++) {
        let node = nodes[j]
        for (let k = 0; k < 3; k++) {
            let v = get(node, ks[k])
            if (!isenum(v)) {
                throw new Error(`invalid ${nm}.nodes[${j}].${ks[k]}: must be a valid number`)
            }
            v = Number(v) //數字字串轉為數字
            if (Math.abs(v) > FLOAT_MAX) {
                throw new Error(`invalid ${nm}.nodes[${j}].${ks[k]}: must be a number from ${-FLOAT_MAX} to ${FLOAT_MAX}`)
            }
            xyz[3 * j + k] = v
        }
        for (let k of ['mat', 'type']) {
            let v = get(node, k)
            if (v === undefined) {
                continue
            }
            if (!iseint(v)) {
                throw new Error(`invalid ${nm}.nodes[${j}].${k}: must be an integer`)
            }
            v = Number(v)
            if (v < INT_MIN || v > INT_MAX) {
                throw new Error(`invalid ${nm}.nodes[${j}].${k}: must be an integer from ${INT_MIN} to ${INT_MAX}`)
            }
            props[k][j] = v
        }
    }

    //eles, nodes須為NODES_PER_ELE個節點編號(1開頭, 不得超過節點數)
    for (let j = 0; j < ne; j++) {
        let vs = get(eles[j], 'nodes')
        if (!isarr(vs) || size(vs) !== NODES_PER_ELE) {
            throw new Error(`invalid ${nm}.eles[${j}].nodes: must be an array of ${NODES_PER_ELE} node numbers`)
        }
        for (let k = 0; k < NODES_PER_ELE; k++) {
            let v = vs[k]
            if (!iseint(v, { min: 1, max: nd })) {
                throw new Error(`invalid ${nm}.eles[${j}].nodes[${k}]: must be a node number (an integer from 1 to the number of nodes)`)
            }
            cells[NODES_PER_ELE * j + k] = Number(v) - 1 //外部ele給予nodes是1開頭, vtk是0開頭, 故須-1
        }
    }

    return { nd, ne, xyz, props, cells }
}


//依序產生檔案之各行(不含換行), data為chkMne回傳之副本
function* genLines(title, data) {
    let { nd, ne, xyz, props, cells } = data

    yield `# vtk DataFile Version 4.2`
    yield title
    yield `ASCII`
    yield `DATASET UNSTRUCTURED_GRID`

    yield `POINTS ${nd} float`
    for (let j = 0; j < nd; j++) {
        yield `${xyz[3 * j]} ${xyz[3 * j + 1]} ${xyz[3 * j + 2]}`
    }

    yield `CELLS ${ne} ${(NODES_PER_ELE + 1) * ne}` //每個cell使用8節點, 開頭須給8, 故每行有9個數字
    for (let j = 0; j < ne; j++) {
        yield `${NODES_PER_ELE} ${join(cells.subarray(NODES_PER_ELE * j, NODES_PER_ELE * (j + 1)), ' ')}`
    }

    yield `CELL_TYPES ${ne}`
    for (let j = 0; j < ne; j++) {
        yield `12` //元素型態12, 為6面體(VTK_HEXAHEDRON)
    }

    yield `POINT_DATA ${nd}`
    for (let k of ['mat', 'type']) {
        yield `SCALARS ${k} int 1` //mat與type為整數, 1為提供1數字
        yield `LOOKUP_TABLE default` //舊版須讀取head
        for (let j = 0; j < nd; j++) {
            yield `${props[k][j]}`
        }
    }
}


//讓出事件圈一次
let nextTurn = () => new Promise((resolve) => setImmediate(resolve))


//寫入單一已檢測之網格(data為chkMne回傳之副本, fpAbs為絕對路徑), 先寫入同資料夾之暫存檔, 完整寫完後才取代目標檔, 失敗則刪除暫存檔(目標檔維持原狀, 不留半份檔案)
async function writeVtkCore(title, data, fpAbs) {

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

    //fpTmp, 與目標檔同資料夾(同磁碟, rename才為原子取代)
    //檔名由genTmpFilePath截短前綴, 使輸出檔名接近單段上限(255)者亦寫得出; 不可改為「輸出檔名+隨機碼」相接(會超過上限)
    let fpTmp = genTmpFilePath('tmp', { fd: path.dirname(fpAbs), prefix: `${path.basename(fpAbs)}.` })

    //fsBuildWriteStreamText
    let bdw = fsBuildWriteStreamText()

    //create
    let pm = bdw.create(fpTmp)

    //bFail, 串流是否已失敗
    let bFail = false
    pm.catch(() => {
        bFail = true
    })

    //put, 寫入一段文字, 待寫之量達串流之緩衝上限時先等其寫出, 故待寫之內容至多為該上限加一段; 回傳可否續寫, 串流已失敗者為false(其write不動作亦不拋錯)
    //  緩衝上限為Node之預設值(依版本與平台為16 KB或64 KB, 皆小於一段, 故每段皆等前一段寫出), 應用程式以stream.setDefaultHighWaterMark調高者待寫之量隨之增加
    //  於寫入之前(而非之後)等候, 使組成下一段與寫出前一段同時進行: 寫入後即等候者, 磁碟較慢時耗時為兩者相加
    //  drain於不須等候時(前次write回true, 待寫量未達串流之上限)立即落定, 故另讓出事件圈: ①否則組成全部內容期間, 計時器與其他工作皆得不到執行 ②串流失敗時drain之落定早於pm之拒絕, 讓出之後才看得到bFail
    let put = async (c) => {
        await bdw.drain()
        await nextTurn()
        bdw.write(c)
        return !bFail
    }

    //write, 每累積CHUNK個字元才寫入一次: 逐行寫入會為每一行各留一筆待寫之紀錄
    //  先併成一段文字並放開各行才等候: 等候期間仍留著該段上萬個短字串者, 行程記憶體較高(60萬節點實測約多15 MB)
    //  串流已失敗者不再組成其餘內容(不離開即空轉至全部組完), 錯誤由下方之await pm取得
    //  寫入階段若同步拋錯(如串流之write同步拋錯)亦不使例外直接跳出, 改走下方同一條清理路徑(結束串流、刪除暫存檔、再拋出)
    //  bErr記是否失敗, 不以err之值判斷: 拋出之值可為null、undefined, 以值判斷會把寫了一半之檔當成完成而取代目標檔
    let bErr = false
    let err
    try {
        let ts = []
        let n = 0
        for (let t of genLines(title, data)) {
            ts.push(t)
            n += t.length + 1
            if (n >= CHUNK) {
                let c = join(ts, '\n')
                ts = []
                n = 0
                if (!await put(c)) {
                    break
                }
            }
        }
        if (n > 0) {
            await put(join(ts, '\n'))
        }
    }
    catch (e) {
        bErr = true
        err = e
    }

    //end, 須待stream關閉後才能取代目標檔或刪除暫存檔
    let pmEnd = bdw.end()

    //await, 開檔或寫入失敗時pm為reject(同步拋錯已記於err者優先)
    try {
        await pm
    }
    catch (e) {
        if (!bErr) {
            bErr = true
            err = e
        }
    }
    await pmEnd

    //寫入失敗, 刪除暫存檔(目標檔不動)
    if (bErr) {
        fsDeleteFileSafe(fpTmp)
        throw err
    }

    //取代目標檔, 失敗(含占用, 目標為資料夾或連結)則刪除暫存檔(目標檔不動)
    let r = fsRenameFileSafe(fpTmp, fpAbs, { overwrite: true })
    if (r.error) {
        fsDeleteFileSafe(fpTmp)
        throw r.error instanceof Error ? r.error : new Error(r.error) //引數無效者之error為說明字串(固定詞彙, 不含輸入值)
    }

}


/**
 * 輸出數據至Vtk檔案
 *
 * 全部檢測先於開檔，無效即throw Error(reject)，不建立任何檔案，錯誤訊息只帶參數名、索引與種類，不回顯輸入值。檢測依下列次序，回報最先遇到者：
 * (1)mnes須為非空物件或非空陣列，訊息'invalid mnes: must be a non-empty object or array'
 * (2)fpOut須為非空且非純空白字串、不含NUL，解析後不得為既存資料夾，亦不得以'/'、'\'結尾，訊息'invalid fpOut: must be a non-empty string'、'invalid fpOut: must not contain a NUL character'、'invalid fpOut: must be a non-blank string'、'invalid fpOut: must be a file path'；路徑之任一段不得為純空白(如'out/ /a.vtk')，訊息'invalid fpOut: must not contain a blank path segment'；Windows上路徑之任一段名稱以點或半形空白結尾、或為不帶副檔名之保留名(如nul)時，訊息'invalid fpOut: must not contain a name that is reserved on Windows or ends with a dot or space'；輸入單個物件時檔名不得過長(Windows為255個UTF-16碼元，其他平台為255個UTF-8位元組)，訊息'invalid fpOut: must have a file name within 255 characters (Windows) or 255 UTF-8 bytes (other systems)'；不得含孤立之代理碼元(系統會改寫該字元，寫出之檔名即與給定者不同)，訊息'invalid fpOut: must not contain a lone surrogate'；Windows上不得為裝置路徑、具名管道與網路分享之根，訊息'invalid fpOut: must be a file path'；Windows上檔名不得含控制字元與<>:"|?*，訊息'invalid fpOut: must not contain a name with control characters or <>:"|?*'，上層資料夾名稱含此類字元者訊息'invalid fpOut: must not contain a parent folder name with control characters or <>:"|?*'
 * (3)其後各mne依序檢測name、nodes、eles與輸出檔，全部mne通過後再檢測各輸出檔目前能否寫出，皆通過才開始寫檔
 * (4)name缺漏、為空字串或非字串時，改用mnes內1開頭之序號字串(如第2個為'2')；輸入單個物件(或陣列只有1個物件)時，name只寫入標題列，不得含控制字元(含換行)與孤立之代理碼元，訊息'invalid mnes[i].name: must be a single-line string without control characters'、'invalid mnes[i].name: must be a well-formed string without lone surrogates'；輸入多個物件時，name用於輸出檔名，須為單一檔名(不含路徑分隔字元、'.'與'..'、控制字元與<>:"|?*，結尾非點或空白，非Windows保留裝置名，同wsemi之chkPath之segment規則)，訊息'invalid mnes[i].name: must be a single file or folder name (...)'(含NUL字元者為'invalid mnes[i].name: must not contain a NUL character')
 * (5)nodes與eles須為非空陣列，訊息'invalid mnes[i].nodes: must be a non-empty array'、'invalid mnes[i].eles: must be a non-empty array'
 * (6)各node之x、y、z須為有效數字(數字或十進位數字字串，去頭尾空白後轉為數字再寫出；缺漏、null、NaN、Infinity、非數字字串、布林、物件等無效，缺漏不以0取代)，訊息'invalid mnes[i].nodes[j].x: must be a valid number'；檔案宣告座標為32位元浮點，絕對值超過其最大值者無效，訊息'invalid mnes[i].nodes[j].x: must be a number from -3.4028234663852886e+38 to 3.4028234663852886e+38'(精度高於32位元浮點者照寫原數字)
 * (7)各node之mat、type缺漏(undefined)時寫入0，有給則須為整數(整數字串轉為整數再寫出)，訊息'invalid mnes[i].nodes[j].mat: must be an integer'；檔案宣告兩者為32位元有號整數，超出範圍者無效，訊息'invalid mnes[i].nodes[j].mat: must be an integer from -2147483648 to 2147483647'
 * (8)各ele之nodes須為8個節點編號之陣列(缺漏或個數不符無效)，各節點編號須為1至節點數之整數(整數字串亦可)，訊息'invalid mnes[i].eles[j].nodes: must be an array of 8 node numbers'、'invalid mnes[i].eles[j].nodes[k]: must be a node number (an integer from 1 to the number of nodes)'
 * (9)輸入多個物件時，各輸出檔之檔名不得過長(上限同fpOut)，訊息'invalid mnes[i].name: must give a file name within 255 characters (Windows) or 255 UTF-8 bytes (other systems)'；不得為既存資料夾，訊息'invalid mnes[i].name: must not match an existing folder'；各輸出檔不得為同一檔(Windows不分大小寫，macOS不分大小寫與Unicode正規化形式)，訊息'invalid mnes[i].name: must be unique among the output files'
 * (10)各輸出檔依目前之狀態能否寫出，不能者不建立任何檔案，reject之Error另帶code：上層資料夾須存在，訊息'invalid fpOut: must be in an existing folder'(code為'ENOENT'，上層為檔案者為'ENOTDIR')；輸出檔不得為連結(符號連結、junction)，訊息'invalid fpOut: must be a file or not exist'(code為'EINVAL')；Windows上不得為唯讀檔，訊息'invalid fpOut: must not be read-only'(code為'EPERM')；輸入多個物件時，後二者之參數名為該筆之'mnes[i].name'
 *
 * 全部檢測、fpOut轉為絕對路徑與資料之複製，皆於呼叫當下同步完成：呼叫後再改動mnes之內容或改變工作目錄，不影響寫出之內容與位置
 *
 * 輸入單個物件(或陣列只有1個物件)時寫入fpOut；輸入多個物件時，第i個寫入「fpOut之資料夾/fpOut之檔名(不含副檔名)_name.副檔名」，fpOut無副檔名時為「…_name」(結尾不帶點)
 *
 * 標題列(檔案第2行)寫入name，VTK舊格式之標題列連同換行至多256，故name超過255個UTF-8位元組者截短後寫入(不拆開字元)，不影響輸出檔名
 *
 * 各檔皆為整檔取代：先寫入同資料夾之暫存檔(檔名以輸出檔名起首〔過長者截短，含暫存檔名不接受之字元<>:"|?*與反斜線者不帶此前綴〕，副檔名為.tmp)，完整寫完並關閉後才以rename取代目標檔，寫入失敗或取代失敗則刪除暫存檔，目標檔維持原狀(原有內容或不存在)，不留半份檔案。輸入多個物件時各檔各自取代，I/O失敗時先前已完成之檔會保留
 *
 * 寫入(I/O)失敗時reject帶code之Error(wsemi之fs系函數所回報，如磁碟已滿為'ENOSPC'，輸出檔被占用為'EPERM')，訊息不帶輸入值；檢測失敗時reject Error(只有(10)帶code)；輸入資料之存取器(getter)拋錯時，以其所拋之值原樣reject
 *
 * 文字每滿約1 MB為一段寫入一次，待寫之文字達串流之緩衝上限時，先等其寫出才寫入下一段，故尚未寫出之文字至多為該上限加一段，不因磁碟較慢而累積；該上限為Node之預設值(依版本與平台為16 KB或64 KB)，應用程式以stream.setDefaultHighWaterMark調高者隨之增加；每段之間讓出事件圈，寫出期間計時器與其他工作照常執行；寫入失敗後不再組成其餘內容
 *
 * @param {Object|Array} mnes 輸入數據物件或陣列，輸入物件須包含name(選填)、nodes、eles，nodes各元素為{x,y,z,mat,type}，eles各元素為{nodes}(8個節點編號，1開頭)，輸入陣列時則各元素為物件(name、nodes、eles)
 * @param {String} fpOut 輸入儲存檔案位置字串，相對路徑以呼叫當下之工作目錄解析
 * @return {Promise} 回傳Promise，resolve回傳undefined(全部檔案寫完且已取代目標檔)，reject回傳Error(例外：輸入資料之存取器所拋之值原樣回傳)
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
    if (!iseobj(mnes) && !isarr1(mnes)) {
        throw new Error(`invalid mnes: must be a non-empty object or array`)
    }
    if (iseobj(mnes)) {
        mnes = [mnes]
    }

    //check fpOut
    let msg = chkPath(fpOut, 'fpOut', { nonBlank: true })
    if (msg !== '') {
        throw new Error(msg)
    }

    //fpAbs, 於呼叫當下解析, 其後之檢測、暫存檔與取代皆用此路徑: 分次解析者其間工作目錄改變即檢測與寫入不同位置, 且含..者須以解析後之位置判定是否為資料夾
    let fpAbs = path.resolve(fpOut)
    if (/[\\/]$/.test(fpOut) || fsIsFolder(fpAbs)) {
        throw new Error(`invalid fpOut: must be a file path`)
    }

    //check fpOut, 名稱不為Windows所接受者: 不檢測亦會於取代時失敗, 惟已寫完整份暫存檔(非Windows不拒)
    msg = chkPath(fpAbs, 'fpOut', { winName: true })
    if (msg !== '') {
        throw new Error(msg)
    }

    //check fpOut, 檔名過長者亦同(多筆時檔名另加_name, 於下方逐筆檢測)
    let n = size(mnes)
    if (n === 1 && isNameTooLong(fpAbs, path, process.platform)) {
        throw new Error(`invalid fpOut: must have a file name within 255 characters (Windows) or 255 UTF-8 bytes (other systems)`)
    }

    //check fpOut, 只看路徑文字即不可寫出者: 不檢測則其訊息之參數名非fpOut, 且檔名不合者於寫完整份暫存檔後才失敗; 排於最後, 使原已被拒收者之訊息不變
    msg = chkFpWrite(fpAbs, 'fpOut', process.platform)
    if (msg !== '') {
        throw new Error(msg)
    }

    //plans, 先檢測全部並決定各檔之標題、資料副本與路徑, 之後才開始寫檔; 至此皆為同步, 呼叫端於呼叫後之改動不影響寫出之內容
    let plans = []
    let keys = new Set()
    for (let i = 0; i < n; i++) {
        let mne = mnes[i]

        //name, 缺漏時用序號
        let name = get(mne, 'name', '')
        if (!isestr(name)) {
            name = cstr(i + 1)
        }
        chkName(name, i, n)

        //data
        let data = chkMne(mne, i)

        //fp
        let fp = fpAbs
        if (n > 1) {
            fp = getFpMulti(fpAbs, name, path)
            if (isNameTooLong(fp, path, process.platform)) {
                throw new Error(`invalid mnes[${i}].name: must give a file name within 255 characters (Windows) or 255 UTF-8 bytes (other systems)`)
            }
            if (fsIsFolder(fp)) {
                throw new Error(`invalid mnes[${i}].name: must not match an existing folder`)
            }
        }

        //重複
        let key = getFileKey(fp, process.platform)
        if (keys.has(key)) {
            throw new Error(`invalid mnes[${i}].name: must be unique among the output files`)
        }
        keys.add(key)

        //title, 標題只供人閱讀, 過長者截短而不拒絕(依位元組計, 不拆開字元)
        let title = strleft(name, TITLE_MAX, { byUtf8Bytes: true })

        plans.push({ title, data, fp })
    }

    //check, 各輸出檔依目前之狀態能否寫出(連結、上層資料夾不存在、Windows之唯讀檔等): 不檢測亦會於開檔或取代時失敗, 惟已寫完整份暫存檔, 多筆時前面各檔亦已寫出; 排於全部檢測之後, 使原已被拒收者之訊息不變
    //  多筆時各輸出檔同一上層資料夾, 其不合者為fpOut之誤, 其餘為該筆name所得檔名之誤
    let bFd = fsIsFolder(path.dirname(fpAbs), { followLink: true })
    for (let i = 0; i < n; i++) {
        let r = chkTar(plans[i].fp, n === 1 || !bFd ? 'fpOut' : `mnes[${i}].name`, path)
        if (r.msg !== '') {
            let err = new Error(r.msg)
            if (r.code !== null) {
                err.code = r.code //同寫入時失敗之錯誤碼, 呼叫端仍可依code判斷
            }
            throw err
        }
    }

    //pmSeries
    await pmSeries(plans, async(plan) => {
        await writeVtkCore(plan.title, plan.data, plan.fp)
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
