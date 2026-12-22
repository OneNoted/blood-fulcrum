import { strict as assert } from "node:assert"
import { readFileSync } from "node:fs"
import { e, words, frame, floats, bytes, alloc, json, near } from "./engine.mjs"

const id=frame(), tmp=alloc(65536), err=alloc(12)
const state=floats(id), why=new Uint32Array(e.memory.buffer,err,3)
function build(s,expected=0) {
    const data=Buffer.from(s)
    bytes(tmp,data.length).set(data)
    const previous=state.slice()
    const result=e.blueprint(tmp,data.length,id,words,err,3)
    assert.equal(result,expected?2:0,"at "+why.join(","))
    assert.equal(why[2],expected)
    if(expected) assert.deepEqual(state,previous)
    else assert.equal(e.run_ticks(id,words,0),0)
}

const example="examples/bell-crank.fcm"
build(readFileSync(example))
for (const n of [0,20,120,240,480]) {
    const report=json("run",example,n,"--json")
    assert.equal(e.run_ticks(id,words,n-state[1]),0)
    near(state[18]+state[26],Math.PI,"mirror gear phase",.0001)
    report.bodies.forEach((b,i)=>{
        const k=16+8*i
        near(state[k],b.at.x)
        near(state[k+1],b.at.y)
        near(state[k+2],b.angle)
        near(state[k+5],b.spin)
    })
}
for (let i=1;i<=128;i++) {
    const mass = 1+i%9, diameter = (i%10+2)/4
    const rad = diameter/2, arm = i%17-8, length=1+i%3
    const s = `fulcrum 1 0
disc 0 0 .5 1 .5 0
box 1 4 1 1 0 1 0 0
adddisc 2 ${1+arm} 4 .5 1 0 0
pin 0 2 1 4
drive 1 2 4
reshape 2 ${length} 1 2 0 0
reshape 3 ${diameter} ${diameter} ${mass} 0 .4
duplicate 2 1 -4
erase 1
pivot 1 1 4
pin 0 2 1 -4
gear 1 2 -1
ratio 3 2
rod 1 2 0 0 0 4 4
tension 4 5 0 0
unlink 4`
    build(s)
    const m=mass*Math.PI*rad**2, plank=length*2, x=m*arm/(m+plank)
    const inertia=m*(rad**2/2+(arm-x)**2)+plank*((length**2+1)/12+x**2)
    near(1/state[22],m+plank)
    near(1/state[23],inertia)
    near(1/state[31],inertia)
    near(state[16],x+1)
    near(state[411],1)
    near(state[427],1+arm)
    near(state[1680+18],1)
    assert.equal(state[1680+2*26+12],2)
    assert.equal(e.run_ticks(id,words,10),0)
    near(state[21]+state[29]*2,0,"mesh",.0001)
    build(s+"\ntrim 2")
    near(1/state[22],plank)
    near(1/state[23],plank*(length**2+1)/12)
}

const copies="fulcrum 1 2\naddbox 1 2 0 3 1 0 1 0 1\n"+"duplicate 1 1 0\n".repeat(38)
build(copies)
assert.equal(state[3],79)
build(copies+"duplicate 1 1 0",7)
build(copies+"density 1 0\nreshape 1 1 1 1 0 0",6)
build(copies+"erase 2\nunlink 0",6)
build(copies+"trim 80",6)
build(copies+"reshape 1 1 1 -1 0 0",5)
console.log("128 edited and trimmed compound bodies, five bell crank trajectories and five atomic rejection cases passed.")
