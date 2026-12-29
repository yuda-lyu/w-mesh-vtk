//由unit-write-input.test.mjs以子行程執行(工作目錄屬整個行程, 不於測試行程內改變): 以相對之fpOut呼叫writeVtk後立即改變工作目錄
//用法: node writeThenChdir.mjs <呼叫時之工作目錄> <呼叫後改至之工作目錄>, 結果以JSON印出
import wmv from '../../src/WMeshVtk.mjs'


let [fdA, fdB] = process.argv.slice(2)

let mk = (name) => ({ name, nodes: [{ x: 1, y: 2, z: 3 }], eles: [{ nodes: [1, 1, 1, 1, 1, 1, 1, 1] }] })

async function run(mnes, fpOut) {
    process.chdir(fdA)
    let pm = wmv.writeVtk(mnes, fpOut)
    process.chdir(fdB)
    try {
        await pm
        return 'resolved'
    }
    catch (err) {
        return `rejected: ${err.message}`
    }
}

let rs = []
rs.push(await run(mk('m'), 'one.vtk'))
rs.push(await run([mk('p'), mk('q')], 'two.vtk'))
console.log(JSON.stringify(rs))
