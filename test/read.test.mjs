import assert from 'assert'
import wmv from '../src/WMeshVtk.mjs'


//readVtk 尚待開發(空殼): 不得以 resolve(null) 假裝成功, 一律 reject 並說明, 且不輸出至 console
describe('read', function() {

    it('readVtk is a function of the default export', function() {
        assert.strictEqual(typeof wmv.readVtk, 'function')
        assert.strictEqual(typeof wmv.writeVtk, 'function')
    })

    it('readVtk rejects with an Error saying it is not implemented, whatever the input', async function() {
        for (let args of [[], ['x.vtk'], ['x.vtk', 'a', 'out.vtk'], [null], [{}, 5, true]]) {
            await assert.rejects(wmv.readVtk(...args), (err) => {
                assert.ok(err instanceof Error, 'rejection should be an Error')
                assert.strictEqual(err.message, 'readVtk is not implemented')
                return true
            })
        }
    })

    it('readVtk writes nothing to the console, stdout or stderr', async function() {
        let ks = ['log', 'info', 'warn', 'error']
        let real = {}
        let logs = []
        for (let k of ks) {
            real[k] = console[k]
            console[k] = (...vs) => {
                logs.push([k, ...vs])
            }
        }
        let outs = [process.stdout, process.stderr]
        let writes = outs.map((s) => s.write)
        outs.forEach((s, i) => {
            s.write = (v) => {
                logs.push([i === 0 ? 'stdout' : 'stderr', String(v)])
                return true
            }
        })
        let got = []
        try {
            await wmv.readVtk('x.vtk').catch(() => {})
            got = logs.slice()

            //對照: 六種輸出皆會被記到
            for (let k of ks) {
                console[k](k)
            }
            for (let s of outs) {
                s.write('x')
            }
        }
        finally {
            for (let k of ks) {
                console[k] = real[k]
            }
            outs.forEach((s, i) => {
                s.write = writes[i]
            })
        }
        assert.deepStrictEqual(got, [])
        assert.deepStrictEqual(logs.map((v) => v[0]), [...ks, 'stdout', 'stderr'])
    })

})
