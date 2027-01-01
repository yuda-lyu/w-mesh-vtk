import fs from 'fs'
import path from 'path'
import chkPath from 'wsemi/src/chkPath.mjs'
import fsChkFileTargetCore from 'wsemi/src/fsChkFileTargetCore.mjs'


//本檔為內部使用, 不對外匯出: 輸出檔之檔名推導與判定, path與platform由呼叫端給, 供測試以path.posix、path.win32與各平台驗證


//NAME_MAX, 單一檔名之長度上限: Windows以UTF-16碼元計, 其他平台以UTF-8位元組計
let NAME_MAX = 255


//getFpMulti, 多筆時第i個之輸出檔: 「fpAbs之資料夾/fpAbs之檔名(不含副檔名)_name.副檔名」, 副檔名為檔名最後一個點之後者
//  資料夾與檔名以path切分, 不用wsemi之getPathParent、getFileTrueName: 其不分平台皆把反斜線當成分隔字元, 而反斜線於POSIX為合法之檔名字元
//  不用path.parse取副檔名: 其對'.vtk'回無副檔名, 會改變既有之輸出檔名('_name.vtk')
let getFpMulti = (fpAbs, name, path) => {
    let base = path.basename(fpAbs)
    let i = base.lastIndexOf('.')
    let ftn = i < 0 ? base : base.slice(0, i)
    let ext = i < 0 ? '' : base.slice(i + 1)
    return path.resolve(path.dirname(fpAbs), ext === '' ? `${ftn}_${name}` : `${ftn}_${name}.${ext}`) //無副檔名時不留結尾之點(Windows不接受以點結尾之名稱)
}


//isNameTooLong, 檔名是否超過單一檔名之長度上限
let isNameTooLong = (fpAbs, path, platform) => {
    let base = path.basename(fpAbs)
    return (platform === 'win32' ? base.length : Buffer.byteLength(base, 'utf8')) > NAME_MAX
}


//chkTar, 輸出檔(絕對路徑)能否以「同夾之暫存檔改名取代」寫出, 判定同wsemi之原子寫入, 不建立亦不修改任何項目; 回傳{ msg, code }, msg為說明字串(參數名為name, 可寫出者為'')
//  code為null者只看路徑文字即不可(孤立之代理碼元; Windows另含裝置路徑、具名管道與不允許之名稱), 有值者依目前之狀態而不可(連結、上層資料夾不存在或為檔案、Windows之唯讀檔), 為寫入時將得之錯誤碼
//  須給atomic: 未給者不分平台皆以Windows之規則判定檔名, 會拒收其他平台合法之名稱(如含冒號者)與nul.txt等寫得出之名稱
//  path依其sep決定平台: Windows為path.win32, 其他平台為path.posix
let chkTar = (fpAbs, name, path) => {
    let { msg, code } = fsChkFileTargetCore(fpAbs, name, { fs, path, atomic: true, createParent: false, returnDetail: true })
    return { msg, code }
}


//chkFpWrite, 輸出檔(絕對路徑)是否為只看路徑文字即不可寫出者, 回傳說明字串(參數名為name), 可用者為''
//  Windows以外只判孤立之代理碼元: 檔名以'\.'結尾者為chkTar所拒, 惟多筆時檔名另加「_name」而寫得出
let chkFpWrite = (fpAbs, name, platform) => {
    if (platform !== 'win32') {
        return chkPath(fpAbs, name, { wellFormed: true })
    }
    let { msg, code } = chkTar(fpAbs, name, path.win32)
    return code === null ? msg : ''
}


//getFileKey, 判定兩個輸出檔是否為同一檔之鍵
//  Windows: 逐字元之小寫與大寫皆同者視為同名. 以實際建檔核對(NTFS): 只差大小寫者全數涵蓋, 而可並存者(如ß與ẞ、K〔U+212A〕與k、σ與ς)不誤拒
//  須逐字元轉換: 整串toLowerCase()依前後文轉換(字尾之Σ轉為ς), 會使NTFS視為同名之'ΑΣ'與'ασ'得到不同之鍵而漏判, 後寫者即取代先寫者
//  macOS: 檔案系統不分大小寫亦不分Unicode正規化形式, 故先轉NFC再逐字元轉小寫
let getFileKey = (fpAbs, platform) => {
    if (platform === 'win32') {
        let cs = [...fpAbs]
        return `${cs.map((c) => c.toLowerCase()).join('')}\u{0}${cs.map((c) => c.toUpperCase()).join('')}`
    }
    if (platform === 'darwin') {
        return [...fpAbs.normalize('NFC')].map((c) => c.toLowerCase()).join('')
    }
    return fpAbs
}


export { NAME_MAX, getFpMulti, isNameTooLong, chkTar, chkFpWrite, getFileKey }
