import {strict as assert} from "node:assert"
import {readFileSync} from "node:fs"
import {alloc,bytes,e,native,near} from "./engine.mjs"

const src=alloc(65536),out=alloc(14403*4),why=alloc(12)
const {build,ptr,extended,state,step,other,mirror,sensor}=await import("./instruments.mjs")
const tape=new Uint32Array(e.memory.buffer,out,14403),diag=new Uint32Array(e.memory.buffer,why,3)
function decode(text,code=0) {
    const input=Buffer.from(text)
    bytes(src,input.length).set(input)
    const saved=tape.slice()
    assert.equal(e.decode_recording(ptr,extended,src,input.length,out,tape.length,why,3),code?2:0)
    assert.equal(diag[2],code)
    if(code) assert.deepEqual(tape,saved)
}
const down=(mask,id)=>Number(Boolean(mask&(1<<(id-1))))
function reference(text) {
    const [header,...lines]=text.trim().split("\n").map(row=>row.split(" ").slice(1).map(Number))
    const result=Array(header[1]+1).fill(0)
    let presses=0
    for(const [tick,mask] of lines) {
        for(let key=1;key<=4;key++) presses+=down(mask,key)*(1-down(result[tick-1],key))
        result.fill(mask,tick)
    }
    assert.equal(tape[0],header[1])
    assert.equal(tape[1],lines.length)
    assert.equal(tape[2],presses)
    assert.deepEqual(Array.from(tape.slice(3,3+header[1])),result.slice(1))
    return result
}
function expected(name,levels,tick) {
    const applied=levels.slice(1,tick)
    const load=(key,position=false)=>applied.reduce((sum,m,i)=>sum+down(m,key)*(position?applied.length-i:1),0)
    const delta=(pos,lo,hi,force)=>force*(load(hi,pos)-load(lo,pos))/(pos?14400:120)
    if(name==="cart") return [-2+delta(true,1,2,8),0,0,delta(false,1,2,8),0,0]
    if(name==="vector") return [-2+delta(true,1,2,6),-1+delta(true,4,3,6),0,delta(false,1,2,6),delta(false,4,3,6),0]
    let speed=0,angle=0
    for(const level of applied) {
        speed=down(level,3)?Math.min(3,speed+12/(Math.PI*120)):Math.max(0,speed-6/(Math.PI*120))
        angle+=speed/120
    }
    return [0,0,angle-speed/120,0,0,speed]
}
let positions=0
for(const name of ["cart","vector","clutch"]) {
    const machine="examples/"+name+".fcm",keys="examples/"+name+".keys"
    build(readFileSync(machine,"utf8"))
    const text=readFileSync(keys,"utf8")
    decode(text)
    const levels=reference(text)
    const csv=native("play","@"+machine,keys,"--csv").trim().split("\n").slice(1)
        .map(row=>row.split(",").map(Number)).filter(row=>row[1]===1)
    assert.equal(csv.length,levels.length)
    other.set(state)
    for(let i=1;i<levels.length;i++) {
        assert.equal(e.press_buttons(ptr,extended,levels[i]),0)
        step()
        const theory=expected(name,levels,i),row=csv[i]
        assert.equal(row[0],i)
        for(let k=0;k<6;k++) {
            near(state[16+k],theory[k],name+" at tick "+i+" field "+k)
            near(state[16+k],row[k+2],name+" native")
        }
        positions++
    }
    for(let t=1;t<levels.length;) {
        const first=t++
        while(t<levels.length&&levels[t]===levels[first]) t++
        assert.equal(e.press_buttons(mirror,extended,levels[first]),0)
        step(t-first,mirror)
    }
    assert.deepEqual(other,state)
}
build("fulcrum 1 0\nbutton 1\nbutton 2\nbutton 3\nbutton 4")
let level=0
const maskAt=i=>(Math.imul(i,47)^Math.trunc(i/7))&15
const text=["play 1 4000"]
for(let i=1;i<=4000;i++) {
    const next=maskAt(i)
    if(next!==level) text.push(`keys ${i} ${next}`)
    level=next
}
decode(text.join("\n"))
const masks=reference(text.join("\n"))
for(let i=1;i<masks.length;i++) {
    assert.equal(e.press_buttons(ptr,extended,masks[i]),0)
    step()
    for(let key=1;key<=4;key++) {
        assert.equal(sensor(key)[7],down(masks[i],key))
        assert.equal(sensor(key)[8],down(masks[i],key))
    }
}
for(const row of ["keys 0 1","keys 1 16","keys 12 1","keys 1 1\nkeys 1 2","keys 1 0","keys 1 5\nkeys 3 5"]) decode("play 1 10\n"+row,16)
for(const row of ["","play 3 0","play 1 14401","play 1 1\nrandom 1 1"]) decode(row,15)
for(const mask of [16,999,4294967295]) {
    const saved=state.slice()
    assert.equal(e.press_buttons(ptr,extended,mask),2)
    assert.deepEqual(state,saved)
}
assert.equal(e.decode_recording(ptr,extended,src,1,out,14402,why,3),1)
assert.equal(e.decode_recording(ptr,extended,src,1,out,14403,why,2),1)
console.log(`${positions} native and WebAssembly poses match force sums and shaft inertia, 4,000 changing button masks decoded and checked with 16,000 channel readings.`)
