import { strict as assert } from "node:assert"
import { execFileSync } from "node:child_process"
import { readFileSync } from "node:fs"

export const module = new WebAssembly.Module(readFileSync("build/fulcrum.wasm"))
assert.deepEqual(WebAssembly.Module.imports(module), [])
export const e = new WebAssembly.Instance(module).exports
e.blood_free(e.blood_alloc(1<<22,8),1<<22)
export const words = e.machine_words()
export const alloc = size => e.blood_alloc(size,8)
export const frame = () => alloc(words * 8)
export const floats = (p, n=words) => new Float64Array(e.memory.buffer,p,n)
export const bytes = (p, n) => new Uint8Array(e.memory.buffer,p,n)
export const names = ["blank","throw","exchange","bounce","ramp","tower","rack","pendulum","cable","spring","chain","bridge","drive","gears","press","eccentric","turnstile"]
export const native = (...args) => execFileSync("build/fulcrum",[...args.map(String)], {
    encoding: "utf8", timeout: 30000, maxBuffer: 8*1024*1024,
})
export const json = (...args) => JSON.parse(native(...args))
export function near(a, b, label="", tolerance=1e-8) {
    assert(Math.abs(a-b) <= tolerance*Math.max(Math.abs(b),1), label+" expected "+b+" but got "+a)
}
