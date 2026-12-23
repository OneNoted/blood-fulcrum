import { strict as assert } from "node:assert"
import { filesIn, loadModule, native, read, rows } from "../program.mjs"

const demos = [
    "throw", "exchange", "bounce", "ramp", "tower", "rack", "pendulum", "cable",
    "spring", "chain", "bridge", "drive", "gears", "press", "eccentric", "turnstile",
]
const { e, buffer, call, text } = loadModule()
const frame = buffer(Float64Array, e.automation_words())
const why = buffer(Uint32Array, 3)
const impacts = buffer(Float64Array, 290)
const sounds = buffer(Float64Array, e.acoustic_words())
const timbres = ["", "clack", "roll", "whir", "hiss", "chime", "click", "note"]
let numbers = 0

function same(actual, printed, place) {
    assert(Object.is(actual, Number(printed)), `${place}: WebAssembly has ${actual}, native has ${printed}`)
    numbers++
}

function checkBodies(name, expected, tick) {
    const count = frame.view[2]
    for (let body = 0; body < count; body++) {
        const row = expected[tick * count + body]
        for (let k = 0; k < 6; k++) same(frame.view[16 + 8 * body + k], row[2 + k], `${name}, tick ${tick}, body ${body + 1}`)
    }
}

function run(name, load, ticks) {
    const expected = rows(native("run", name, ticks, "--csv"))
    load()
    for (let tick = 0; tick <= ticks; tick++) {
        if (tick) assert.equal(call("run_ticks", frame, 1), 0)
        checkBodies(name, expected, tick)
    }
    const stepped = frame.view.slice()
    load()
    assert.equal(call("run_ticks", frame, ticks), 0)
    assert.deepEqual(frame.view, stepped, `${name}: one long run differs from single ticks`)
}

function listen(name, load, ticks) {
    const expected = rows(native("listen", name, ticks))
    let next = 0
    load()
    for (let tick = 0; tick < ticks; tick++) {
        assert.equal(call("listen_tick", frame, 0, 0, 0, 0, 0, impacts, sounds), 0)
        for (let k = 0; k < sounds.view[0]; k++) {
            const cue = sounds.view.slice(1 + 8 * k, 9 + 8 * k)
            const [, , timbre, ...values] = expected[next++]
            assert.equal(timbres[cue[0]], timbre)
            values.forEach((value, i) => same(cue[1 + i], value, `${name}, sound at tick ${tick + 1}`))
        }
    }
    assert.equal(next, expected.length)
}

const demo = id => () => assert.equal(call("blueprint", text(`fulcrum 1 ${id}`), frame, why), 0)
const plan = path => () => assert.equal(call("blueprint", text(read(path)), frame, why), 0)

demos.forEach((name, i) => run(name, demo(i + 1), 400))
for (const name of filesIn("examples", ".fcm")) {
    const path = `examples/${name}.fcm`
    run(path, plan(path), 400)
    listen(path, plan(path), 240)
}
console.log(`${numbers} numbers have the same bits in the native program and in WebAssembly`)
