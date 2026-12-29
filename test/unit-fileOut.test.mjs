import assert from 'assert/strict'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { getFpMulti, isNameTooLong, getFileKey } from '../src/_fileOut.mjs'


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
