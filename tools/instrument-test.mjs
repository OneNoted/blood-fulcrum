import { strict as assert } from "node:assert"
import { readFileSync } from "node:fs"
import { e, words, native, json, near } from "./engine.mjs"
import { extended, ptr, mirror, state, other, build, step, sample, sensor } from "./instruments.mjs"

const file="examples/reader.fcm", source=readFileSync(file,"utf8")
const control=source.split("beam")[0]
build(source)
build(control,0,mirror)
assert.equal(state[0],2)
const lanes=[[-4,5,.3],[-5,4,.4],[-8,6,.25]]
const events=[-2,2].map(x=>lanes.map(([origin,v])=>Math.ceil((x-origin)*120/v)))
const collected=[0,0], held=[0,0]
let crossings=0
for(let t=1;t<=260;t++) {
    step()
    step(1,mirror)
    assert.deepEqual(state.subarray(1,words),other.subarray(1,words))
    for(const [i,ticks] of events.entries()) {
        const trips=ticks.filter(frame=>frame<=t).length
        const hits=ticks.filter(frame=>frame===t).length
        assert.equal(sample(22,i+1),trips,"beam at "+t)
        assert.equal(sample(20,i+1),hits)
        crossings+=hits
    }
    const occupants=lanes.filter(([origin,v,r])=>Math.abs(origin+t*v/120)<=1+r+1e-10).length
    const clock=(t-1)%60<15
    assert.equal(sample(20,3),occupants,"occupancy at "+t)
    for(const [k,high] of [occupants>0,clock].entries()) {
        if(high) held[k]++
        const id=k+3
        assert.equal(sample(21,id),Number(high))
        near(sample(23,id),held[k]/120)
        if(high&&sensor(id)[13]===1) collected[k]++
    }
}
const report=json("run",file,260,"--json")
for(const [i,s] of report.sensors.entries()) {
    const k=sensor(i+1)
    for(const [offset,name] of ["on","value","trips","last","fell","held","streak","body","peak"].entries()) near(k[7+offset],Number(s[name]))
}
const rows=native("scope","@"+file,"trips",1,150).trim().split("\n").slice(1)
for(const [i,row] of rows.entries()) {
    const [t,time,trips]=row.split(",").map(Number)
    assert.equal(t,i)
    near(time,t/120)
    assert.equal(trips,events[0].filter(frame=>frame<=t).length)
}

const driven="fulcrum 1 12\nlimit 1 50 40\ntimer 3 19 6\nzone 1 0 3 .2 .2"
build(driven)
build(driven,0,mirror)
for (const n of [3,67,41,20,131]) step(n)
step(262,mirror)
assert.deepEqual(state,other)
near(sample(20,1),6*9.81)
near(sample(24,1),6*9.81)
assert.equal(sample(22,1),1)
assert.equal(sensor(1)[12],262)

for(let i=1;i<=180;i++) {
    const speed=1+i%99, time=(i+1)/7
    const direction=i%2?1:-1
    const x=Number((direction*speed*time/120).toFixed(7))
    const y=Number((i%5*.1).toFixed(7))
    const code=`fulcrum 1 0
gravity 0 0
disc 0 ${y} .1 1 0 .4
velocity 1 ${speed*direction} 0 0
beam 0 ${(x-.1).toFixed(7)} -1 ${x.toFixed(7)} 0 0
beam 1 ${x.toFixed(7)} -1 ${x.toFixed(7)} 1 ${-direction}
beam 1 ${x.toFixed(7)} -1 ${x.toFixed(7)} 1 ${direction}`
    build(code)
    const expected=Math.ceil(Math.abs(x)*120/speed-1e-10)
    step(40)
    assert.equal(sensor(2)[10],expected)
    assert.equal(sample(22,2),1)
    assert.equal(sample(22,3),0)
    assert.equal(sample(22,1),Number(y===0))
}
build(source)
build(source,1,ptr,words)
build("fulcrum 1 0\n"+"timer 1 3 1\n".repeat(25),2)
for(const field of [5232,5248,5249,5250,5254,5255,5257,5259]) {
    const original=state[field]
    state[field]=NaN
    assert.equal(e.run_ticks(ptr,extended,1),3)
    assert(Number.isNaN(state[field]))
    state[field]=original
}
assert.equal(crossings,6)
assert.equal(collected[1],5)
console.log("Six timed beam hits, 260 passive pose comparisons, 180 directed trajectories and timer, zone, bearing load and state checks passed.")
