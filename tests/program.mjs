import { strict as assert } from "node:assert"
import { execFileSync } from "node:child_process"
import { readdirSync, readFileSync } from "node:fs"

export const native = (...args) =>
    execFileSync("build/fulcrum", args.map(String), { encoding: "utf8", timeout: 30000, maxBuffer: 1 << 26 })

export const nativeJson = (...args) => JSON.parse(native(...args, "--json"))

export const rows = csv => csv.trim().split("\n").slice(1).map(row => row.split(","))

export const read = path => readFileSync(path, "utf8")

export const filesIn = (folder, suffix) =>
    readdirSync(folder).filter(name => name.endsWith(suffix)).sort().map(name => name.slice(0, -suffix.length))

export function loadModule() {
    const module = new WebAssembly.Module(readFileSync("build/fulcrum.wasm"))
    assert.deepEqual(WebAssembly.Module.imports(module), [], "the module must not need a host")
    const e = new WebAssembly.Instance(module).exports
    e.blood_free(e.blood_alloc(1 << 22, 8), 1 << 22)
    const buffer = (Kind, length) => {
        const at = e.blood_alloc(length * Kind.BYTES_PER_ELEMENT, 8) >>> 0
        return { at, length, get view() { return new Kind(e.memory.buffer, at, length) } }
    }
    const call = (name, ...args) => e[name](...args.flatMap(arg => arg?.view ? [arg.at, arg.length] : [arg]))
    const text = source => {
        const bytes = new TextEncoder().encode(source)
        const copy = buffer(Uint8Array, Math.max(1, bytes.length))
        copy.view.set(bytes)
        return { ...copy, view: copy.view, length: bytes.length }
    }
    return { e, buffer, call, text }
}
