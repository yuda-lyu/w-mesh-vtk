import assert from 'assert/strict'
import fs from 'fs'
import path from 'path'
import stream from 'stream'
import { fileURLToPath } from 'url'
import wmv from '../src/WMeshVtk.mjs'


//writeVtk之寫出(R-VTK-07): 待寫之量有上限, 讓出事件圈, 串流失敗時提早離開而不留檔; 拋出之值一律為Error(R-VTK-08)
//磁碟之快慢與失敗以替換fs.createWriteStream之選項(fs、highWaterMark)重現, 串流本身仍為Node者; 不用計時等待

let fdHere = path.dirname(fileURLToPath(import.meta.url))
let fdRoot = path.join(fdHere, '_tmp', 'unit-write-stream')
let seq = 0


function mkd() {
    seq++
    let fd = path.join(fdRoot, `c${seq}`)
    fs.mkdirSync(fd, { recursive: true })
    return fd
}


let MB = 1024 * 1024
let ND = 60000 //座標列共約2.7 MB, 寫出分為3段, 元素列在第3段
let ELES = [[1, 2, 3, 4, 5, 6, 7, 8], [8, 7, 6, 5, 4, 3, 2, 1]]


function mk(name) {
    return {
        name,
        nodes: Array.from({ length: ND }, (_, i) => ({ x: 289547.6230692871, y: 2760340.3820174825, z: i, mat: i % 5, type: i % 3 })),
        eles: ELES.map((nodes) => ({ nodes })),
    }
}


//預期文字依VTK legacy ASCII格式逐行組成, 與被測之寫出器無關
function expectText(name) {
    let is = Array.from({ length: ND }, (_, i) => i)
    return [
        '# vtk DataFile Version 4.2', name, 'ASCII', 'DATASET UNSTRUCTURED_GRID',
        `POINTS ${ND} float`, ...is.map((i) => `289547.6230692871 2760340.3820174825 ${i}`),
        'CELLS 2 18', ...ELES.map((ns) => `8 ${ns.map((v) => v - 1).join(' ')}`),
        'CELL_TYPES 2', '12', '12',
        `POINT_DATA ${ND}`,
        'SCALARS mat int 1', 'LOOKUP_TABLE default', ...is.map((i) => `${i % 5}`),
        'SCALARS type int 1', 'LOOKUP_TABLE default', ...is.map((i) => `${i % 3}`),
    ].join('\n') + '\n'
}


let nextTurn = () => new Promise((resolve) => setImmediate(resolve))


//以fun執行期間替換串流: opt為併入fs.createWriteStream之選項之值(或由第幾支串流取得之函數), on於每支串流建立後呼叫
async function withStream(opt, on, fun) {
    let real = fs.createWriteStream
    let n = 0
    fs.createWriteStream = function(fp, o) {
        n++
        let s = real.call(this, fp, { ...o, ...(typeof opt === 'function' ? opt(n) : opt) })
        on(s, n)
        return s
    }
    try {
        return await fun()
    }
    finally {
        fs.createWriteStream = real
    }
}


//執行期間收集未處理之拒絕(mocha不把它判為失敗)
async function collectUnhandled(fun) {
    let us = []
    let on = (err) => {
        us.push(err)
    }
    process.on('unhandledRejection', on)
    try {
        await fun()
        await nextTurn()
        await nextTurn()
    }
    finally {
        process.off('unhandledRejection', on)
    }
    return us.length
}


//執行期間計算組成元素列之次數(每列自節點編號之副本取一次子陣列), 用以判定其後之內容有沒有被組成
async function countCellLines(fun) {
    let proto = Object.getPrototypeOf(Uint32Array.prototype)
    let real = proto.subarray
    let n = 0
    proto.subarray = function(...args) {
        if (this instanceof Uint32Array) {
            n++
        }
        return real.apply(this, args)
    }
    try {
        await fun()
    }
    finally {
        proto.subarray = real
    }
    return n
}


function errOf(code) {
    return Object.assign(new Error(`${code}: injected, write 'some path'`), { code })
}


describe('unit-write-stream', function() {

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

    describe('the text that waits to be written is limited to the buffer limit of the stream and one part', function() {

        //每次寫入磁碟皆扣住50輪事件圈才放行: 不等候者於此期間已把其餘各段全部交給串流; on於每次寫完後以位元組數呼叫
        let slowFs = (on) => {
            let write = (fd, buf, off, len, pos, cb) => {
                let k = 0
                let wait = () => {
                    k++
                    if (k < 50) {
                        setImmediate(wait)
                        return
                    }
                    fs.write(fd, buf, off, len, pos, (...args) => {
                        on(len)
                        cb(...args)
                    })
                }
                setImmediate(wait)
            }
            return { open: fs.open, close: fs.close, write }
        }

        it('by default a part is given to the stream only after the one before it has been written, however slow the disk is', async function() {
            let fp = path.join(mkd(), 'a.vtk')
            let peak = 0
            let given = []
            let written = 0
            let early = []
            let slow = slowFs((len) => {
                written += len
            })
            await withStream({ fs: slow }, (s) => {
                let real = s.write.bind(s)
                s.write = (...args) => {
                    let before = given.reduce((t, v) => t + v, 0)
                    if (written !== before) {
                        early.push({ part: given.length, waiting: before - written })
                    }
                    let r = real(...args)
                    given.push(args[0].length)
                    peak = Math.max(peak, s.writableLength)
                    return r
                }
            }, () => wmv.writeVtk(mk('m'), fp))

            assert.ok(fs.readFileSync(fp, 'utf8') === expectText('m'), 'written text differs')
            assert.equal(given.length, 3)
            assert.deepEqual(early, [])
            assert.ok(peak >= MB && peak <= MB + 100, `at most ${peak} bytes wait`) //1 MB加至多一行
        })

        it('when the application raises the default buffer limit of streams, more text waits: up to that limit and one part, never the whole file', async function() {
            let fp = path.join(mkd(), 'a.vtk')
            let hwm = MB + 200 //大於一段而小於兩段: 第1段之後仍未達上限, 第2段即超過
            let real = stream.getDefaultHighWaterMark(false)
            let used = null
            let waits = []
            stream.setDefaultHighWaterMark(false, hwm)
            try {
                await withStream({ fs: slowFs(() => {}) }, (s) => {
                    used = s.writableHighWaterMark
                    let realWrite = s.write.bind(s)
                    s.write = (...args) => {
                        let r = realWrite(...args)
                        waits.push(s.writableLength)
                        return r
                    }
                }, () => wmv.writeVtk(mk('m'), fp))
            }
            finally {
                stream.setDefaultHighWaterMark(false, real)
            }
            assert.ok(fs.readFileSync(fp, 'utf8') === expectText('m'), 'written text differs')
            assert.equal(used, hwm) //前提: 串流採用該預設值
            assert.equal(waits.length, 3)
            assert.ok(waits[1] >= 2 * MB && waits[1] <= hwm + MB + 100, `${waits[1]} bytes wait`) //兩段同時等待, 多於一段
            assert.ok(waits[2] < MB, `${waits[2]} bytes wait`) //第3段於前兩段寫出後才交給串流
        })

    })

    describe('other work goes on while a file is written', function() {

        it('there is a turn of the event loop before each part, also when the stream never asks to wait', async function() {
            let fp = path.join(mkd(), 'a.vtk')
            let turn = 0
            let bStop = false
            let next = () => {
                turn++
                if (!bStop) {
                    setImmediate(next)
                }
            }
            let turns = []
            let rs = []
            setImmediate(next)
            try {
                await withStream({ highWaterMark: 1024 * MB }, (s) => {
                    let real = s.write.bind(s)
                    s.write = (...args) => {
                        turns.push(turn)
                        let r = real(...args)
                        rs.push(r)
                        return r
                    }
                }, () => wmv.writeVtk(mk('m'), fp))
            }
            finally {
                bStop = true
            }
            assert.ok(fs.readFileSync(fp, 'utf8') === expectText('m'), 'written text differs')
            assert.deepEqual(rs, [true, true, true]) //前提: 串流從未要求等候
            assert.ok(turns[0] < turns[1] && turns[1] < turns[2], `turns: ${turns.join(', ')}`)
        })

    })

    describe('a failed stream: rejects with an Error that has the code, the target stays, no temporary file, no unhandled rejection', function() {

        //failAt, 第幾次寫入磁碟以code失敗; failClose為true者關閉檔案時失敗
        let failing = (failAt, code, failClose = false) => {
            let n = 0
            return {
                fs: {
                    open: fs.open,
                    close: (fd, cb) => fs.close(fd, (err) => cb(err || (failClose ? errOf(code) : null))),
                    write: (fd, buf, off, len, pos, cb) => {
                        n++
                        if (n === failAt) {
                            fs.write(fd, buf, off, Math.floor(len / 2), pos, () => cb(errOf(code))) //磁碟寫滿: 只寫入前半
                            return
                        }
                        fs.write(fd, buf, off, len, pos, cb)
                    },
                },
            }
        }

        let kinds = {
            'the disk is full at the first part (ENOSPC)': { opt: () => failing(1, 'ENOSPC'), code: 'ENOSPC', cellLines: 0 },
            'the disk is full at the second part (ENOSPC)': { opt: () => failing(2, 'ENOSPC'), code: 'ENOSPC', cellLines: 2 },
            'the last write fails (ENOSPC)': { opt: () => failing(3, 'ENOSPC'), code: 'ENOSPC', cellLines: 2 },
            'closing the file fails (EIO)': { opt: () => failing(0, 'EIO', true), code: 'EIO', cellLines: 2 },
            'the file cannot be opened (EMFILE)': { opt: () => ({ fs: { ...failing(0, '').fs, open: (...args) => setImmediate(args[args.length - 1], errOf('EMFILE')) } }), code: 'EMFILE', cellLines: 0 },
        }

        for (let [title, { opt, code, cellLines }] of Object.entries(kinds)) {
            it(`${title}`, async function() {
                for (let bOld of [true, false]) { //目標檔原已存在、不存在
                    let fd = mkd()
                    let fp = path.join(fd, 'a.vtk')
                    if (bOld) {
                        fs.writeFileSync(fp, 'OLD CONTENT\n')
                    }
                    let streams = []
                    let got = 'resolved'
                    let nLine = 0
                    let nUnhandled = await collectUnhandled(async() => {
                        nLine = await countCellLines(async() => {
                            await withStream(opt, (s) => streams.push(s), () => wmv.writeVtk(mk('m'), fp)).catch((err) => {
                                got = { err }
                            })
                        })
                    })
                    assert.ok(got !== 'resolved', 'must not resolve')
                    assert.ok(got.err instanceof Error)
                    assert.equal(got.err.code, code)
                    assert.ok(!/some path|a\.vtk/.test(got.err.message), 'the message has no path')
                    assert.equal(nUnhandled, 0)
                    assert.deepEqual(streams.map((s) => s.closed), [true])
                    assert.deepEqual(fs.readdirSync(fd), bOld ? ['a.vtk'] : [])
                    if (bOld) {
                        assert.equal(fs.readFileSync(fp, 'utf8'), 'OLD CONTENT\n')
                    }

                    //元素列在第3段: 第1段即失敗(或開不了檔)者, 至多再組成當時已在組成之第2段
                    assert.equal(nLine, cellLines, 'number of element lines composed')

                    //其後可再寫同一目標
                    await wmv.writeVtk(mk('m'), fp)
                    assert.ok(fs.readFileSync(fp, 'utf8') === expectText('m'), 'written text differs')
                }
            })
        }

        //入口檢測之後、開檔之前資料夾消失, 故開檔失敗: 發生於寫入迴圈讓出事件圈之期間, 該Promise若無人接手, node預設以未處理之拒絕結束行程
        it('the folder is removed after it was checked (ENOENT from the real file system): the rest of the text is not composed', async function() {
            let fd = mkd()
            let fdGone = path.join(fd, 'gone')
            fs.mkdirSync(fdGone)
            let nLine = 0
            let nOpen = 0
            let nUnhandled = await collectUnhandled(async() => {
                nLine = await countCellLines(async() => {
                    await assert.rejects(withStream(() => {
                        nOpen++
                        fs.rmdirSync(fdGone)
                        return {}
                    }, () => {}, () => wmv.writeVtk(mk('m'), path.join(fdGone, 'a.vtk'))), (err) => {
                        assert.ok(err instanceof Error)
                        assert.equal(err.code, 'ENOENT')
                        assert.ok(!err.message.includes('gone'), 'the message has no path')
                        return true
                    })
                })
            })
            assert.equal(nOpen, 1) //前提: 已通過入口檢測而開檔
            assert.equal(nUnhandled, 0)
            assert.equal(nLine, 0)
            assert.deepEqual(fs.readdirSync(fd), [])
        })

        it('several meshes: the second fails, the first file is kept, the third is not started', async function() {
            let fd = mkd()
            let fp = path.join(fd, 'a.vtk')
            fs.writeFileSync(path.join(fd, 'a_q.vtk'), 'OLD CONTENT\n')
            let opened = 0
            await assert.rejects(withStream((n) => (n === 2 ? failing(2, 'ENOSPC') : {}), () => {
                opened++
            }, () => wmv.writeVtk([mk('p'), mk('q'), mk('r')], fp)), (err) => {
                assert.ok(err instanceof Error)
                assert.equal(err.code, 'ENOSPC')
                return true
            })
            assert.equal(opened, 2)
            assert.deepEqual(fs.readdirSync(fd).sort(), ['a_p.vtk', 'a_q.vtk'])
            assert.ok(fs.readFileSync(path.join(fd, 'a_p.vtk'), 'utf8') === expectText('p'), 'written text differs')
            assert.equal(fs.readFileSync(path.join(fd, 'a_q.vtk'), 'utf8'), 'OLD CONTENT\n')
        })

    })

    describe('what replacing the target reports is always given as an Error', function() {

        let small = () => ({ name: 'm', nodes: [{ x: 1, y: 2, z: 3 }], eles: [{ nodes: [1, 1, 1, 1, 1, 1, 1, 1] }] })

        //wsemi之改名函數以說明字串回報者(引數或相依無效): 寫不出之名稱皆已於入口拒收, 故以拿掉其所需之方法重現
        it('a refusal that wsemi reports as a text: an Error with that text, no file left', async function() {
            let fd = mkd()
            let real = fs.renameSync
            let got = 'resolved'
            fs.renameSync = undefined
            try {
                await wmv.writeVtk(small(), path.join(fd, 'a.vtk')).catch((err) => {
                    got = { err }
                })
            }
            finally {
                fs.renameSync = real
            }
            assert.ok(got !== 'resolved', 'must not resolve')
            assert.ok(got.err instanceof Error, `an Error, not a ${typeof got.err}`)
            assert.match(got.err.message, /^invalid opt\.fs: must be an object providing .*renameSync/)
            assert.deepEqual(fs.readdirSync(fd), [])
        })

        //檢測之後、取代之前, 目標才成為連結: 由改名函數拒收
        it('a target that becomes a link after it was checked: rejects with its code, leaves the link, no temporary file', async function() {
            let fd = mkd()
            let fp = path.join(fd, 'a.vtk')
            fs.mkdirSync(path.join(fd, 'sub'))
            try {
                fs.symlinkSync(path.join(fd, 'sub'), path.join(fd, 'probe'), 'junction')
            }
            catch (err) {
                this.skip() //無法建立連結之環境
            }
            fs.rmSync(path.join(fd, 'probe'))
            try {
                await assert.rejects(withStream(() => {
                    fs.symlinkSync(path.join(fd, 'sub'), fp, 'junction')
                    return {}
                }, () => {}, () => wmv.writeVtk(small(), fp)), (err) => {
                    assert.ok(err instanceof Error)
                    assert.equal(err.code, 'EINVAL')
                    return true
                })
                assert.ok(fs.lstatSync(fp).isSymbolicLink())
                assert.deepEqual(fs.readdirSync(fd).sort(), ['a.vtk', 'sub'])
                assert.deepEqual(fs.readdirSync(path.join(fd, 'sub')), [])
            }
            finally {
                fs.rmSync(fp, { force: true }) //先拆除連結再由after遞迴刪除夾具
            }
        })

        it('a failed rename keeps its code and message', async function() {
            let fd = mkd()
            let fp = path.join(fd, 'a.vtk')
            fs.writeFileSync(fp, 'OLD CONTENT\n')
            let real = fs.renameSync
            fs.renameSync = () => {
                throw errOf('EXDEV')
            }
            let got = 'resolved'
            try {
                await wmv.writeVtk(small(), fp).catch((err) => {
                    got = { err }
                })
            }
            finally {
                fs.renameSync = real
            }
            assert.ok(got !== 'resolved', 'must not resolve')
            assert.ok(got.err instanceof Error)
            assert.equal(got.err.code, 'EXDEV')
            assert.equal(got.err.message, 'operation failed (code EXDEV)')
            assert.deepEqual(fs.readdirSync(fd), ['a.vtk'])
            assert.equal(fs.readFileSync(fp, 'utf8'), 'OLD CONTENT\n')
        })

    })

})
