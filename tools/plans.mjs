import { strict as assert } from "node:assert"
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from "node:fs"
import { spawnSync } from "node:child_process"
import { e, words, frame, floats, bytes, alloc, json, names, near } from "./engine.mjs"

const row = frame(), twin = frame()
const scratch = alloc(65537), fault = alloc(12)
const state = floats(row), comparison = floats(twin)
const reason = new Uint32Array(e.memory.buffer,fault,3)
function build(source, result=0) {
    const data = typeof source === "string" ? new TextEncoder().encode(source) : source
    bytes(scratch,data.length).set(data)
    const previous = state.slice()
    const status = e.blueprint(scratch,data.length,row,words,fault,3)
    assert.equal(status, result ? 2 : 0, "plan result at "+reason.join(","))
    assert.equal(reason[2],result)
    if(result) assert.deepEqual(previous,state)
    else assert.equal(e.run_ticks(row,words,0),0)
}
for (const [id,name] of names.entries()) {
    build(`fulcrum 1 ${id}\r\n`)
    assert.equal(e.machine(id,twin,words),0)
    assert.deepEqual(state,comparison,name)
}

const plans = ["steelyard","return","drawbridge","line-shaft"]
for(const name of plans) {
    const file = "examples/"+name+".fcm"
    build(readFileSync(file))
    const result = json("run",file,120,"--json")
    assert.equal(e.run_ticks(row,words,120),0)
    for(const [i,body] of result.bodies.entries()) {
        const pose=[body.at.x,body.at.y,body.angle,body.v.x,body.v.y,body.spin,body.inv_mass,body.inv_inertia]
        pose.forEach((v,j)=>near(state[16+i*8+j],v,name+" pose "+i))
    }
    assert.equal(result.contacts,state[7])
    if(name==="steelyard") {
        near(state[18],0)
        near(state[1680+21],9.81*(6.4*.18+Math.PI*.25**2*9))
    }
    if(name==="line-shaft") {
        const inertia = Math.PI*(.8**4+1.2**4/1.5**2+.6**4/.75**2)
        near(state[21],16/inertia)
        near(state[29],-state[21]/1.5)
        near(state[37],state[29]*2)
    }
    if(name==="drawbridge") {
        assert(Math.abs(state[1680+23])<.001)
        assert(state[16+3*8]>-.4)
    }
    if(name==="return") {
        const t = state[18]
        near(state[32],-2+.8*Math.cos(t)+Math.sqrt(3.2**2-(.8*Math.sin(t))**2),name,.0005)
    }
}

const cases = [
    ["fulcrum 0 1",1],["fulcrum 1 0\nrun script",2],["fulcrum 1 0\ngravity 0",3],
    ["fulcrum 1 0\ndisc 1 2 xxx 1 1 1",4],["fulcrum 1 0\nbox 0 0 .01 1 0 1 1 1",5],
    ["fulcrum 1 2\npin 2 2 1 0",6],["fulcrum 1 0\n"+"disc 0 0 1 1 1 1\n".repeat(49),7],
    ["fulcrum 1 0\n" + " ".repeat(65525),8],
]
const folder = mkdtempSync("build/plan-check-")
try {
    for(const [text,code] of cases) {
        build(text,code)
        const file = folder+"/invalid.fcm"
        writeFileSync(file,text)
        const p = spawnSync("transfusion",["run","--","run",file,"20"],{timeout:8000,encoding:"utf8"})
        assert.equal(p.status,2)
        if(code!==8) assert(p.stderr.includes(file+":"+reason[0]+":"+reason[1]+":"),p.stderr)
    }
} finally {
    rmSync(folder,{recursive:true,force:true})
}

const source = readFileSync("examples/drawbridge.fcm")
let rejected = 0
for(let i=0;i<source.length;i++) {
    const cut = source.slice(0,i)
    bytes(scratch,cut.length).set(cut)
    const previous = state.slice()
    if(e.blueprint(scratch,cut.length,row,words,fault,3)) {
        assert.deepEqual(state,previous)
        rejected++
    } else assert.equal(e.run_ticks(row,words,2),0)
}
console.log(names.length+" preset imports, "+plans.length+" machines, eight diagnostic codes, "+rejected+" atomic refusals for truncated plans.")
