import assert from 'assert/strict'
import { spawnSync } from 'child_process'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import wmv from '../src/WMeshVtk.mjs'


//writeVtk之輸入: 呼叫當下即完成檢測與複製(R-VTK-11), 檔案所宣告型別之範圍(R-VTK-02、R-VTK-03), 標題列(R-VTK-05), 檔名(R-VTK-05、R-VTK-06)
//預期文字依VTK legacy ASCII格式逐行組成, 與被測之寫出器無關

let fdHere = path.dirname(fileURLToPath(import.meta.url))
let fdRoot = path.join(fdHere, '_tmp', 'unit-write-input')
let seq = 0


function mkd() {
    seq++
    let fd = path.join(fdRoot, `c${seq}`)
    fs.mkdirSync(fd, { recursive: true })
    return fd
}


//8個節點與1個元素, 各值逐筆相異
function mk(name) {
    return {
        name,
        nodes: Array.from({ length: 8 }, (_, i) => ({ x: i + 0.5, y: i * 10, z: -i, mat: i + 1, type: i + 21 })),
        eles: [{ nodes: [1, 2, 3, 4, 5, 6, 7, 8] }, { nodes: [8, 7, 6, 5, 4, 3, 2, 1] }],
    }
}


function expectText(name, chg = {}) {
    let pts = Array.from({ length: 8 }, (_, i) => `${i + 0.5} ${i * 10} ${i === 0 ? 0 : -i}`)
    let mats = Array.from({ length: 8 }, (_, i) => `${i + 1}`)
    let types = Array.from({ length: 8 }, (_, i) => `${i + 21}`)
    for (let [i, v] of Object.entries(chg.pts || {})) {
        pts[i] = v
    }
    for (let [i, v] of Object.entries(chg.mats || {})) {
        mats[i] = v
    }
    for (let [i, v] of Object.entries(chg.types || {})) {
        types[i] = v
    }
    return [
        '# vtk DataFile Version 4.2', name, 'ASCII', 'DATASET UNSTRUCTURED_GRID',
        'POINTS 8 float', ...pts,
        'CELLS 2 18', '8 0 1 2 3 4 5 6 7', '8 7 6 5 4 3 2 1 0',
        'CELL_TYPES 2', '12', '12',
        'POINT_DATA 8',
        'SCALARS mat int 1', 'LOOKUP_TABLE default', ...mats,
        'SCALARS type int 1', 'LOOKUP_TABLE default', ...types,
    ].join('\n') + '\n'
}


//以fun執行期間攔記開檔之次數(檢測失敗者不得開任何檔, 含暫存檔)
async function countOpen(fun) {
    let real = fs.createWriteStream
    let n = 0
    fs.createWriteStream = function(...args) {
        n++
        return real.apply(this, args)
    }
    try {
        await fun()
    }
    finally {
        fs.createWriteStream = real
    }
    return n
}


//code, 預期之錯誤碼, 未給者為不帶code
async function rejectsBeforeOpen(mnes, fp, msg, code) {
    let n = await countOpen(async() => {
        await assert.rejects(wmv.writeVtk(mnes, fp), (err) => {
            assert.ok(err instanceof Error)
            assert.equal(err.message, msg)
            assert.equal(err.code, code)
            return true
        })
    })
    assert.equal(n, 0, 'no file is opened')
}


//於模擬之平台執行(只用於寫檔前即拒收者)
async function onPlatform(platform, fun) {
    let desc = Object.getOwnPropertyDescriptor(process, 'platform')
    Object.defineProperty(process, 'platform', { value: platform, configurable: true })
    try {
        await fun()
    }
    finally {
        Object.defineProperty(process, 'platform', desc)
    }
}


describe('unit-write-input', function() {

    before(function() {
        fs.rmSync(fdRoot, { recursive: true, force: true })
    })

    after(function() {
        fs.rmSync(fdRoot, { recursive: true, force: true })
        try {
            fs.rmdirSync(path.dirname(fdRoot)) //上層 _tmp 為空才移除(非空代表他測試使用中, 不動)
        }
        catch (err) {}
    })

    describe('the input is checked and copied when writeVtk is called: later changes by the caller have no effect', function() {

        //各種改動: 改值、刪鍵、補上原本沒有之鍵、改動陣列長度、整個換掉
        let changes = {
            'an invalid coordinate': (m) => {
                m.nodes[0].x = 'abc'
            },
            'another valid coordinate': (m) => {
                m.nodes[0].x = 999
            },
            'another valid mat and type': (m) => {
                m.nodes[1].mat = 99
                m.nodes[1].type = 98
            },
            'a removed key': (m) => {
                delete m.nodes[2].y
                delete m.nodes[2].mat
            },
            'an added key': (m) => {
                m.nodes[3].mat = 77
                m.nodes[3].type = 78
            },
            'an invalid node number': (m) => {
                m.eles[0].nodes[0] = 999
            },
            'fewer node numbers': (m) => {
                m.eles[0].nodes.length = 2
            },
            'more nodes': (m) => {
                m.nodes.push({ x: 1, y: 1, z: 1 })
            },
            'fewer nodes': (m) => {
                m.nodes.length = 1
            },
            'fewer elements': (m) => {
                m.eles.length = 0
            },
            'replaced nodes, eles and name': (m) => {
                m.nodes = null
                m.eles = null
                m.name = 'x\ny'
            },
        }

        //node 3 缺 mat 與 type, 寫出為0; 'an added key' 於呼叫後才補上
        let mkIn = (name) => {
            let m = mk(name)
            delete m.nodes[3].mat
            delete m.nodes[3].type
            return m
        }
        let exp = (name) => expectText(name, { mats: { 3: '0' }, types: { 3: '0' } })

        for (let [title, change] of Object.entries(changes)) {
            it(`${title}, right after the call`, async function() {
                let fp = path.join(mkd(), 'a.vtk')
                let m = mkIn('m')
                let pm = wmv.writeVtk(m, fp)
                change(m)
                await pm
                assert.equal(fs.readFileSync(fp, 'utf8'), exp('m'))
            })
        }

        for (let [title, change] of Object.entries(changes)) {
            it(`${title} of the second mesh, while the first is being written`, async function() {
                let fd = mkd()
                let mnes = [mkIn('p'), mkIn('q')]
                let real = fs.createWriteStream
                let opened = 0
                fs.createWriteStream = function(...args) {
                    opened++
                    if (opened === 1) {
                        change(mnes[1])
                    }
                    return real.apply(this, args)
                }
                try {
                    await wmv.writeVtk(mnes, path.join(fd, 'a.vtk'))
                }
                finally {
                    fs.createWriteStream = real
                }
                assert.equal(opened, 2)
                assert.deepEqual(fs.readdirSync(fd).sort(), ['a_p.vtk', 'a_q.vtk'])
                assert.equal(fs.readFileSync(path.join(fd, 'a_p.vtk'), 'utf8'), exp('p'))
                assert.equal(fs.readFileSync(path.join(fd, 'a_q.vtk'), 'utf8'), exp('q'))
            })
        }

        it('the array of meshes itself', async function() {
            let fd = mkd()
            let mnes = [mkIn('p'), mkIn('q')]
            let pm = wmv.writeVtk(mnes, path.join(fd, 'a.vtk'))
            mnes[1] = null
            mnes.push(mkIn('r'))
            await pm
            assert.deepEqual(fs.readdirSync(fd).sort(), ['a_p.vtk', 'a_q.vtk'])
            assert.equal(fs.readFileSync(path.join(fd, 'a_q.vtk'), 'utf8'), exp('q'))
        })

        it('the working folder: a relative fpOut is the one of the call', function() {
            let fdA = mkd()
            let fdB = mkd()
            fs.writeFileSync(path.join(fdB, 'one.vtk'), 'OLD CONTENT\n')
            let r = spawnSync(process.execPath, [path.join(fdHere, 'tools', 'writeThenChdir.mjs'), fdA, fdB], { encoding: 'utf8', windowsHide: true, timeout: 60000 })
            assert.equal(r.status, 0, r.stderr)
            assert.deepEqual(JSON.parse(r.stdout), ['resolved', 'resolved'])
            assert.deepEqual(fs.readdirSync(fdA).sort(), ['one.vtk', 'two_p.vtk', 'two_q.vtk'])
            assert.deepEqual(fs.readdirSync(fdB), ['one.vtk'])
            assert.equal(fs.readFileSync(path.join(fdB, 'one.vtk'), 'utf8'), 'OLD CONTENT\n')
        })

    })

    describe('every value is read once: the value checked is the value written', function() {

        //reads, 將物件之各鍵改為存取器: 第1次讀取得原值, 其後得bad
        let once = (o, bad, counts) => {
            for (let k of Object.keys(o)) {
                let v = o[k]
                let n = 0
                Object.defineProperty(o, k, {
                    enumerable: true,
                    get: () => {
                        n++
                        counts.push(n)
                        return n === 1 ? v : bad
                    },
                })
            }
            return o
        }

        it('values that change between two reads', async function() {
            let fp = path.join(mkd(), 'a.vtk')
            let counts = []
            let m = mk('m')
            m.nodes.forEach((v) => once(v, 'abc', counts))
            m.eles.forEach((v) => {
                once(v.nodes, 999, counts)
                once(v, null, counts)
            })
            once(m, null, counts)
            await wmv.writeVtk(m, fp)
            assert.equal(fs.readFileSync(fp, 'utf8'), expectText('m'))
            assert.equal(counts.length, 8 * 5 + 2 * 8 + 2 + 3) //節點之5鍵、元素之8個編號與nodes、網格之3鍵各1次
            assert.equal(Math.max(...counts), 1)
        })

        for (let v of [null, undefined, 0, 'text', new Error('from the accessor')]) {
            it(`an accessor that throws ${v instanceof Error ? 'an Error' : JSON.stringify(v)}: rejects with that value, the target is left as it was`, async function() {
                for (let mnesOf of [(m) => m, (m) => [mk('p'), m]]) {
                    let fd = mkd()
                    let fp = path.join(fd, 'a.vtk')
                    fs.writeFileSync(fp, 'OLD CONTENT\n')
                    let m = mk('m')
                    Object.defineProperty(m.nodes[5], 'x', {
                        enumerable: true,
                        get: () => {
                            throw v
                        },
                    })
                    let got = 'resolved'
                    let n = await countOpen(async() => {
                        await wmv.writeVtk(mnesOf(m), fp).catch((err) => {
                            got = { err }
                        })
                    })
                    assert.ok(got !== 'resolved', 'must not resolve')
                    assert.ok(got.err === v, 'the thrown value itself')
                    assert.equal(n, 0)
                    assert.deepEqual(fs.readdirSync(fd), ['a.vtk'])
                    assert.equal(fs.readFileSync(fp, 'utf8'), 'OLD CONTENT\n')
                }
            })
        }

    })

    describe('the text of numbers', function() {

        it('negative zero, the smallest and the largest numbers, numeric strings, more digits than a 32-bit float holds', async function() {
            let fp = path.join(mkd(), 'a.vtk')
            let m = mk('m')
            Object.assign(m.nodes[0], { x: -0, y: '-0', z: 5e-324, mat: -0, type: '-0' })
            Object.assign(m.nodes[1], { x: 3.4028234663852886e38, y: -3.4028234663852886e38, z: '3.4028234663852886e38' })
            Object.assign(m.nodes[2], { x: ' 12 ', y: '1e3', z: '.5', mat: ' 7 ', type: '+8' })
            Object.assign(m.nodes[3], { x: 0.1, y: 1 / 3, z: 123456789.12345679 })
            await wmv.writeVtk(m, fp)
            assert.equal(fs.readFileSync(fp, 'utf8'), expectText('m', {
                pts: {
                    0: '0 0 5e-324',
                    1: '3.4028234663852886e+38 -3.4028234663852886e+38 3.4028234663852886e+38',
                    2: '12 1000 0.5',
                    3: '0.1 0.3333333333333333 123456789.12345679',
                },
                mats: { 0: '0', 2: '7' },
                types: { 0: '0', 2: '8' },
            }))
        })

        it('mat and type at both ends of the 32-bit integers', async function() {
            let fp = path.join(mkd(), 'a.vtk')
            let m = mk('m')
            Object.assign(m.nodes[0], { mat: 2147483647, type: -2147483648 })
            Object.assign(m.nodes[1], { mat: '-2147483648', type: '2147483647' })
            await wmv.writeVtk(m, fp)
            assert.equal(fs.readFileSync(fp, 'utf8'), expectText('m', { mats: { 0: '2147483647', 1: '-2147483648' }, types: { 0: '-2147483648', 1: '2147483647' } }))
        })

    })

    describe('values outside the types declared in the file (float, int) are rejected before any file is opened', function() {

        for (let k of ['x', 'y', 'z']) {
            it(`${k} beyond the largest 32-bit float`, async function() {
                let fp = path.join(mkd(), 'a.vtk')
                for (let v of [3.402823466385289e38, -3.402823466385289e38, 1e40, '1e40', '-1e40', Number.MAX_VALUE]) {
                    let m = mk('m')
                    m.nodes[6][k] = v
                    await rejectsBeforeOpen(m, fp, `invalid mnes[0].nodes[6].${k}: must be a number from -3.4028234663852886e+38 to 3.4028234663852886e+38`)
                }
            })
        }

        for (let k of ['mat', 'type']) {
            it(`${k} beyond the 32-bit integers`, async function() {
                let fp = path.join(mkd(), 'a.vtk')
                for (let v of [2147483648, -2147483649, 3000000000, '4294967296', Number.MAX_SAFE_INTEGER]) {
                    let m = mk('m')
                    m.nodes[7][k] = v
                    await rejectsBeforeOpen([mk('p'), m], fp, `invalid mnes[1].nodes[7].${k}: must be an integer from -2147483648 to 2147483647`)
                }
            })
        }

    })

    describe('an array with one invalid element is reported at that element', function() {

        it('nodes, eles and mnes', async function() {
            let fp = path.join(mkd(), 'a.vtk')
            for (let v of [null, undefined, {}, '', [], NaN]) {
                await rejectsBeforeOpen({ ...mk('m'), nodes: [v] }, fp, 'invalid mnes[0].nodes[0].x: must be a valid number')
                await rejectsBeforeOpen({ ...mk('m'), eles: [v] }, fp, 'invalid mnes[0].eles[0].nodes: must be an array of 8 node numbers')
                await rejectsBeforeOpen([v], fp, 'invalid mnes[0].nodes: must be a non-empty array')
            }
            await rejectsBeforeOpen([mk('p'), null], fp, 'invalid mnes[1].nodes: must be a non-empty array')
        })

    })

    describe('name in the title line', function() {

        let titleOf = (fp) => fs.readFileSync(fp, 'utf8').split('\n')[1]

        it('up to 255 UTF-8 bytes as given, longer ones are cut at a character', async function() {
            let fp = path.join(mkd(), 'a.vtk')
            for (let [name, title] of [
                ['a'.repeat(255), 'a'.repeat(255)],
                ['a'.repeat(254) + 'b' + 'c', 'a'.repeat(254) + 'b'],
                ['測'.repeat(85), '測'.repeat(85)],
                ['測'.repeat(100), '測'.repeat(85)],
                ['a' + '測'.repeat(85), 'a' + '測'.repeat(84)],
                ['a' + '😀'.repeat(64), 'a' + '😀'.repeat(63)],
            ]) {
                await wmv.writeVtk(mk(name), fp)
                assert.equal(fs.readFileSync(fp, 'utf8'), expectText(title))
                assert.ok(Buffer.byteLength(titleOf(fp)) <= 255)
            }
        })

        it('with several meshes the title is cut, the file name is not', async function() {
            if (process.platform !== 'win32') {
                this.skip() //其他平台之檔名以位元組計, 名稱長至須截短標題者其檔名必已過長而拒收
            }
            let fd = mkd()
            let name = '測'.repeat(100)
            await wmv.writeVtk([mk(name), mk('q')], path.join(fd, 'a.vtk'))
            assert.deepEqual(fs.readdirSync(fd).sort(), ['a_q.vtk', `a_${name}.vtk`].sort())
            assert.equal(titleOf(path.join(fd, `a_${name}.vtk`)), '測'.repeat(85))
        })

        it('a lone surrogate is rejected (it would be written as another character), a pair is kept', async function() {
            let fp = path.join(mkd(), 'a.vtk')
            for (let name of ['a\u{d800}b', '\u{dc00}', 'a\u{d83d}']) {
                await rejectsBeforeOpen(mk(name), fp, 'invalid mnes[0].name: must be a well-formed string without lone surrogates')
            }
            await wmv.writeVtk(mk('a\u{1f600}b'), fp)
            assert.equal(titleOf(fp), 'a\u{1f600}b')
        })

    })

    let MSG_FP = 'invalid fpOut: must have a file name within 255 characters (Windows) or 255 UTF-8 bytes (other systems)'

    describe('the output file is checked before any file is opened', function() {

        let MSG_NM = (i) => `invalid mnes[${i}].name: must give a file name within 255 characters (Windows) or 255 UTF-8 bytes (other systems)`

        it('one mesh: a file name that is too long', async function() {
            let fd = mkd()
            await rejectsBeforeOpen(mk('m'), path.join(fd, 'a'.repeat(252) + '.vtk'), MSG_FP)
            await rejectsBeforeOpen([mk('m')], path.join(fd, 'a'.repeat(252) + '.vtk'), MSG_FP)
        })

        it('several meshes: the name with the mesh name added is too long, although fpOut itself is not', async function() {
            let fd = mkd()
            let fp = path.join(fd, 'a'.repeat(249) + '.vtk')
            await rejectsBeforeOpen([mk('p'), mk('qq')], fp, MSG_NM(1)) //249+'_p'+'.vtk'恰為255, '_qq'為256
            await wmv.writeVtk([mk('p'), mk('q')], fp)
            assert.deepEqual(fs.readdirSync(fd).sort(), [`${'a'.repeat(249)}_p.vtk`, `${'a'.repeat(249)}_q.vtk`])
        })

        it('the limit is counted by the platform: UTF-16 units on Windows, UTF-8 bytes elsewhere', async function() {
            let fd = mkd()
            await onPlatform('linux', async() => {
                await rejectsBeforeOpen(mk('m'), path.join(fd, '測'.repeat(84) + '.vtk'), MSG_FP) //256位元組, 88個碼元
                await rejectsBeforeOpen([mk('測'.repeat(84)), mk('q')], path.join(fd, 'a.vtk'), MSG_NM(0))
            })
            if (process.platform === 'win32') { //255個碼元(757位元組)寫得出, 以本機檔案系統為準
                let one = '測'.repeat(251)
                let p = '測'.repeat(249)
                await wmv.writeVtk(mk('m'), path.join(fd, `${one}.vtk`))
                await wmv.writeVtk([mk(p), mk('q')], path.join(fd, 'a.vtk'))
                assert.deepEqual(fs.readdirSync(fd).sort(), [`${one}.vtk`, `a_${p}.vtk`, 'a_q.vtk'].sort())
            }
        })

        it('an existing folder reached through a missing folder and ".."', async function() {
            let fd = mkd()
            fs.mkdirSync(path.join(fd, 'open'))
            let fp = `${fd}${path.sep}missing${path.sep}..${path.sep}open`

            //POSIX之檔案系統不先化簡'..', 中間段不存在即查無; Windows會化簡, 故以替身重現該語意
            let real = { statSync: fs.statSync, lstatSync: fs.lstatSync }
            for (let k of Object.keys(real)) {
                fs[k] = function(p, ...args) {
                    if (String(p).includes('..')) {
                        throw Object.assign(new Error('ENOENT'), { code: 'ENOENT' })
                    }
                    return real[k].call(this, p, ...args)
                }
            }
            try {
                await rejectsBeforeOpen(mk('m'), fp, 'invalid fpOut: must be a file path')
                await rejectsBeforeOpen([mk('p'), mk('q')], fp, 'invalid fpOut: must be a file path')
            }
            finally {
                Object.assign(fs, real)
            }
            assert.deepEqual(fs.readdirSync(fd), ['open'])
        })

        it('a lone surrogate in fpOut is rejected (the file would get another name), in the file name and in a folder name; a pair, or one in a segment that ".." removes, is accepted', async function() {
            let fd = mkd()
            let msg = 'invalid fpOut: must not contain a lone surrogate'
            for (let v of ['a\u{d800}b.vtk', '\u{dc00}.vtk', 'a\u{d83d}', `p\u{d800}${path.sep}a.vtk`]) {
                await rejectsBeforeOpen(mk('m'), `${fd}${path.sep}${v}`, msg)
                await rejectsBeforeOpen([mk('p'), mk('q')], `${fd}${path.sep}${v}`, msg)
            }
            assert.deepEqual(fs.readdirSync(fd), [])
            await wmv.writeVtk(mk('m'), path.join(fd, 'a\u{1f600}.vtk'))
            await wmv.writeVtk(mk('m'), `${fd}${path.sep}p\u{d800}${path.sep}..${path.sep}b.vtk`)
            assert.deepEqual(fs.readdirSync(fd).sort(), ['a\u{1f600}.vtk', 'b.vtk'])
        })

        it('a path segment of blanks only is rejected wherever it is, on every platform; an empty segment and a name that only starts with a blank are accepted', async function() {
            let fd = mkd()
            for (let sp of [' ', '   ', '\t', '\u{3000}', '\u{a0}']) {
                for (let sep of ['/', '\\']) {
                    for (let v of [`.${sep}${sp}`, `${sp}${sep}a.vtk`, `${fd}${sep}${sp}${sep}a.vtk`, `${fd}${sep}${sp}`]) {
                        for (let pf of ['win32', 'linux', 'darwin']) {
                            await onPlatform(pf, async() => {
                                await rejectsBeforeOpen(mk('m'), v, 'invalid fpOut: must not contain a blank path segment')
                                await rejectsBeforeOpen([mk('p'), mk('q')], v, 'invalid fpOut: must not contain a blank path segment')
                            })
                        }
                    }
                }
            }
            assert.deepEqual(fs.readdirSync(fd), [])
            await wmv.writeVtk(mk('m'), `${fd}//a.vtk`)
            await wmv.writeVtk(mk('m'), `${fd}/ b.vtk`)
            assert.deepEqual(fs.readdirSync(fd).sort(), [' b.vtk', 'a.vtk'])
        })

        it('on Windows, a file name with a character that is not allowed there, a device path and a pipe are rejected under the name fpOut, with nothing written', async function() {
            if (process.platform !== 'win32') {
                this.skip() //其他平台之合法名稱
            }
            let fd = mkd()
            let msgs = {
                'invalid fpOut: must not contain a name with control characters or <>:"|?*': ['a?.vtk', 'a.vtk:x', 'a<b.vtk', 'a>b.vtk', 'a|b.vtk', 'a"b.vtk', 'a*', 'a\u{1}.vtk', '\u{1f}'].map((v) => `${fd}\\${v}`),
                'invalid fpOut: must be a file path': [
                    '\\\\.\\w-mesh-vtk-test', '\\\\?\\GLOBALROOT\\w-mesh-vtk-test\\a.vtk', '\\\\?\\Volume{00000000-0000-0000-0000-000000000000}\\a.vtk',
                    '\\\\.\\pipe\\w-mesh-vtk-test', '\\\\?\\pipe\\w-mesh-vtk-test', '\\\\127.0.0.1\\pipe\\w-mesh-vtk-test', '\\\\127.0.0.1\\w-mesh-vtk-test',
                ],
            }
            for (let [msg, vs] of Object.entries(msgs)) {
                for (let v of vs) {
                    await rejectsBeforeOpen(mk('m'), v, msg)
                    await rejectsBeforeOpen([mk('p'), mk('q')], v, msg)
                    await rejectsBeforeOpen({ ...mk('m'), nodes: null }, v, msg) //先於各mne
                }
            }
            for (let v of ['p?\\a.vtk', 'p\u{1}\\a.vtk']) {
                await rejectsBeforeOpen(mk('m'), `${fd}\\${v}`, 'invalid fpOut: must not contain a parent folder name with control characters or <>:"|?*')
            }
            assert.deepEqual(fs.readdirSync(fd), [])

            //寫得出者照寫: 帶副檔名之保留名, 長路徑與裝置前綴之磁碟路徑
            for (let v of [path.join(fd, 'con.vtk'), `\\\\?\\${path.join(fd, 'b.vtk')}`, `\\\\.\\${path.join(fd, 'c.vtk')}`]) {
                await wmv.writeVtk(mk('m'), v)
            }
            assert.deepEqual(fs.readdirSync(fd).sort(), ['b.vtk', 'c.vtk', 'con.vtk'])
        })

        it('names that are the same file on macOS are rejected there: another normalization form', async function() {
            let fd = mkd()
            let mnes = [mk('caf\u{e9}'), mk('cafe\u{301}')]
            await onPlatform('darwin', async() => {
                await rejectsBeforeOpen(mnes, path.join(fd, 'a.vtk'), 'invalid mnes[1].name: must be unique among the output files')
            })
        })

        it('on Windows, names that are the same file although the lower case of the whole string differs; names that can exist side by side are written', async function() {
            if (process.platform !== 'win32') {
                this.skip() //以本機檔案系統為準
            }
            let fd = mkd()
            await rejectsBeforeOpen([mk('\u{391}\u{3a3} 1'), mk('\u{3b1}\u{3c3} 1')], path.join(fd, 'a.vtk'), 'invalid mnes[1].name: must be unique among the output files')
            let names = ['\u{3c3}', '\u{3c2}', '\u{df}', '\u{1e9e}', 'ss', '\u{130}', 'i', '\u{17f}', 's', '\u{212a}', 'k', '\u{e9}', 'e\u{301}']
            await wmv.writeVtk(names.map((v) => mk(v)), path.join(fd, 'a.vtk'))
            assert.deepEqual(fs.readdirSync(fd).sort(), names.map((v) => `a_${v}.vtk`).sort())
            for (let v of names) {
                assert.equal(fs.readFileSync(path.join(fd, `a_${v}.vtk`), 'utf8'), expectText(v))
            }
        })

        it('order of the checks: mnes, fpOut, then each mesh (name, data, output file)', async function() {
            let fd = mkd()
            let bad = mk('m')
            bad.nodes[0].x = 'bad'
            await rejectsBeforeOpen([], '   ', 'invalid mnes: must be a non-empty object or array')
            await rejectsBeforeOpen(bad, '   ', 'invalid fpOut: must be a non-blank string')
            await rejectsBeforeOpen({ ...bad, name: 'a\nb' }, path.join(fd, 'a.vtk'), 'invalid mnes[0].name: must be a single-line string without control characters')
            await rejectsBeforeOpen([mk('p'), { ...bad, name: 'p' }], path.join(fd, 'a.vtk'), 'invalid mnes[1].nodes[0].x: must be a valid number')
            await rejectsBeforeOpen([mk('p'), mk('p'), bad], path.join(fd, 'a.vtk'), 'invalid mnes[1].name: must be unique among the output files')
        })

        it('order of the checks of fpOut: a lone surrogate is reported last, so an fpOut with another fault has the message it had', async function() {
            let fd = mkd()
            let bad = { ...mk('m'), nodes: null }
            await rejectsBeforeOpen([], `${fd}${path.sep}a\u{d800}.vtk`, 'invalid mnes: must be a non-empty object or array')
            await rejectsBeforeOpen(mk('m'), '\u{d800}\x00', 'invalid fpOut: must not contain a NUL character')
            await rejectsBeforeOpen(mk('m'), `a\u{d800}${path.sep} ${path.sep}a.vtk`, 'invalid fpOut: must not contain a blank path segment')
            await rejectsBeforeOpen(mk('m'), `${fd}${path.sep}a\u{d800}${path.sep}`, 'invalid fpOut: must be a file path')
            await rejectsBeforeOpen(mk('m'), `${fd}${path.sep}\u{d800}${'a'.repeat(255)}`, MSG_FP)
            if (process.platform === 'win32') {
                await rejectsBeforeOpen(mk('m'), `${fd}\\a\u{d800}.`, 'invalid fpOut: must not contain a name that is reserved on Windows or ends with a dot or space')
                await rejectsBeforeOpen(mk('m'), `${fd}\\${'a'.repeat(255)}?`, 'invalid fpOut: must not contain a name with control characters or <>:"|?*')
            }
            await rejectsBeforeOpen(bad, `${fd}${path.sep}a\u{d800}.vtk`, 'invalid fpOut: must not contain a lone surrogate') //先於各mne
        })

    })

    //依目前之狀態寫不出者(R-VTK-06): 不先檢測者於寫完整份暫存檔後才失敗, 多筆時前面各檔亦已寫出
    describe('an output file that cannot be written as things are is rejected before any file is opened, with the code that the write would give', function() {

        let MSG_FD = 'invalid fpOut: must be in an existing folder'

        //於fd內建立懸空之目錄連結, 無法建立連結之環境回false
        let linkTo = (fd, name) => {
            fs.mkdirSync(path.join(fd, 'sub'))
            try {
                fs.symlinkSync(path.join(fd, 'sub'), path.join(fd, name), 'junction')
            }
            catch (err) {
                return false
            }
            fs.rmdirSync(path.join(fd, 'sub'))
            return true
        }

        it('the folder of fpOut does not exist, or is a file: the same message for one mesh and for several', async function() {
            let fd = mkd()
            fs.writeFileSync(path.join(fd, 'f'), 'F')
            for (let mnes of [mk('m'), [mk('m')], [mk('p'), mk('q')]]) {
                await rejectsBeforeOpen(mnes, path.join(fd, 'missing', 'a.vtk'), MSG_FD, 'ENOENT')
                await rejectsBeforeOpen(mnes, path.join(fd, 'missing', 'deep', 'a.vtk'), MSG_FD, 'ENOENT')
                await rejectsBeforeOpen(mnes, path.join(fd, 'f', 'a.vtk'), MSG_FD, 'ENOTDIR')
            }
            assert.deepEqual(fs.readdirSync(fd), ['f']) //不建立資料夾
        })

        it('the folder of fpOut is a link: to a folder it is written there, to nothing it is rejected', async function() {
            let fd = mkd()
            if (!linkTo(fd, 'ln')) {
                this.skip() //無法建立連結之環境
            }
            try {
                await rejectsBeforeOpen(mk('m'), path.join(fd, 'ln', 'a.vtk'), MSG_FD, 'ENOENT')
                fs.mkdirSync(path.join(fd, 'sub'))
                await wmv.writeVtk([mk('p'), mk('q')], path.join(fd, 'ln', 'a.vtk'))
                assert.deepEqual(fs.readdirSync(path.join(fd, 'sub')).sort(), ['a_p.vtk', 'a_q.vtk'])

                //資料夾正確而檔案不可者, 為該筆之名稱之誤
                fs.mkdirSync(path.join(fd, 'sub2'))
                fs.symlinkSync(path.join(fd, 'sub2'), path.join(fd, 'sub', 'a_r.vtk'), 'junction')
                fs.rmdirSync(path.join(fd, 'sub2'))
                await rejectsBeforeOpen([mk('p'), mk('r')], path.join(fd, 'ln', 'a.vtk'), 'invalid mnes[1].name: must be a file or not exist', 'EINVAL')
            }
            finally {
                fs.rmSync(path.join(fd, 'sub', 'a_r.vtk'), { force: true }) //先拆除連結再由after遞迴刪除夾具
                fs.rmSync(path.join(fd, 'ln'))
            }
        })

        it('a target that is a link: under fpOut for one mesh, under the name of the mesh for several, whose first file is not written', async function() {
            let fd = mkd()
            if (!linkTo(fd, 'a_q.vtk')) {
                this.skip() //無法建立連結之環境
            }
            try {
                await rejectsBeforeOpen(mk('m'), path.join(fd, 'a_q.vtk'), 'invalid fpOut: must be a file or not exist', 'EINVAL')
                await rejectsBeforeOpen([mk('p'), mk('q')], path.join(fd, 'a.vtk'), 'invalid mnes[1].name: must be a file or not exist', 'EINVAL')
                assert.deepEqual(fs.readdirSync(fd), ['a_q.vtk'])

                //多筆時不寫入fpOut本身, 故其為連結者照寫
                await wmv.writeVtk([mk('p'), mk('q')], path.join(fd, 'a_q.vtk'))
                assert.deepEqual(fs.readdirSync(fd).sort(), ['a_q.vtk', 'a_q_p.vtk', 'a_q_q.vtk'])
                assert.ok(fs.lstatSync(path.join(fd, 'a_q.vtk')).isSymbolicLink())
            }
            finally {
                fs.rmSync(path.join(fd, 'a_q.vtk')) //先拆除連結再由after遞迴刪除夾具
            }
        })

        it('a read-only target: rejected on Windows, where it cannot be replaced', async function() {
            let fd = mkd()
            let fp = path.join(fd, 'a_q.vtk')
            fs.writeFileSync(fp, 'OLD CONTENT\n')
            fs.chmodSync(fp, 0o444)
            try {
                if (process.platform === 'win32') {
                    await rejectsBeforeOpen(mk('m'), fp, 'invalid fpOut: must not be read-only', 'EPERM')
                    await rejectsBeforeOpen([mk('p'), mk('q')], path.join(fd, 'a.vtk'), 'invalid mnes[1].name: must not be read-only', 'EPERM')
                    assert.deepEqual(fs.readdirSync(fd), ['a_q.vtk'])
                    assert.equal(fs.readFileSync(fp, 'utf8'), 'OLD CONTENT\n')
                }
                else {
                    await wmv.writeVtk(mk('m'), fp) //以改名取代只需資料夾之寫入權限
                    assert.equal(fs.readFileSync(fp, 'utf8'), expectText('m'))
                }
            }
            finally {
                fs.chmodSync(fp, 0o666)
            }
        })

        it('reported last: a fault of fpOut itself or of any mesh comes first', async function() {
            let fd = mkd()
            let fp = path.join(fd, 'missing', 'a.vtk')
            let bad = mk('m')
            bad.nodes[0].x = 'bad'
            await rejectsBeforeOpen(bad, fp, 'invalid mnes[0].nodes[0].x: must be a valid number')
            await rejectsBeforeOpen([mk('p'), bad], fp, 'invalid mnes[1].nodes[0].x: must be a valid number')
            await rejectsBeforeOpen([mk('p'), mk('p')], fp, 'invalid mnes[1].name: must be unique among the output files')
            await rejectsBeforeOpen(mk('m'), path.join(fd, 'missing', 'a'.repeat(256)), MSG_FP)
        })

    })

})
