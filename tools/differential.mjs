import { strict as assert } from "node:assert"
import { e, words, frame, floats, native, json, names, near } from "./engine.mjs"

const row = frame(), twin = frame(), independent = frame()
const a = floats(row), b = floats(twin), free = floats(independent)
const counts = [0,150,152,230,200,76,155,240,185,176,120,168,250,155,180,185,175]
let poses = 0, torques = 0, batches = 0
assert.equal(e.machine(0,independent,words),0)
assert.equal(e.run_ticks(independent,words,27),0)
assert.equal(free[1],27)
const unchanged = free.slice()
for (let id=1; id<counts.length; id++) {
    const name = names[id], n=counts[id]
    const rows = native("demo",name,n,"--csv").trim().split("\n").slice(1).map(s=>s.split(",").map(Number))
    const result = json("demo",name,n,"--json")
    assert.equal(e.machine(id,row,words),0)
    assert.equal(e.machine(id,twin,words),0)
    const bodies = a[2]
    assert.equal(rows.length,bodies*(n+1))
    for (let i=0; i<=n; i++) {
        if (i) assert.equal(e.run_ticks(row,words,1),0)
        assert.equal(a[1],i)
        for(let j=0; j<bodies; j++) {
            const [time,num,...record] = rows[i*bodies+j]
            assert.equal(time,i)
            assert.equal(num,j+1)
            for(let k=0;k<6;k++)near(a[16+8*j+k],record[k],name+" tick "+i+" body "+j+" axis "+k)
            poses++
        }
        if(i%13===0 || i===n) {
            assert.equal(e.run_ticks(twin,words,i-b[1]),0)
            assert.deepEqual(a,b)
            batches++
        }
    }
    assert.equal(a[7],result.contacts)
    assert.equal(a[8],result.omitted)
    const t = result.totals
    for(const [i,x] of [t.kinetic,t.potential,t.elastic,t.linear.x,t.linear.y,t.angular].entries()) near(a[9+i],x,name)
    assert.equal(a[4],result.links.length)
    for (let j=0;j<a[4];j++) {
        const link=result.links[j], k=1680+26*j
        const data = [link.left.x,link.left.y,link.right.x,link.right.y,link.force.x,link.force.y,link.torque,link.error,link.angle_error]
        for (const [q,x] of data.entries()) near(a[k+16+q],x,name+" link "+j)
        torques++
    }
    assert.deepEqual(free,unchanged)
}

assert.equal(e.machine(14,row,words),0)
const before = a.slice()
for(const [key,value] of [[0,3],[1,1.3],[2,49],[3,-1],[4,100],[5,NaN],[16,Infinity],[21,-Infinity],
        [22,0],[400,0],[401,0.5],[402,-.2],[406,0.7],[408,-1],[409,2],
        [1680,0],[1681,99],[1682,.1],[1691,-1],[1690,NaN],[1680+26*3+14,0]]) {
    a.set(before)
    a[key] = value
    const invalid = a.slice()
    assert.equal(e.run_ticks(row,words,10),3,key+" "+value)
    assert.deepEqual(a,invalid)
    assert.equal(e.machine_pick(row,words,0,0),0)
}

a.set(before)
a[0]=2
const incomplete=a.slice()
assert.equal(e.run_ticks(row,words,10),1)
assert.deepEqual(a,incomplete)
a.set(before)
assert.equal(e.run_ticks(row,words-1,2),1)
assert.equal(e.machine(17,row,words),2)
assert.equal(e.run_ticks(row,words,14401),2)
assert.deepEqual(a,before)
console.log(poses+" body poses, "+batches+" independent batches, "+torques+" final link loads and invalid inputs verified.")
