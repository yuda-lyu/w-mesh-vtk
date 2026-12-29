import assert from 'assert'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import wmv from '../src/WMeshVtk.mjs'


//測試資料皆取自 _mesh/ 之真實樣本(mne.json 之前24個node與前5個ele; 預期文字之各行取自 mesh.vtk),
//預期文字之骨架(標頭, POINTS, CELLS, CELL_TYPES, POINT_DATA, SCALARS)依VTK legacy ASCII格式(UNSTRUCTURED_GRID, 12為VTK_HEXAHEDRON)逐行組成, 與被測之寫出器無關.

let fdRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), '_tmp', 'write')
let seq = 0


function mkd() {
    seq++
    let fd = path.join(fdRoot, `c${seq}`)
    fs.mkdirSync(fd, { recursive: true })
    return fd
}


function ls(fd) {
    return fs.readdirSync(fd).sort()
}


function rd(fp) {
    return fs.readFileSync(fp, 'utf8')
}


//mne.json 前24個node(x,y,z,mat,type), 外部ele之node編號為1開頭
let SAMPLE_NODES = [
    { x: 289547.6230692871, y: 2760340.3820174825, z: 27, mat: 4, type: 0 },
    { x: 289646.49324967625, y: 2760340.6674568546, z: 27, mat: 4, type: 0 },
    { x: 289646.20308925654, y: 2760441.0458797705, z: 27, mat: 5, type: 0 },
    { x: 289547.33363250515, y: 2760440.760432784, z: 27, mat: 5, type: 0 },
    { x: 289547.6230692871, y: 2760340.3820174825, z: 28, mat: 4, type: 0 },
    { x: 289646.49324967625, y: 2760340.6674568546, z: 28, mat: 4, type: 0 },
    { x: 289646.20308925654, y: 2760441.0458797705, z: 28, mat: 5, type: 0 },
    { x: 289547.33363250515, y: 2760440.760432784, z: 28, mat: 5, type: 0 },
    { x: 289547.6230692871, y: 2760340.3820174825, z: 26, mat: 4, type: 0 },
    { x: 289646.49324967625, y: 2760340.6674568546, z: 26, mat: 4, type: 0 },
    { x: 289646.20308925654, y: 2760441.0458797705, z: 26, mat: 5, type: 0 },
    { x: 289547.33363250515, y: 2760440.760432784, z: 26, mat: 5, type: 0 },
    { x: 289547.6230692871, y: 2760340.3820174825, z: 25, mat: 4, type: 0 },
    { x: 289646.49324967625, y: 2760340.6674568546, z: 25, mat: 4, type: 0 },
    { x: 289646.20308925654, y: 2760441.0458797705, z: 25, mat: 5, type: 0 },
    { x: 289547.33363250515, y: 2760440.760432784, z: 25, mat: 5, type: 0 },
    { x: 289547.6230692871, y: 2760340.3820174825, z: 24, mat: 4, type: 0 },
    { x: 289646.49324967625, y: 2760340.6674568546, z: 24, mat: 4, type: 0 },
    { x: 289646.20308925654, y: 2760441.0458797705, z: 24, mat: 5, type: 0 },
    { x: 289547.33363250515, y: 2760440.760432784, z: 24, mat: 5, type: 0 },
    { x: 289547.6230692871, y: 2760340.3820174825, z: 23, mat: 4, type: 0 },
    { x: 289646.49324967625, y: 2760340.6674568546, z: 23, mat: 4, type: 0 },
    { x: 289646.20308925654, y: 2760441.0458797705, z: 23, mat: 4, type: 0 },
    { x: 289547.33363250515, y: 2760440.760432784, z: 23, mat: 4, type: 0 },
]
let SAMPLE_ELES = [
    { nodes: [1, 2, 3, 4, 5, 6, 7, 8] },
    { nodes: [9, 10, 11, 12, 1, 2, 3, 4] },
    { nodes: [13, 14, 15, 16, 9, 10, 11, 12] },
    { nodes: [17, 18, 19, 20, 13, 14, 15, 16] },
    { nodes: [21, 22, 23, 24, 17, 18, 19, 20] },
]

//mesh.vtk 內對應之各行(POINTS前24行, CELLS前5行, mat前24行)
let EXP_POINTS = [
    '289547.6230692871 2760340.3820174825 27',
    '289646.49324967625 2760340.6674568546 27',
    '289646.20308925654 2760441.0458797705 27',
    '289547.33363250515 2760440.760432784 27',
    '289547.6230692871 2760340.3820174825 28',
    '289646.49324967625 2760340.6674568546 28',
    '289646.20308925654 2760441.0458797705 28',
    '289547.33363250515 2760440.760432784 28',
    '289547.6230692871 2760340.3820174825 26',
    '289646.49324967625 2760340.6674568546 26',
    '289646.20308925654 2760441.0458797705 26',
    '289547.33363250515 2760440.760432784 26',
    '289547.6230692871 2760340.3820174825 25',
    '289646.49324967625 2760340.6674568546 25',
    '289646.20308925654 2760441.0458797705 25',
    '289547.33363250515 2760440.760432784 25',
    '289547.6230692871 2760340.3820174825 24',
    '289646.49324967625 2760340.6674568546 24',
    '289646.20308925654 2760441.0458797705 24',
    '289547.33363250515 2760440.760432784 24',
    '289547.6230692871 2760340.3820174825 23',
    '289646.49324967625 2760340.6674568546 23',
    '289646.20308925654 2760441.0458797705 23',
    '289547.33363250515 2760440.760432784 23',
]
let EXP_CELLS = [
    '8 0 1 2 3 4 5 6 7',
    '8 8 9 10 11 0 1 2 3',
    '8 12 13 14 15 8 9 10 11',
    '8 16 17 18 19 12 13 14 15',
    '8 20 21 22 23 16 17 18 19',
]
let EXP_MATS = ['4', '4', '5', '5', '4', '4', '5', '5', '4', '4', '5', '5', '4', '4', '5', '5', '4', '4', '5', '5', '4', '4', '4', '4']
let EXP_TYPES = EXP_MATS.map(() => '0')


function clone(v) {
    return JSON.parse(JSON.stringify(v))
}


function mkMne(name) {
    let m = { nodes: clone(SAMPLE_NODES), eles: clone(SAMPLE_ELES) }
    if (name !== undefined) {
        m.name = name
    }
    return m
}


function expectText(name, pts, cells, mats, types) {
    let nd = pts.length
    let ne = cells.length
    return [
        '# vtk DataFile Version 4.2',
        name,
        'ASCII',
        'DATASET UNSTRUCTURED_GRID',
        `POINTS ${nd} float`,
        ...pts,
        `CELLS ${ne} ${9 * ne}`,
        ...cells,
        `CELL_TYPES ${ne}`,
        ...cells.map(() => '12'),
        `POINT_DATA ${nd}`,
        'SCALARS mat int 1',
        'LOOKUP_TABLE default',
        ...mats,
        'SCALARS type int 1',
        'LOOKUP_TABLE default',
        ...types,
    ].join('\n') + '\n'
}


function expectSample(name) {
    return expectText(name, EXP_POINTS, EXP_CELLS, EXP_MATS, EXP_TYPES)
}


//約2.7 MB之網格與其預期文字, 使寫出分為3段(每段約1 MB); 各節點之z逐筆相異
let BIG_ND = 60000
function mkBig() {
    let nodes = []
    for (let i = 0; i < BIG_ND; i++) {
        nodes.push({ x: 289547.6230692871, y: 2760340.3820174825, z: i, mat: i % 5, type: i % 3 })
    }
    return { name: 'big', nodes, eles: clone(SAMPLE_ELES) }
}
function expectBig() {
    let is = Array.from({ length: BIG_ND }, (_, i) => i)
    return expectText('big', is.map((i) => `289547.6230692871 2760340.3820174825 ${i}`), EXP_CELLS, is.map((i) => `${i % 5}`), is.map((i) => `${i % 3}`))
}
let BIG_WRITES = 3


//包裝fs.createWriteStream, 每次寫入串流時以其字元數呼叫on
function spyWrites(createWriteStream, on) {
    return function(fpw, opt) {
        let s = createWriteStream.call(this, fpw, opt)
        let write = s.write.bind(s)
        s.write = (...args) => {
            on(args[0].length)
            return write(...args)
        }
        return s
    }
}


//分段界線用之網格與其預期文字: 各座標列連同換行皆64字元(1 MB恰為16384列), 惟shorts所列者少1字元; name之長度使第1個座標列始於64之倍數
//  total有給時, 增加mat之位數使全文恰為該字元數
let MB = 1024 * 1024
function mkAligned(nd, shorts, total) {
    let zs = Array.from({ length: nd }, (_, i) => `${100000 + i}.12345678${shorts.includes(i) ? '' : '9'}`)
    let pts = zs.map((z) => `-1.1754943508222875e-38 1.1754943508222875e-38 ${z}`)
    let mats = zs.map(() => '1')
    let types = zs.map(() => '2')
    let name = 'n'.repeat(64 - expectText('', pts, EXP_CELLS, mats, types).indexOf(pts[0]) % 64)
    let lack = total === undefined ? 0 : total - expectText(name, pts, EXP_CELLS, mats, types).length
    for (let i = 0; lack > 0; i++) {
        let d = Math.min(8, lack)
        mats[i] = `1${'0'.repeat(d)}`
        lack -= d
    }
    let nodes = zs.map((z, i) => ({ x: -1.1754943508222875e-38, y: 1.1754943508222875e-38, z: Number(z), mat: Number(mats[i]), type: 2 }))
    return { mne: { name, nodes, eles: clone(SAMPLE_ELES) }, exp: expectText(name, pts, EXP_CELLS, mats, types) }
}


//assert.rejects之驗證函數: 須為Error且訊息全文相同(訊息不回顯輸入值)
function isErr(msg) {
    return (err) => {
        assert.ok(err instanceof Error, 'rejection should be an Error')
        assert.strictEqual(err.message, msg)
        return true
    }
}


let MSG_SEG = `must be a single file or folder name (no path separators, not '.' or '..', no control characters or <>:"|?*, no trailing dot or space, not a Windows reserved device name)`


describe('write', function() {

    before(function() {
        fs.rmSync(fdRoot, { recursive: true, force: true })
        fs.mkdirSync(fdRoot, { recursive: true })
    })

    after(function() {
        fs.rmSync(fdRoot, { recursive: true, force: true })
        try {
            fs.rmdirSync(path.dirname(fdRoot)) //上層 _tmp 為空才移除(非空代表他測試使用中, 不動)
        }
        catch (err) {}
    })

    describe('characterization: valid input is written as before (data from the real sample)', function() {

        it('single object: exact bytes, resolves undefined, name goes to the header line', async function() {
            let fd = mkd()
            let fp = path.join(fd, 'a.vtk')
            let r = await wmv.writeVtk({ name: 'mesh', ...mkMne() }, fp)
            assert.strictEqual(r, undefined)
            assert.strictEqual(rd(fp), expectSample('mesh'))
            assert.deepStrictEqual(ls(fd), ['a.vtk'])
        })

        it('array with one element is written to fpOut itself (no name suffix)', async function() {
            let fd = mkd()
            let fp = path.join(fd, 'a.vtk')
            await wmv.writeVtk([mkMne('mesh')], fp)
            assert.strictEqual(rd(fp), expectSample('mesh'))
            assert.deepStrictEqual(ls(fd), ['a.vtk'])
        })

        it('array with several elements: one file per element named <name>_<elementName>.<ext>', async function() {
            let fd = mkd()
            let fp = path.join(fd, 'a.vtk')
            await wmv.writeVtk([mkMne('p1'), mkMne('p2'), mkMne('q 3')], fp)
            assert.deepStrictEqual(ls(fd), ['a_p1.vtk', 'a_p2.vtk', 'a_q 3.vtk'])
            assert.strictEqual(rd(path.join(fd, 'a_p1.vtk')), expectSample('p1'))
            assert.strictEqual(rd(path.join(fd, 'a_p2.vtk')), expectSample('p2'))
            assert.strictEqual(rd(path.join(fd, 'a_q 3.vtk')), expectSample('q 3'))
        })

        it('the header name keeps spaces, punctuation and non-ASCII characters', async function() {
            let fd = mkd()
            let fp = path.join(fd, 'a.vtk')
            await wmv.writeVtk(mkMne('網格 1: a<b>'), fp)
            assert.strictEqual(rd(fp), expectSample('網格 1: a<b>'))
        })

        it('node mat and type default to 0 when absent', async function() {
            let fd = mkd()
            let fp = path.join(fd, 'a.vtk')
            let m = mkMne('mesh')
            m.nodes.forEach((n) => {
                delete n.mat
                delete n.type
            })
            await wmv.writeVtk(m, fp)
            assert.strictEqual(rd(fp), expectText('mesh', EXP_POINTS, EXP_CELLS, EXP_MATS.map(() => '0'), EXP_TYPES))
        })

        it('node mat and type values other than the sample are written as given', async function() {
            let fd = mkd()
            let fp = path.join(fd, 'a.vtk')
            let m = mkMne('mesh')
            m.nodes[0].mat = 0
            m.nodes[1].mat = 6
            m.nodes[2].type = 3
            await wmv.writeVtk(m, fp)
            let mats = EXP_MATS.slice()
            mats[0] = '0'
            mats[1] = '6'
            let types = EXP_TYPES.slice()
            types[2] = '3'
            assert.strictEqual(rd(fp), expectText('mesh', EXP_POINTS, EXP_CELLS, mats, types))
        })

        it('extra keys on nodes and eles are ignored', async function() {
            let fd = mkd()
            let fp = path.join(fd, 'a.vtk')
            let m = mkMne('mesh')
            m.nodes.forEach((n, i) => {
                n.indn = i + 1
                n.key = `k-${i}`
                n.active = 0
            })
            m.eles.forEach((e, i) => {
                e.inde = i + 1
                e.mat = 4
            })
            await wmv.writeVtk(m, fp)
            assert.strictEqual(rd(fp), expectSample('mesh'))
        })

        it('coordinates are written with the default number formatting (negative, fraction, exponent)', async function() {
            let fd = mkd()
            let fp = path.join(fd, 'a.vtk')
            let m = mkMne('mesh')
            m.nodes[0].x = -0.5
            m.nodes[0].y = 1e-7
            m.nodes[0].z = 0
            m.nodes[1].x = 1e21
            await wmv.writeVtk(m, fp)
            let pts = EXP_POINTS.slice()
            pts[0] = '-0.5 1e-7 0'
            pts[1] = '1e+21 2760340.6674568546 27'
            assert.strictEqual(rd(fp), expectText('mesh', pts, EXP_CELLS, EXP_MATS, EXP_TYPES))
        })

        it('numeric strings in canonical form are written like the numbers they denote', async function() {
            let fd = mkd()
            let fp = path.join(fd, 'a.vtk')
            let m = mkMne('mesh')
            m.nodes[0].x = '289547.6230692871'
            m.nodes[0].z = '27'
            m.eles[0].nodes = ['1', '2', '3', '4', '5', '6', '7', '8']
            await wmv.writeVtk(m, fp)
            assert.strictEqual(rd(fp), expectSample('mesh'))
        })

        it('an existing target file is replaced', async function() {
            let fd = mkd()
            let fp = path.join(fd, 'a.vtk')
            fs.writeFileSync(fp, 'OLD CONTENT\n'.repeat(1000))
            await wmv.writeVtk(mkMne('mesh'), fp)
            assert.strictEqual(rd(fp), expectSample('mesh'))
            assert.deepStrictEqual(ls(fd), ['a.vtk'])
        })

        it('mnes, nodes and eles must be non-empty', async function() {
            let fd = mkd()
            let fp = path.join(fd, 'a.vtk')
            for (let v of [undefined, null, [], {}, 'abc', 5, true]) {
                await assert.rejects(wmv.writeVtk(v, fp), isErr('invalid mnes: must be a non-empty object or array'))
            }
            for (let v of [undefined, null, [], {}, 'abc', 5]) {
                await assert.rejects(wmv.writeVtk({ name: 'a', nodes: v, eles: SAMPLE_ELES }, fp), isErr('invalid mnes[0].nodes: must be a non-empty array'))
                await assert.rejects(wmv.writeVtk([mkMne('a'), { name: 'b', nodes: SAMPLE_NODES, eles: v }], fp), isErr('invalid mnes[1].eles: must be a non-empty array'))
            }
            await assert.rejects(wmv.writeVtk({ name: 'a', eles: SAMPLE_ELES }, fp), isErr('invalid mnes[0].nodes: must be a non-empty array'))
            await assert.rejects(wmv.writeVtk({ name: 'a', nodes: SAMPLE_NODES }, fp), isErr('invalid mnes[0].eles: must be a non-empty array'))
            assert.deepStrictEqual(ls(fd), [])
        })

        it('a missing parent folder rejects and creates nothing', async function() {
            let fd = mkd()
            let fp = path.join(fd, 'nofolder', 'a.vtk')
            await assert.rejects(wmv.writeVtk(mkMne('mesh'), fp))
            assert.deepStrictEqual(ls(fd), [])
        })

    })

    describe('invalid coordinates are rejected before any file is created (H5)', function() {

        let bads = [
            ['null', null],
            ['NaN', NaN],
            ['Infinity', Infinity],
            ['-Infinity', -Infinity],
            ['non-numeric string', 'abc'],
            ['empty string', ''],
            ['marker string', '-'],
            ['hex string', '0x10'],
            ['overflowing string', '1e400'],
            ['boolean', true],
            ['object', {}],
            ['array', [1]],
            ['undefined value', undefined],
            ['BigInt', 10n],
            ['Number wrapper object', new Number(1)], // eslint-disable-line no-new-wrappers
            ['string Infinity', 'Infinity'],
            ['string true', 'true'],
            ['marker string NP', 'NP'],
        ]

        for (let k of ['x', 'y', 'z']) {
            for (let [title, v] of bads) {
                it(`${k} = ${title}`, async function() {
                    let fd = mkd()
                    let fp = path.join(fd, 'a.vtk')
                    let m = mkMne('mesh')
                    m.nodes[3][k] = v
                    await assert.rejects(wmv.writeVtk(m, fp), isErr(`invalid mnes[0].nodes[3].${k}: must be a valid number`))
                    assert.deepStrictEqual(ls(fd), [])
                })
            }
        }

        it('a missing coordinate key is invalid (not written as 0)', async function() {
            let fd = mkd()
            let fp = path.join(fd, 'a.vtk')
            let m = mkMne('mesh')
            delete m.nodes[5].y
            await assert.rejects(wmv.writeVtk(m, fp), isErr('invalid mnes[0].nodes[5].y: must be a valid number'))
            assert.deepStrictEqual(ls(fd), [])
        })

        it('a node that is not an object is invalid', async function() {
            let fd = mkd()
            let fp = path.join(fd, 'a.vtk')
            for (let v of [null, 5, 'abc', [1, 2, 3]]) {
                let m = mkMne('mesh')
                m.nodes[2] = v
                await assert.rejects(wmv.writeVtk(m, fp), isErr('invalid mnes[0].nodes[2].x: must be a valid number'))
            }
            assert.deepStrictEqual(ls(fd), [])
        })

        it('the index in the message is that of the first invalid node and of the mne in the array', async function() {
            let fd = mkd()
            let fp = path.join(fd, 'a.vtk')
            let m2 = mkMne('b')
            m2.nodes[7].z = null
            m2.nodes[9].z = null
            await assert.rejects(wmv.writeVtk([mkMne('a'), m2], fp), isErr('invalid mnes[1].nodes[7].z: must be a valid number'))
            assert.deepStrictEqual(ls(fd), [])
        })

        it('numeric strings with surrounding spaces or exponent are accepted and written as the number they denote', async function() {
            let fd = mkd()
            let fp = path.join(fd, 'a.vtk')
            let m = mkMne('mesh')
            m.nodes[0].x = ' 289547.6230692871 '
            m.nodes[0].y = '2.7603403820174825e6'
            m.nodes[0].z = '+27'
            await wmv.writeVtk(m, fp)
            assert.strictEqual(rd(fp), expectSample('mesh'))
        })

    })

    describe('invalid node mat and type are rejected before any file is created', function() {

        let bads = [
            ['null', null],
            ['NaN', NaN],
            ['Infinity', Infinity],
            ['fraction', 1.5],
            ['non-numeric string', 'abc'],
            ['empty string', ''],
            ['boolean', false],
            ['object', {}],
            ['array', [1]],
            ['beyond the safe integers', 1e21],
            ['string beyond the safe integers', '9007199254740993'],
            ['BigInt', 10n],
            ['Number wrapper object', new Number(1)], // eslint-disable-line no-new-wrappers
        ]

        for (let k of ['mat', 'type']) {
            for (let [title, v] of bads) {
                it(`${k} = ${title}`, async function() {
                    let fd = mkd()
                    let fp = path.join(fd, 'a.vtk')
                    let m = mkMne('mesh')
                    m.nodes[4][k] = v
                    await assert.rejects(wmv.writeVtk(m, fp), isErr(`invalid mnes[0].nodes[4].${k}: must be an integer`))
                    assert.deepStrictEqual(ls(fd), [])
                })
            }
        }

        it('an integer string is accepted and written as the integer', async function() {
            let fd = mkd()
            let fp = path.join(fd, 'a.vtk')
            let m = mkMne('mesh')
            m.nodes[0].mat = ' 4 '
            m.nodes[1].type = '7'
            await wmv.writeVtk(m, fp)
            let types = EXP_TYPES.slice()
            types[1] = '7'
            assert.strictEqual(rd(fp), expectText('mesh', EXP_POINTS, EXP_CELLS, EXP_MATS, types))
        })

    })

    describe('invalid element nodes are rejected before any file is created (H5)', function() {

        let MSG_ARR = (i) => `invalid mnes[0].eles[${i}].nodes: must be an array of 8 node numbers`
        let MSG_NO = (i, j) => `invalid mnes[0].eles[${i}].nodes[${j}]: must be a node number (an integer from 1 to the number of nodes)`

        it('nodes missing', async function() {
            let fd = mkd()
            let fp = path.join(fd, 'a.vtk')
            let m = mkMne('mesh')
            delete m.eles[1].nodes
            await assert.rejects(wmv.writeVtk(m, fp), isErr(MSG_ARR(1)))
            assert.deepStrictEqual(ls(fd), [])
        })

        it('ele is not an object', async function() {
            let fd = mkd()
            let fp = path.join(fd, 'a.vtk')
            for (let v of [null, 5, 'abc', [1, 2, 3, 4, 5, 6, 7, 8]]) {
                let m = mkMne('mesh')
                m.eles[2] = v
                await assert.rejects(wmv.writeVtk(m, fp), isErr(MSG_ARR(2)))
            }
            assert.deepStrictEqual(ls(fd), [])
        })

        it('nodes is not an array', async function() {
            let fd = mkd()
            let fp = path.join(fd, 'a.vtk')
            for (let v of [null, '12345678', 12345678, { 0: 1, length: 8 }, true]) {
                let m = mkMne('mesh')
                m.eles[0].nodes = v
                await assert.rejects(wmv.writeVtk(m, fp), isErr(MSG_ARR(0)))
            }
            assert.deepStrictEqual(ls(fd), [])
        })

        it('nodes count is not 8', async function() {
            let fd = mkd()
            let fp = path.join(fd, 'a.vtk')
            for (let vs of [[], [1], [1, 2, 3, 4, 5, 6, 7], [1, 2, 3, 4, 5, 6, 7, 8, 9]]) {
                let m = mkMne('mesh')
                m.eles[3].nodes = vs
                await assert.rejects(wmv.writeVtk(m, fp), isErr(MSG_ARR(3)))
            }
            assert.deepStrictEqual(ls(fd), [])
        })

        it('a node number that is not an integer from 1 to the number of nodes', async function() {
            let fd = mkd()
            let fp = path.join(fd, 'a.vtk')
            let nd = SAMPLE_NODES.length
            for (let v of [null, undefined, NaN, Infinity, 0, -1, 1.5, nd + 1, 'abc', '', true, {}, [1], 10n, new Number(2), '1.5', 1e21]) { // eslint-disable-line no-new-wrappers
                let m = mkMne('mesh')
                m.eles[4].nodes[5] = v
                await assert.rejects(wmv.writeVtk(m, fp), isErr(MSG_NO(4, 5)))
            }
            assert.deepStrictEqual(ls(fd), [])
        })

        it('every one of the 8 positions is checked (first and last included)', async function() {
            let fd = mkd()
            let fp = path.join(fd, 'a.vtk')
            let nd = SAMPLE_NODES.length
            for (let k = 0; k < 8; k++) {
                for (let v of [null, 0, nd + 1]) {
                    let m = mkMne('mesh')
                    m.eles[1].nodes[k] = v
                    await assert.rejects(wmv.writeVtk(m, fp), isErr(MSG_NO(1, k)))
                }
            }
            assert.deepStrictEqual(ls(fd), [])
        })

        it('the boundary node numbers 1 and the number of nodes are accepted', async function() {
            let fd = mkd()
            let fp = path.join(fd, 'a.vtk')
            let m = mkMne('mesh')
            m.eles[0].nodes = [1, 24, 1, 24, 1, 24, 1, 24]
            await wmv.writeVtk(m, fp)
            let cells = EXP_CELLS.slice()
            cells[0] = '8 0 23 0 23 0 23 0 23'
            assert.strictEqual(rd(fp), expectText('mesh', EXP_POINTS, cells, EXP_MATS, EXP_TYPES))
        })

        it('the first invalid element is reported, also across the array', async function() {
            let fd = mkd()
            let fp = path.join(fd, 'a.vtk')
            let m2 = mkMne('b')
            m2.eles[1].nodes = [1, 2, 3]
            m2.eles[2].nodes = [1, 2, 3]
            await assert.rejects(wmv.writeVtk([mkMne('a'), m2], fp), isErr('invalid mnes[1].eles[1].nodes: must be an array of 8 node numbers'))
            assert.deepStrictEqual(ls(fd), [])
        })

    })

    describe('the whole batch is validated before the first file is written', function() {

        it('an invalid third element leaves no file of the first two', async function() {
            let fd = mkd()
            let fp = path.join(fd, 'a.vtk')
            let m3 = mkMne('c')
            m3.nodes[0].x = null
            await assert.rejects(wmv.writeVtk([mkMne('a'), mkMne('b'), m3], fp), isErr('invalid mnes[2].nodes[0].x: must be a valid number'))
            assert.deepStrictEqual(ls(fd), [])
        })

        it('an invalid name of the third element leaves no file of the first two', async function() {
            let fd = mkd()
            let fp = path.join(fd, 'a.vtk')
            await assert.rejects(wmv.writeVtk([mkMne('a'), mkMne('b'), mkMne('x/y')], fp), isErr(`invalid mnes[2].name: ${MSG_SEG}`))
            assert.deepStrictEqual(ls(fd), [])
        })

    })

    describe('name: fallback and containment', function() {

        it('missing, empty or non-string name falls back to the 1-based index (single object: header line)', async function() {
            let fd = mkd()
            let n = 0
            for (let v of [undefined, '', 5, null, true, {}, ['a']]) {
                n++
                let fp = path.join(fd, `s${n}.vtk`)
                let m = mkMne()
                if (v !== undefined) {
                    m.name = v
                }
                await wmv.writeVtk(m, fp)
                assert.strictEqual(rd(fp), expectSample('1'))
            }
            assert.strictEqual(ls(fd).length, 7)
        })

        it('missing names in an array fall back to the index of the element, used in the file name and header line', async function() {
            let fd = mkd()
            let fp = path.join(fd, 'a.vtk')
            await wmv.writeVtk([mkMne(), mkMne('b'), mkMne('')], fp)
            assert.deepStrictEqual(ls(fd), ['a_1.vtk', 'a_3.vtk', 'a_b.vtk'])
            assert.strictEqual(rd(path.join(fd, 'a_1.vtk')), expectSample('1'))
            assert.strictEqual(rd(path.join(fd, 'a_b.vtk')), expectSample('b'))
            assert.strictEqual(rd(path.join(fd, 'a_3.vtk')), expectSample('3'))
        })

        it('in an array a name must be a single file name: separators, drive, dots, reserved names are rejected', async function() {
            let fd = mkd()
            let fdIn = path.join(fd, 'out')
            fs.mkdirSync(fdIn)
            let fp = path.join(fdIn, 'a.vtk')
            let names = ['../x', '..', '.', 'a/b', 'a\\b', '..\\x', '/x', 'C:\\x', 'a:b', 'a?b', 'a*b', 'a<b', 'a"b', 'a|b', 'nul', 'con', 'a.', 'a ', 'a\nb', 'a\tb', 'a\x1fb']
            for (let name of names) {
                await assert.rejects(wmv.writeVtk([mkMne('ok'), mkMne(name)], fp), isErr(`invalid mnes[1].name: ${MSG_SEG}`))
            }
            await assert.rejects(wmv.writeVtk([mkMne('ok'), mkMne('a\x00b')], fp), isErr('invalid mnes[1].name: must not contain a NUL character'))
            assert.deepStrictEqual(ls(fdIn), [])
            assert.deepStrictEqual(ls(fd), ['out'])
        })

        it('in an array the output file name keeps dots of the base name; an existing folder of that name is rejected', async function() {
            let fd = mkd()
            let fp = path.join(fd, 'a.b.vtk')
            await wmv.writeVtk([mkMne('p'), mkMne('q')], fp)
            assert.deepStrictEqual(ls(fd), ['a.b_p.vtk', 'a.b_q.vtk'])
            fs.mkdirSync(path.join(fd, 'a.b_r.vtk'))
            await assert.rejects(wmv.writeVtk([mkMne('s'), mkMne('r')], fp), isErr('invalid mnes[1].name: must not match an existing folder'))
            assert.deepStrictEqual(ls(fd), ['a.b_p.vtk', 'a.b_q.vtk', 'a.b_r.vtk'])
        })

        it('in an array, an output file name without an extension: <name>_<element name>, without a dot at the end; the same contents as with an extension', async function() {
            let fd = mkd()
            await wmv.writeVtk([mkMne('p'), mkMne('q')], path.join(fd, 'x'))
            await wmv.writeVtk([mkMne('p'), mkMne('q')], path.join(fd, 'y.vtk'))
            await wmv.writeVtk(mkMne('p'), path.join(fd, 'z'))
            assert.deepStrictEqual(ls(fd), ['x_p', 'x_q', 'y_p.vtk', 'y_q.vtk', 'z'])
            assert.strictEqual(rd(path.join(fd, 'x_p')), rd(path.join(fd, 'y_p.vtk')))
            assert.strictEqual(rd(path.join(fd, 'x_q')), rd(path.join(fd, 'y_q.vtk')))
        })

        it('a single object: a name with a line break or control character is rejected (it would corrupt the header)', async function() {
            let fd = mkd()
            let fp = path.join(fd, 'a.vtk')
            for (let name of ['a\nPOINTS 1 float', 'a\rb', 'a\x00b', 'a\x1fb', 'a\tb']) {
                await assert.rejects(wmv.writeVtk(mkMne(name), fp), isErr('invalid mnes[0].name: must be a single-line string without control characters'))
            }
            assert.deepStrictEqual(ls(fd), [])
        })

        it('a single object: separators in the name are harmless (header only) and accepted', async function() {
            let fd = mkd()
            let fp = path.join(fd, 'a.vtk')
            await wmv.writeVtk(mkMne('../x/y\\z'), fp)
            assert.strictEqual(rd(fp), expectSample('../x/y\\z'))
            assert.deepStrictEqual(ls(fd), ['a.vtk'])
        })

        it('an array with one element is a single write: its name is only a header line', async function() {
            let fd = mkd()
            let fp = path.join(fd, 'a.vtk')
            await wmv.writeVtk([mkMne('../x')], fp)
            assert.strictEqual(rd(fp), expectSample('../x'))
            assert.deepStrictEqual(ls(fd), ['a.vtk'])
        })

        it('two elements resolving to the same file are rejected before any file is written', async function() {
            let fd = mkd()
            let fp = path.join(fd, 'a.vtk')
            await assert.rejects(wmv.writeVtk([mkMne('p'), mkMne('p')], fp), isErr('invalid mnes[1].name: must be unique among the output files'))
            await assert.rejects(wmv.writeVtk([mkMne('2'), mkMne()], fp), isErr('invalid mnes[1].name: must be unique among the output files'))
            assert.deepStrictEqual(ls(fd), [])
        })

        it('names differing only by case collide on Windows and macOS', async function() {
            if (process.platform !== 'win32' && process.platform !== 'darwin') {
                this.skip() //僅Windows與macOS之檔案系統預設不分大小寫
            }
            let fd = mkd()
            let fp = path.join(fd, 'a.vtk')
            await assert.rejects(wmv.writeVtk([mkMne('p'), mkMne('P')], fp), isErr('invalid mnes[1].name: must be unique among the output files'))
            assert.deepStrictEqual(ls(fd), [])
        })

        it('the case-insensitive rule is decided by the platform (Windows and macOS), whatever the host', async function() {
            let fd = mkd()
            let fp = path.join(fd, 'a.vtk')
            let desc = Object.getOwnPropertyDescriptor(process, 'platform')
            try {
                for (let pf of ['win32', 'darwin']) {
                    Object.defineProperty(process, 'platform', { value: pf, configurable: true })
                    //重複判定先於寫檔, 故模擬平台時不會寫出任何檔案
                    await assert.rejects(wmv.writeVtk([mkMne('p'), mkMne('P')], fp), isErr('invalid mnes[1].name: must be unique among the output files'))
                }
            }
            finally {
                Object.defineProperty(process, 'platform', desc)
            }
            assert.strictEqual(process.platform, desc.value)
            assert.deepStrictEqual(ls(fd), [])
        })

        it('names differing only by case are distinct elsewhere', async function() {
            if (process.platform === 'win32' || process.platform === 'darwin') {
                this.skip()
            }
            let fd = mkd()
            let fp = path.join(fd, 'a.vtk')
            await wmv.writeVtk([mkMne('p'), mkMne('P')], fp)
            assert.deepStrictEqual(ls(fd), ['a_P.vtk', 'a_p.vtk'])
        })

    })

    describe('fpOut: invalid target is rejected before any file is created', function() {

        it('not a non-empty string, or containing NUL', async function() {
            let fd = mkd()
            for (let v of [undefined, null, '', 5, {}, 'a\x00b']) {
                await assert.rejects(wmv.writeVtk(mkMne('mesh'), v), isErr(v === 'a\x00b' ? 'invalid fpOut: must not contain a NUL character' : 'invalid fpOut: must be a non-empty string'))
                await assert.rejects(wmv.writeVtk([mkMne('a'), mkMne('b')], v), isErr(v === 'a\x00b' ? 'invalid fpOut: must not contain a NUL character' : 'invalid fpOut: must be a non-empty string'))
            }
            assert.deepStrictEqual(ls(fd), [])
        })

        it('a blank string', async function() {
            for (let v of [' ', '   ', '\t']) {
                await assert.rejects(wmv.writeVtk(mkMne('mesh'), v), isErr('invalid fpOut: must be a non-blank string'))
            }
        })

        it('on Windows, a name in the path that ends with a dot or a space, or is a reserved name without an extension: nothing is written, not even a temporary file', async function() {
            if (process.platform !== 'win32') {
                this.skip()
            }
            let fd = mkd()
            let real = fs.createWriteStream
            let n = 0
            fs.createWriteStream = (...args) => {
                n++
                return real(...args)
            }
            try {
                for (let name of ['a.', 'a ', 'nul', 'COM1', 'sub./a.vtk', 'nul/a.vtk']) {
                    for (let mnes of [mkMne('m'), [mkMne('a'), mkMne('b')]]) {
                        await assert.rejects(wmv.writeVtk(mnes, `${fd}${path.sep}${name}`), isErr('invalid fpOut: must not contain a name that is reserved on Windows or ends with a dot or space'))
                    }
                }
            }
            finally {
                fs.createWriteStream = real
            }
            assert.strictEqual(n, 0)
            assert.deepStrictEqual(ls(fd), [])
        })

        it('a reserved name with an extension can be written (nul.txt)', async function() {
            let fd = mkd()
            await wmv.writeVtk(mkMne('mesh'), path.join(fd, 'nul.txt'))
            assert.deepStrictEqual(ls(fd), ['nul.txt'])
        })

        it('an existing folder, or a path ending with a separator', async function() {
            let fd = mkd()
            let fdSub = path.join(fd, 'sub')
            fs.mkdirSync(fdSub)
            for (let v of [fdSub, `${fdSub}${path.sep}`, `${fdSub}/`, path.join(fd, 'new') + path.sep, path.join(fd, 'new') + '/']) {
                await assert.rejects(wmv.writeVtk(mkMne('mesh'), v), isErr('invalid fpOut: must be a file path'))
            }
            assert.deepStrictEqual(ls(fd), ['sub'])
            assert.deepStrictEqual(ls(fdSub), [])
        })

        it('a path with a ".." segment is resolved first: the target is written where it points and no intermediate folder is created', async function() {
            let fd = mkd()
            let fp = `${fd}${path.sep}missing${path.sep}..${path.sep}a.vtk` //path.join會先正規化, 故以字串組合保留 ..
            await wmv.writeVtk(mkMne('mesh'), fp)
            assert.deepStrictEqual(ls(fd), ['a.vtk'])
            assert.strictEqual(rd(path.join(fd, 'a.vtk')), expectSample('mesh'))
            await wmv.writeVtk([mkMne('p'), mkMne('q')], fp)
            assert.deepStrictEqual(ls(fd), ['a.vtk', 'a_p.vtk', 'a_q.vtk'])
        })

    })

    describe('writing is all-or-nothing per file (no half file, no temporary file left)', function() {

        it('success leaves only the target (no temporary file)', async function() {
            let fd = mkd()
            let fp = path.join(fd, 'a.vtk')
            await wmv.writeVtk(mkMne('mesh'), fp)
            assert.deepStrictEqual(ls(fd), ['a.vtk'])
        })

        it('the text is written in parts of about 1 MB, with a turn of the event loop after each (not one write per line, not the whole file at once)', async function() {
            let fd = mkd()
            let fp = path.join(fd, 'a.vtk')
            let createWriteStream = fs.createWriteStream
            let turn = 0
            let bStop = false
            let next = () => {
                turn++
                if (!bStop) {
                    setImmediate(next)
                }
            }
            let ws = []
            fs.createWriteStream = spyWrites(createWriteStream, (len) => ws.push({ turn, len }))
            try {
                setImmediate(next)
                await wmv.writeVtk(mkBig(), fp)
            }
            finally {
                bStop = true
                fs.createWriteStream = createWriteStream
            }
            let exp = expectBig()
            assert.ok(rd(fp) === exp, 'written text differs')
            assert.strictEqual(ws.length, BIG_WRITES)
            assert.strictEqual(ws.reduce((t, w) => t + w.len, 0), exp.length)
            for (let i = 0; i < ws.length; i++) {
                assert.ok(ws[i].len <= 1024 * 1024 + 100, `part ${i}: ${ws[i].len} characters`) //1 MB加至多一行
                assert.ok(i === 0 || ws[i].turn > ws[i - 1].turn, `part ${i} is written in a later turn of the event loop`)
            }
        })

        it('a part ends at the first line that reaches 1 MB; a text of exactly 1 MB is one part, with nothing after it', async function() {
            let fd = mkd()
            let ms = [
                [mkAligned(Math.floor((MB - 1000) / 68), [], MB), () => [MB]], //每個節點共68字元(座標64, mat與type各2)
                [mkAligned(33000, []), (n) => [MB, MB, n - 2 * MB]], //恰滿1 MB即寫
                [mkAligned(33000, [100, 20000]), (n) => [MB + 63, MB + 63, n - 2 * (MB + 63)]], //差1字元者多取一列
            ]
            for (let i = 0; i < ms.length; i++) {
                let [{ mne, exp }, lens] = ms[i]
                let fp = path.join(fd, `${i}.vtk`)
                let createWriteStream = fs.createWriteStream
                let ws = []
                fs.createWriteStream = spyWrites(createWriteStream, (len) => ws.push(len))
                try {
                    await wmv.writeVtk(mne, fp)
                }
                finally {
                    fs.createWriteStream = createWriteStream
                }
                assert.ok(rd(fp) === exp, `mesh ${i}: written text differs`)
                let partLens = lens(exp.length)
                assert.strictEqual(ws.length, partLens.length, `mesh ${i}: number of parts`) //先比筆數: 逐行寫入者有數萬筆, 直接比較陣列會耗盡記憶體
                assert.deepStrictEqual(ws, partLens, `mesh ${i}`)
            }
        })

        it('a synchronous throw while writing, whatever the value thrown, still ends the stream, removes the temporary file and keeps the old target', async function() {
            let createWriteStream = fs.createWriteStream
            let exp = expectBig()
            for (let v of [new Error('injected sync failure'), null, undefined]) {
                for (let at of [1, 2, BIG_WRITES]) { //於第1段、中間、最後一段之寫入各拋一次(檢測已通過)
                    let fd = mkd()
                    let fp = path.join(fd, 'a.vtk')
                    fs.writeFileSync(fp, 'OLD CONTENT\n')
                    let streams = []
                    let thrown = 0
                    fs.createWriteStream = function(fpw, opt) {
                        let s = createWriteStream.call(this, fpw, opt)
                        streams.push(s)
                        let write = s.write.bind(s)
                        let n = 0
                        s.write = (...args) => {
                            n++
                            if (n === at) {
                                thrown++
                                throw v
                            }
                            return write(...args)
                        }
                        return s
                    }
                    let got = null
                    try {
                        await wmv.writeVtk(mkBig(), fp).then(() => {
                            got = 'resolved'
                        }, (err) => {
                            got = { err }
                        })
                    }
                    finally {
                        fs.createWriteStream = createWriteStream
                    }
                    assert.strictEqual(thrown, 1)
                    assert.ok(got !== 'resolved', `must not resolve when ${v} is thrown at write ${at}`)
                    assert.ok(got.err === v, 'rejects with the thrown value itself')
                    assert.strictEqual(rd(fp), 'OLD CONTENT\n')
                    assert.deepStrictEqual(ls(fd), ['a.vtk'])
                    assert.deepStrictEqual(streams.map((s) => s.closed), [true])
                    await wmv.writeVtk(mkBig(), fp) //其後可再寫同一目標
                    assert.ok(rd(fp) === exp, 'written text differs')
                }
            }
        })

        it('a target name near the limit of one path segment (255) can be written: the temporary name is cut, not longer than the limit', async function() {
            let createWriteStream = fs.createWriteStream
            let names = ['a'.repeat(219 - 4) + '.vtk', 'b'.repeat(255 - 4) + '.vtk', '測'.repeat(83) + '.vtk'] //末者共253個UTF-8位元組(多數檔案系統之上限以位元組計)
            for (let name of [...names, 'c.vtk']) { //'c'為對照: 短檔名
                let fd = mkd()
                let fp = path.join(fd, name)
                let tmps = []
                fs.createWriteStream = function(fpw, opt) {
                    tmps.push(String(fpw))
                    return createWriteStream.call(this, fpw, opt)
                }
                try {
                    await wmv.writeVtk(mkMne('mesh'), fp)
                }
                finally {
                    fs.createWriteStream = createWriteStream
                }
                assert.strictEqual(rd(fp), expectSample('mesh'))
                assert.deepStrictEqual(ls(fd), [name])
                assert.strictEqual(tmps.length, 1)
                let nameTmp = path.basename(tmps[0])
                assert.strictEqual(path.dirname(tmps[0]), path.resolve(fd)) //同資料夾
                assert.ok(Buffer.byteLength(nameTmp) <= 255, `${Buffer.byteLength(nameTmp)} bytes`)
                assert.ok(nameTmp.startsWith(name.slice(0, 40)) && nameTmp.endsWith('.tmp'), nameTmp) //可辨識出自哪一輸出檔
            }
        })

        it('a target that cannot be replaced: rejects, keeps the old content, leaves no temporary file', async function() {
            if (process.platform !== 'win32') {
                this.skip() //以不共用開檔(UV_FS_O_EXLOCK)使rename失敗, 僅Windows
            }
            let fd = mkd()
            let fp = path.join(fd, 'a.vtk')
            fs.writeFileSync(fp, 'OLD CONTENT\n')
            let h = fs.openSync(fp, fs.constants.O_RDONLY | 0x10000000)
            try {
                //前提: 獨占開檔確實使改名失敗(依libuv實作, 否則略過, 不使本案因環境差異而誤紅)
                let fp2 = `${fp}.probe`
                let blocked = false
                try {
                    fs.renameSync(fp, fp2)
                    fs.renameSync(fp2, fp)
                }
                catch (err) {
                    blocked = true
                }
                if (!blocked) {
                    this.skip()
                }
                await assert.rejects(wmv.writeVtk(mkMne('mesh'), fp))
            }
            finally {
                fs.closeSync(h)
            }
            assert.strictEqual(rd(fp), 'OLD CONTENT\n')
            assert.deepStrictEqual(ls(fd), ['a.vtk'])
        })

        it('the target is replaced only after the temporary file has been closed', async function() {
            let fd = mkd()
            let fp = path.join(fd, 'a.vtk')
            let ev = []
            let createWriteStream = fs.createWriteStream
            let renameSync = fs.renameSync
            fs.createWriteStream = function(fpw, opt) {
                let s = createWriteStream.call(this, fpw, opt)
                if (String(fpw).endsWith('.tmp')) {
                    s.on('close', () => {
                        ev.push('close')
                    })
                }
                return s
            }
            fs.renameSync = function(fpOld, fpNew) {
                ev.push('rename')
                return renameSync.call(this, fpOld, fpNew)
            }
            try {
                await wmv.writeVtk(mkMne('mesh'), fp)
            }
            finally {
                fs.createWriteStream = createWriteStream
                fs.renameSync = renameSync
            }
            assert.deepStrictEqual(ev, ['close', 'rename'])
            assert.strictEqual(rd(fp), expectSample('mesh'))
        })

        it('a target that is a link to a folder (junction) cannot be replaced: rejects, leaves the link and its target untouched, no temporary file', async function() {
            let fd = mkd()
            let fdSub = path.join(fd, 'sub')
            fs.mkdirSync(fdSub)
            fs.writeFileSync(path.join(fdSub, 'keep.txt'), 'KEEP')
            let fp = path.join(fd, 'link.vtk')
            try {
                fs.symlinkSync(fdSub, fp, 'junction') //目錄連結(junction), Windows無須系統管理員權限
            }
            catch (err) {
                this.skip() //無法建立連結之環境
            }
            try {
                await assert.rejects(wmv.writeVtk(mkMne('mesh'), fp))
                assert.ok(fs.lstatSync(fp).isSymbolicLink(), 'the link should remain')
                assert.deepStrictEqual(ls(fd), ['link.vtk', 'sub'])
                assert.deepStrictEqual(ls(fdSub), ['keep.txt'])
            }
            finally {
                fs.rmSync(fp) //先拆除連結再由after遞迴刪除夾具(遞迴刪除前須拆目錄連結)
            }
        })

        it('a target that is a dangling link (junction to a removed folder) cannot be replaced: rejects, leaves the link, no temporary file', async function() {
            let fd = mkd()
            let fdSub = path.join(fd, 'sub')
            fs.mkdirSync(fdSub)
            let fp = path.join(fd, 'link.vtk')
            try {
                fs.symlinkSync(fdSub, fp, 'junction')
            }
            catch (err) {
                this.skip() //無法建立連結之環境
            }
            try {
                fs.rmdirSync(fdSub) //連結之目標已不存在: 非資料夾, 不被fpOut檢測擋下, 由取代暫存檔時拒收連結
                assert.ok(!fs.existsSync(fp), 'the dangling link points to nothing')
                await assert.rejects(wmv.writeVtk(mkMne('mesh'), fp))
                assert.ok(fs.lstatSync(fp).isSymbolicLink(), 'the link should remain')
                assert.deepStrictEqual(ls(fd), ['link.vtk'])
            }
            finally {
                fs.rmSync(fp) //先拆除連結再由after遞迴刪除夾具
            }
        })

        it('a write error in the middle of the stream rejects, keeps the old content, leaves no temporary file', async function() {
            let fd = mkd()
            let fp = path.join(fd, 'a.vtk')
            fs.writeFileSync(fp, 'OLD CONTENT\n')

            //於暫存檔之串流寫入第2段時注入I/O失敗(模擬磁碟寫滿等), 暫存檔已建立且內容不完整
            let createWriteStream = fs.createWriteStream
            let injected = 0
            let inject = function(fpw, opt) {
                let s = createWriteStream.call(this, fpw, opt)
                let write = s.write.bind(s)
                let n = 0
                s.write = (...args) => {
                    n++
                    if (n === 2) {
                        injected++
                        s.destroy(new Error('injected failure'))
                    }
                    return n < 2 ? write(...args) : false
                }
                return s
            }

            //第二次為不存在之目標: 不建立目標檔
            for (let fpt of [fp, path.join(fd, 'b.vtk')]) {
                injected = 0
                fs.createWriteStream = inject
                try {
                    //reject之原因須為注入之寫入失敗(而非其後取代暫存檔時之失敗)
                    await assert.rejects(wmv.writeVtk(mkBig(), fpt), (err) => /injected failure/.test(String(err)))
                }
                finally {
                    fs.createWriteStream = createWriteStream
                }
                assert.strictEqual(injected, 1)
                assert.strictEqual(rd(fp), 'OLD CONTENT\n')
                assert.deepStrictEqual(ls(fd), ['a.vtk'])
            }
        })

        it('after a failed write the same target can be written', async function() {
            let fd = mkd()
            let fp = path.join(fd, 'a.vtk')
            let bad = mkMne('mesh')
            bad.eles[2].nodes = null
            await assert.rejects(wmv.writeVtk(bad, fp))
            await wmv.writeVtk(mkMne('mesh'), fp)
            assert.strictEqual(rd(fp), expectSample('mesh'))
            assert.deepStrictEqual(ls(fd), ['a.vtk'])
        })

        it('invalid data does not touch an existing target', async function() {
            let fd = mkd()
            let fp = path.join(fd, 'a.vtk')
            fs.writeFileSync(fp, 'OLD CONTENT\n')
            let bad = mkMne('mesh')
            bad.nodes[1].y = null
            await assert.rejects(wmv.writeVtk(bad, fp))
            assert.strictEqual(rd(fp), 'OLD CONTENT\n')
            assert.deepStrictEqual(ls(fd), ['a.vtk'])
        })

    })

    //真實樣本(_mesh/ 不入版控, 無者略過): 全部630972個node與516319個ele之寫出位元組須與樣本 mesh.vtk 逐位相同
    describe('real sample (_mesh/mne.json -> _mesh/mesh.vtk)', function() {

        let fdMesh = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '_mesh')
        let fpJson = path.join(fdMesh, 'mne.json')
        let fpVtk = path.join(fdMesh, 'mesh.vtk')

        it('written bytes equal the sample mesh.vtk', async function() {
            if (!fs.existsSync(fpJson) || !fs.existsSync(fpVtk)) {
                this.skip() //樣本不入版控, 僅本機有
            }
            this.timeout(170000)
            let fd = mkd()
            let fp = path.join(fd, 'mesh.vtk')
            let m = JSON.parse(fs.readFileSync(fpJson, 'utf8'))
            assert.strictEqual(m.nodes.length, 630972)
            assert.strictEqual(m.eles.length, 516319)
            await wmv.writeVtk({ ...m, name: 'mesh' }, fp)
            let a = fs.readFileSync(fp)
            let b = fs.readFileSync(fpVtk)
            assert.strictEqual(a.length, b.length)
            assert.ok(a.equals(b), 'written bytes differ from the sample')
            assert.deepStrictEqual(ls(fd), ['mesh.vtk'])
        })

    })

})
