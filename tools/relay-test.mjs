import { strict as assert } from "node:assert"
import { readFileSync } from "node:fs"
import { spawnSync } from "node:child_process"
import { e, json, native, near } from "./engine.mjs"
import { build, step, ptr, mirror, state, other, sample, sensor, extended } from "./instruments.mjs"

const shuttle=readFileSync("examples/shuttle.fcm")
build(shuttle)
build(shuttle,0,mirror)
for(let t=1;t<=1440;t++) {
    step()
    const phase=t%480
    const x=(phase<=120?phase:phase<=360?240-phase:phase-480)/40
    near(state[16],x,"point on triangular wave, tick "+t)
    near(state[19],phase>120&&phase<=360?-3:3,"wave slope")
    near(sample(1,0),4.5)
    assert.equal(sample(25,1),Number(phase===120))
    assert.equal(sample(25,2),Number(phase===360))
    assert.equal(sample(26,1),Math.floor((t+360)/480))
    assert.equal(sample(27,1),Math.floor((t+359)/480))
    assert.equal(sample(27,2),Math.floor((t+119)/480))
}
for(const n of [120,1,1,61,177,1,700,379]) step(n,mirror)
assert.deepEqual(state,other)
const report=json("run","examples/shuttle.fcm",480,"--json")
near(report.bodies[0].at.x,0)
near(report.bodies[0].v.x,3)
assert.equal(report.relays[0].applied,1)
assert.equal(report.relays[1].applied,1)

build(readFileSync("examples/indexer.fcm"))
const inertia=Math.PI/2*(2.5*.75**4+1.5**4/4)
let speed=0
for(let t=1;t<=500;t++) {
    step()
    const target=t>=2&&(t-2)%120<30?6.283185307:0
    const dv=80/(120*inertia)
    speed+=Math.max(-dv,Math.min(dv,target-speed))
    near(state[21],speed,"indexer shaft")
    near(state[29],-speed/2)
    near(sample(25,1),Number((t-1)%120<30))
    near(state[1690],target)
}
const latch=readFileSync("examples/cutout.fcm")
build(latch)
let latched=false,transitions=0
for(let t=1;t<=780;t++) {
    step()
    near(state[1690],latched?0:3.5)
    const previous=latched
    if(sample(21,1)) latched=true
    if(t>=240&&t%240<6) latched=false
    if(latched!==previous) transitions++
    assert.equal(sample(25,1),Number(latched))
}
assert(transitions>=5,"the cutoff should repeatedly brake and restart")
const csv=native("scope","@examples/indexer.fcm","applied",1,180,4).trim().split("\n").slice(1)
for(const row of csv) {
    const [t,,n]=row.split(",").map(Number)
    const active=Math.max(0,t-1)
    assert.equal(n,Math.floor(active/120)*30+Math.min(active%120,30))
}

for(let mode=1;mode<=9;mode++) {
    const arg=[0,0,0,6,2,2,2,4,3,0][mode]
    const plan=`fulcrum 1 0
gravity 0 0
box 0 0 2 1 0 2 0 0
timer 5 17 4
timer 9 23 5
jet 1 1 ${mode} ${arg} 0 0 24 0
kick 1 1 ${mode} ${arg} 0 0 0 -2`
    build(plan)
    let last=false, impulseX=0, impulseY=0, on=false, rises=0
    for(let t=1;t<=370;t++) {
        const a=t>=5&&(t-5)%17<4,b=t>=9&&(t-9)%23<5
        const trips=t<5?0:1+Math.floor((t-5)/17)
        if(on) impulseX+=24/120
        if(on&&!last) impulseY-=2
        last=on
        on=[false,a,trips%2===1,t>=5&&(t-5)%17<6,(on||a)&&!b,a&&b,a||b,trips>=4,a&&(t-5)%17>=2,!a][mode]
        if(on&&!last) rises++
        step()
        near(state[12],impulseX)
        near(state[13],impulseY)
        assert.equal(sample(25,1),Number(on))
        assert.equal(sample(26,2),rises)
        assert.equal(sensor(1)[9],trips)
    }
}
for(const field of [5233,5824,5825,5826,5827,5828,5833,5834,5835,5836]) {
    const original=state[field]
    state[field]=-1
    assert.equal(e.run_ticks(ptr,extended,1),3)
    assert.equal(state[field],-1)
    state[field]=original
}
const denied=spawnSync("transfusion",["run","--","dyno","@examples/indexer.fcm","1","20","5","80"],{timeout:10000,encoding:"utf8"})
assert.equal(denied.status,2)
assert.match(denied.stderr,/disconnect the relay/)
console.log("1,440 closed-loop shuttle samples, 500 calibrated shaft speeds, "+transitions+" cutout transitions and 3,330 relay truth and momentum checks passed.")
