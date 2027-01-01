import assert from 'assert/strict'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import fsRenameFileSafe from 'wsemi/src/fsRenameFileSafe.mjs'
import { getFpMulti, isNameTooLong, chkTar, chkFpWrite, getFileKey } from '../src/_fileOut.mjs'


//輸出檔之檔名推導與名稱判定(R-VTK-05、R-VTK-06): path與平台以替身給入, 故各平台之結果於任何主機皆可驗

let fdRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), '_tmp', 'unit-fileOut')


describe('unit-fileOut', function() {

    after(function() {
        fs.rmSync(fdRoot, { recursive: true, force: true })
        try {
            fs.rmdirSync(path.dirname(fdRoot)) //上層 _tmp 為空才移除(非空代表他測試使用中, 不動)
        }
        catch (err) {}
    })

    describe('getFpMulti: <folder>/<name without extension>_<mesh name>.<extension>', function() {

        it('on POSIX a backslash in a file name is part of the name, not a separator', function() {
            assert.equal(getFpMulti('/r/dir\\mesh.vtk', 'p', path.posix), '/r/dir\\mesh_p.vtk')
            assert.equal(getFpMulti('/r/dir\\mesh', 'p', path.posix), '/r/dir\\mesh_p')
            assert.equal(getFpMulti('/r/a.b\\c', 'p', path.posix), '/r/a_p.b\\c') //檔名為'a.b\c', 最後一個點之後即副檔名
        })

        it('on Windows a backslash is a separator', function() {
            assert.equal(getFpMulti('C:\\r\\dir\\mesh.vtk', 'p', path.win32), 'C:\\r\\dir\\mesh_p.vtk')
            assert.equal(getFpMulti('\\\\srv\\share\\mesh.vtk', 'p', path.win32), '\\\\srv\\share\\mesh_p.vtk')
        })

        it('the extension is what follows the last dot; without one there is no dot at the end', function() {
            for (let [p, fd] of [[path.posix, '/r/'], [path.win32, 'C:\\r\\']]) {
                assert.equal(getFpMulti(`${fd}a.b.vtk`, 'p', p), `${fd}a.b_p.vtk`)
                assert.equal(getFpMulti(`${fd}a`, 'p', p), `${fd}a_p`)
                assert.equal(getFpMulti(`${fd}a.`, 'p', p), `${fd}a_p`)
                assert.equal(getFpMulti(`${fd}.vtk`, 'p', p), `${fd}_p.vtk`)
                assert.equal(getFpMulti(`${fd}a.vtk`, 'q 1.5', p), `${fd}a_q 1.5.vtk`)
            }
        })

        it('a file in the root folder', function() {
            assert.equal(getFpMulti('/a.vtk', 'p', path.posix), '/a_p.vtk')
            assert.equal(getFpMulti('C:\\a.vtk', 'p', path.win32), 'C:\\a_p.vtk')
        })

    })

    describe('chkFpWrite: what the functions that write the file refuse by the text of the path', function() {

        let MSG_FILE = 'invalid fpOut: must be a file path'
        let MSG_LONE = 'invalid fpOut: must not contain a lone surrogate'

        it('Windows: device paths, pipes, a share itself, characters that are not allowed in the file name, a lone surrogate anywhere', function() {
            for (let v of ['C:\\r\\a?.vtk', 'C:\\r\\a.vtk:x', 'C:\\r\\a<b', 'C:\\r\\a\u{1f}b', 'C:\\?', '\\\\.\\dev', '\\\\?\\GLOBALROOT\\x\\a.vtk', '\\\\.\\pipe\\p', '\\\\srv\\pipe\\p', '\\\\srv\\share\\', 'C:\\']) {
                assert.equal(chkFpWrite(v, 'fpOut', 'win32'), MSG_FILE, JSON.stringify(v))
            }
            for (let v of ['C:\\r\\a\u{d800}.vtk', 'C:\\r\u{dc00}\\a.vtk', 'C:\\r\\\u{d83d}']) {
                assert.equal(chkFpWrite(v, 'fpOut', 'win32'), MSG_LONE, JSON.stringify(v))
            }
            for (let v of ['C:\\r\\a.vtk', 'C:\\a', 'C:\\r\\nul.txt', 'C:\\r\\con.a.vtk', 'C:\\r\\.vtk', 'C:\\r\\$&.vtk', 'C:\\r\\a\u{1f600}.vtk', '\\\\srv\\share\\a.vtk', '\\\\?\\C:\\r\\a.vtk', '\\\\.\\C:\\r\\a.vtk', '\\\\?\\UNC\\srv\\share\\a.vtk']) {
                assert.equal(chkFpWrite(v, 'fpOut', 'win32'), '', JSON.stringify(v))
            }
        })

        it('other systems: only a lone surrogate; the characters that Windows does not allow are part of a name there', function() {
            for (let pf of ['linux', 'darwin']) {
                for (let v of ['/r/a\u{d800}.vtk', '/r\u{dc00}/a.vtk']) {
                    assert.equal(chkFpWrite(v, 'fpOut', pf), MSG_LONE, JSON.stringify(v))
                }
                for (let v of ['/r/a.vtk', '/r/a:b?.vtk', '/r/a\u{1}.vtk', '/r/dir\\a.vtk', '/r/nul', '/r/a.', '/r?/a.vtk', '/r/a\u{1f600}']) {
                    assert.equal(chkFpWrite(v, 'fpOut', pf), '', JSON.stringify(v))
                }
            }
        })

        it('the platform given decides, whatever the host: a folder name that Windows does not allow', function() {
            let desc = Object.getOwnPropertyDescriptor(process, 'platform')
            try {
                for (let host of ['win32', 'linux']) {
                    Object.defineProperty(process, 'platform', { value: host, configurable: true })
                    assert.equal(chkFpWrite('C:\\r?\\a.vtk', 'fpOut', 'win32'), 'invalid fpOut: must not contain a parent folder name with control characters or <>:"|?*', host)
                    assert.equal(chkFpWrite('/r?/a.vtk', 'fpOut', 'linux'), '', host)
                }
            }
            finally {
                Object.defineProperty(process, 'platform', desc)
            }
        })

        it('the name of the parameter is the one given', function() {
            assert.equal(chkFpWrite('C:\\r\\a?', 'x', 'win32'), 'invalid x: must be a file path')
            assert.equal(chkFpWrite('/r/\u{d800}', 'x', 'linux'), 'invalid x: must not contain a lone surrogate')
        })

        //以改名函數本身核對(來源檔不存在, 不會改動任何檔案): 路徑之文字被拒收者其error為說明字串, 通過者為來源檔不存在之Error
        it('agrees with the function that replaces the target, on this host', function() {
            let names = ['a.vtk', 'a?.vtk', 'a:b', 'a*', 'a<', 'a>', 'a|b', 'a"', 'a\u{1}', 'nul.txt', 'con.vtk', 'a\u{d800}', '\u{dc00}b', 'a\u{1f600}', '.vtk', 'a b', '測.vtk', `p\u{d800}${path.sep}a.vtk`]
            let fps = names.map((v) => path.resolve(fdRoot, v))
            if (process.platform === 'win32') {
                fps.push('\\\\.\\dev', '\\\\.\\pipe\\p', '\\\\127.0.0.1\\pipe\\p', '\\\\?\\GLOBALROOT\\x\\a.vtk', `\\\\?\\${path.join(fdRoot, 'a.vtk')}`, `\\\\.\\${path.join(fdRoot, 'a.vtk')}`)
            }
            let n = { refused: 0, accepted: 0 }
            for (let fp of fps) {
                let { error } = fsRenameFileSafe(path.join(fdRoot, 'missing'), fp, { overwrite: true })
                let refused = typeof error === 'string'
                assert.equal(chkFpWrite(fp, 'fpNew', process.platform), refused ? error : '', JSON.stringify(fp))
                n[refused ? 'refused' : 'accepted']++
            }
            assert.ok(n.refused >= 3 && n.accepted >= 6, JSON.stringify(n))
        })

    })

    describe('chkTar: whether the file can be written by replacing it, with the error code when the reason is the present state', function() {

        it('by the text of the path alone: no code', function() {
            let file = 'invalid fpOut: must be a file path'
            let lone = 'invalid fpOut: must not contain a lone surrogate'
            let name = 'invalid fpOut: must not contain a name that is reserved on Windows or ends with a dot or space'
            for (let [p, v, msg] of [
                [path.win32, '\\\\.\\dev', file], [path.win32, '\\\\.\\pipe\\p', file], [path.win32, '\\\\srv\\share\\', file], [path.win32, 'C:\\', file],
                [path.win32, 'C:\\r\\a\u{d800}.vtk', lone], [path.win32, 'C:\\r\\nul', name], [path.win32, 'C:\\r\\a.', name],
                [path.posix, '/', file], [path.posix, '/r/a\u{d800}', lone], [path.posix, '/r/a\\.', file], [path.posix, '/r/a\\..', file],
            ]) {
                assert.deepEqual(chkTar(v, 'fpOut', p), { msg, code: null }, JSON.stringify(v))
            }
        })

        it('by the present state: the folder, a link, a folder in its place; nothing is created', function() {
            let fd = path.join(fdRoot, 'chkTar')
            fs.mkdirSync(path.join(fd, 'sub'), { recursive: true })
            fs.writeFileSync(path.join(fd, 'f.vtk'), 'F')
            let folder = 'invalid x: must be in an existing folder'
            let kind = 'invalid x: must be a file or not exist'
            assert.deepEqual(chkTar(path.join(fd, 'missing', 'a.vtk'), 'x', path), { msg: folder, code: 'ENOENT' })
            assert.deepEqual(chkTar(path.join(fd, 'f.vtk', 'a.vtk'), 'x', path), { msg: folder, code: 'ENOTDIR' })
            assert.deepEqual(chkTar(path.join(fd, 'sub'), 'x', path), { msg: kind, code: 'EISDIR' })
            for (let v of ['f.vtk', 'new.vtk', 'nul.txt', 'con.vtk']) { //既存之檔, 新檔, 帶副檔名之保留名
                assert.deepEqual(chkTar(path.join(fd, v), 'x', path), { msg: '', code: null }, v)
            }
            assert.deepEqual(fs.readdirSync(fd).sort(), ['f.vtk', 'sub'])
        })

    })

    describe('isNameTooLong: 255 UTF-16 units on Windows, 255 UTF-8 bytes elsewhere', function() {

        it('Windows counts UTF-16 units of the file name only', function() {
            let fd = `C:\\${'d'.repeat(200)}\\`
            assert.equal(isNameTooLong(`${fd}${'a'.repeat(255)}`, path.win32, 'win32'), false)
            assert.equal(isNameTooLong(`${fd}${'a'.repeat(256)}`, path.win32, 'win32'), true)
            assert.equal(isNameTooLong(`${fd}${'測'.repeat(255)}`, path.win32, 'win32'), false)
            assert.equal(isNameTooLong(`${fd}${'😀'.repeat(127)}a`, path.win32, 'win32'), false) //255個碼元
            assert.equal(isNameTooLong(`${fd}${'😀'.repeat(128)}`, path.win32, 'win32'), true) //256個碼元
        })

        it('other systems count UTF-8 bytes of the file name only', function() {
            let fd = `/${'d'.repeat(200)}/`
            for (let pf of ['linux', 'darwin']) {
                assert.equal(isNameTooLong(`${fd}${'a'.repeat(255)}`, path.posix, pf), false)
                assert.equal(isNameTooLong(`${fd}${'a'.repeat(256)}`, path.posix, pf), true)
                assert.equal(isNameTooLong(`${fd}${'測'.repeat(85)}`, path.posix, pf), false) //255位元組
                assert.equal(isNameTooLong(`${fd}${'測'.repeat(85)}a`, path.posix, pf), true) //256位元組
            }
        })

        it('the Windows limit is the one of the file system of this host', function() {
            if (process.platform !== 'win32') {
                this.skip()
            }
            fs.mkdirSync(fdRoot, { recursive: true })
            for (let name of ['a'.repeat(255), 'a'.repeat(256), '測'.repeat(255), '測'.repeat(256)]) {
                let fp = path.join(fdRoot, name)
                let ok = true
                try {
                    fs.writeFileSync(fp, '')
                    fs.rmSync(fp)
                }
                catch (err) {
                    ok = false
                }
                assert.equal(isNameTooLong(fp, path, 'win32'), !ok, `length ${name.length}`)
            }
        })

    })

    describe('getFileKey: equal for two names of the same file', function() {

        //各組以碼位寫出, 不受編輯器之正規化影響
        let pairs = [
            ['p', 'P'],
            ['\u{e9}', '\u{c9}'], //é, É
            ['\u{391}\u{3a3} 1', '\u{3b1}\u{3c3} 1'], //ΑΣ, ασ: 整串toLowerCase()把字尾之Σ轉為ς而漏判
            ['\u{391}\u{3a3}', '\u{3b1}\u{3c2}'], //ΑΣ, ας
            ['\u{3c3}', '\u{3c2}'], //σ, ς
            ['\u{df}', '\u{1e9e}'], //ß, ẞ
            ['\u{df}', 'ss'],
            ['\u{130}', 'i'], //İ
            ['\u{130}', 'i\u{307}'],
            ['\u{131}', 'i'], //ı
            ['\u{17f}', 's'], //ſ
            ['\u{212a}', 'k'], //K(KELVIN SIGN)
            ['\u{212b}', '\u{e5}'], //Å(ANGSTROM SIGN), å
            ['\u{1f80}', '\u{1f88}'], //大寫為兩個字元者
            ['\u{e9}', 'e\u{301}'], //é之兩種正規化形式
            ['p', 'q'],
        ]

        it('Windows: agrees with the files that can really exist side by side', function() {
            if (process.platform !== 'win32') {
                this.skip()
            }
            fs.mkdirSync(fdRoot, { recursive: true })
            let nSame = 0
            for (let [a, b] of pairs) {
                let fa = path.join(fdRoot, `x_${a}.vtk`)
                let fb = path.join(fdRoot, `x_${b}.vtk`)
                fs.writeFileSync(fa, '')
                let same = fs.existsSync(fb)
                fs.rmSync(fa)
                nSame += same ? 1 : 0
                assert.equal(getFileKey(fa, 'win32') === getFileKey(fb, 'win32'), same, `${escape(a)} and ${escape(b)}`)
            }
            assert.equal(nSame, 4) //對照: 兩種結果皆有(同名者為 p、é、ΑΣ 1、U+1F80 四組)
        })

        it('macOS: neither case nor the Unicode normalization form makes two files', function() {
            let same = (a, b) => getFileKey(`/r/x_${a}.vtk`, 'darwin') === getFileKey(`/r/x_${b}.vtk`, 'darwin')
            assert.equal(same('\u{e9}', 'e\u{301}'), true)
            assert.equal(same('\u{c9}', 'e\u{301}'), true)
            assert.equal(same('p', 'P'), true)
            assert.equal(same('\u{391}\u{3a3} 1', '\u{3b1}\u{3c3} 1'), true)
            assert.equal(same('\u{212a}', 'k'), true)
            assert.equal(same('\u{130}', 'i\u{307}'), true) //小寫為兩個字元者
            assert.equal(same('e', '\u{e9}'), false)
            assert.equal(same('p', 'q'), false)
        })

        it('other systems: every different name is a different file', function() {
            for (let [a, b] of pairs) {
                assert.notEqual(getFileKey(`/r/${a}`, 'linux'), getFileKey(`/r/${b}`, 'linux'))
            }
            assert.equal(getFileKey('/r/p', 'linux'), getFileKey('/r/p', 'linux'))
        })

    })

})
