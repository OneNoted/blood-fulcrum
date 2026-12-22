import { strict as assert } from "node:assert"
import { readFileSync } from "node:fs"
import { spawnSync } from "node:child_process"
import { e, native, words, frame, floats, bytes, alloc, near } from "./engine.mjs"

const id=frame(), src=alloc(2048), why=alloc(12), result=alloc(16)
const out=floats(result,2), s=floats(id)
const source=readFileSync("examples/feed.fcm")
bytes(src,source.length).set(source)
assert.equal(e.blueprint(src,source.length,id,words,why,3),0)

const command=(...args)=>native("scope",...args).trim().split("\n").slice(1).map(r=>r.split(",").map(Number))
const rows=command("@examples/feed.fcm","x",4,853,7)
assert.equal(rows.length,123)
assert.equal(rows.at(-1)[0],853)
const sample=(kind,target)=>{
    assert.equal(e.bench_sample(id,words,kind,target,result,2),0)
    near(out[0],s[1]/120)
    return out[1]
}
let worst=0, min=5, max=0, count=0
for(let t=0;t<=1080;t++) {
    if(t) assert.equal(e.run_ticks(id,words,1),0)
    const phase=sample(11,2)
    const center=-1.25+.9*Math.cos(phase)+Math.sqrt(3.6**2-(.9*Math.sin(phase))**2)
    const x=sample(6,4)
    worst=Math.max(worst,Math.abs(center-x))
    min=Math.min(min,x)
    max=Math.max(max,x)
    near(sample(7,4),1.88,"guide",.0001)
    near(sample(16,7),5.045-x,"spring length",.0002)
    near(sample(17,7),2.595-x,"spring extension",.0002)
    near(sample(3,0),15*sample(17,7)**2)
    near(sample(4,0),sample(1,0)+sample(2,0)+sample(3,0))
    near(sample(19,1),sample(15,1)*sample(18,1))
    near(sample(8,4)**2+sample(9,4)**2,sample(10,4)**2)
    near(sample(12,2)*-2,sample(12,1),"gear rate",.0005)
    assert.equal(sample(5,0),0)
    if(t===rows[count]?.[0]) {
        near(rows[count][1],t/120)
        near(rows[count][2],x)
        count++
    }
}
assert.equal(count,rows.length)
assert(worst<.0005,"slider error "+worst)
near(max-min,1.8,"stroke",.0002)
assert.equal(e.machine(12,id,words),0)
for(const [tick,time,power] of command("drive","power",1,241,15)) {
    assert.equal(e.run_ticks(id,words,tick-s[1]),0)
    near(sample(19,1),power)
    if(tick>0 && tick<=240) near(power,10*time)
    else near(power,0)
}
for (const args of [["x",2,4,1],["energy",1,4,1],["bad",1,4,1],["load",1,4,0]]) {
    const bad=spawnSync("transfusion",["run","--","scope","drive",...args.map(String)],{timeout:10000,encoding:"utf8"})
    assert.equal(bad.status,2)
    assert.equal(bad.stdout,"")
}
console.log("1081 feed samples, maximum crank error "+worst.toFixed(7)+" m. "+count+" CLI readings, motor power and four negative cases matched.")
