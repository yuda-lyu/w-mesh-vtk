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

    it('readVtk does not write to the console', async function() {
        let logs = []
        let log = console.log
        console.log = (...vs) => {
            logs.push(vs)
        }
        try {
            await wmv.readVtk('x.vtk').catch(() => {})
        }
        finally {
            console.log = log
        }
        assert.deepStrictEqual(logs, [])
    })

})
