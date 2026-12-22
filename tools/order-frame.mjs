import { strict as assert } from "node:assert"
import { readFileSync, readdirSync } from "node:fs"
import { e, bytes, alloc, floats, native } from "./engine.mjs"

const files=readdirSync("orders").filter(name=>name.endsWith(".fjo"))
const count=e.automation_words(),n=e.order_words()
assert.equal(n,128)
const frame=alloc(count*8),ptr=alloc(n*8),answer=alloc(n*8),source=alloc(65536),why=alloc(12)
const state=floats(frame,count),card=floats(ptr,n),replay=floats(answer,n),diagnostic=new Uint32Array(e.memory.buffer,why,3)
function write(text) {
    const data=Buffer.from(text)
    bytes(source,data.length).set(data)
    return data.length
}
const load=text=>e.load_order(source,write(text),frame,count,ptr,n,why,3)
const advance=ticks=>e.advance_order(frame,count,ptr,n,ticks)
const test=text=>e.replay_order(source,write(text),answer,n,why,3)
function csvPosition() {
    const k=16+card[114]*3
    return [state[1],card[114],card[114]<card[6]?card[k]:0,card[115],card[114]<card[6]?card[k+2]:0,card[116],card[112],card[117],card[118]]
}
function restore(sample) {
    state.set(sample.data)
    card.set(sample.card)
}
const sample=()=>({data:state.slice(),card:card.slice()})

let ticks=0,batches=0
for(const file of files) {
    const path="orders/"+file,build="orders/answers/"+file.replace(".fjo",".txt")
    for(const solved of [false,true]) {
        const base=readFileSync(path,"utf8")
        const text=base+(solved?readFileSync(build,"utf8"):"")
        const stream=native("judge",path,...(solved?[build]:[]),"--csv").trim().split("\n")
        assert.equal(stream.shift(),"tick,completed,sensor,progress,required,blocked,outcome,stars,score")
        assert.equal(load(text),0,path+" "+diagnostic.join(","))
        assert.equal(card[8],base.length)
        assert(text.slice(card[7]).startsWith("order 1 "))
        const initial=sample()
        assert.equal(test(text),0)
        let middle
        for(const [t,row] of stream.entries()) {
            if(t) assert.equal(advance(1),0,file+" at tick "+t)
            if(t===Math.floor(stream.length/2)) middle=sample()
            assert.deepEqual(csvPosition(),row.split(",").map(Number),file+" at "+t)
            ticks++
        }
        assert.deepEqual(card,replay)
        const end=sample()
        assert.equal(advance(1200),0)
        assert.deepEqual(sample(),end)
        for(const start of [middle,initial]) {
            restore(start)
            while(!card[112]) {
                assert.equal(advance((batches*13)%47+1),0)
                assert(++batches<3000)
            }
            assert.deepEqual(card,end.card)
            assert.deepEqual(state.slice(0,16),end.data.slice(0,16))
            assert.deepEqual(state.slice(16,16+state[2]*8),end.data.slice(16,16+state[2]*8))
        }
    }
}

const fresh=readFileSync("orders/dispatch.fjo","utf8")
assert.equal(load(fresh),0)
const initial=sample()
for(const [offset,bad] of [[0,2],[1,0],[2,NaN],[3,12],[4,Infinity],[5,-1],[6,9],[7,1e9],[8,0],[9,49],[11,50],[12,0],[13,25],[16,8],[17,3],[18,0],[40,1],[41,.5],[112,7],[113,1],[114,5],[115,1],[116,1],[117,3],[118,10],[120,1]]) {
    restore(initial)
    card[offset]=bad
    const saved=sample()
    assert.equal(advance(1),3,"damaged card slot "+offset)
    assert.deepEqual(sample(),saved)
}
restore(initial)
for(const text of ["",fresh+"erase 2",fresh+"box 0 0 1 1 0 1 1 1",fresh.replace("trip 2 1","trip 2 0"),fresh.replace("allow","illegal")]) {
    const before=sample()
    assert.equal(load(text),2)
    assert(diagnostic[2]>0)
    assert.deepEqual(sample(),before)
}
assert.equal(advance(14401),2)
assert.equal(e.load_order(source,write(fresh),frame,count-1,ptr,n,why,3),1)
assert.equal(e.advance_order(frame,count,ptr,n-1,1),1)
assert.deepEqual(sample(),initial)
console.log(ticks+" native and Wasm score rows matched, "+batches+" split batches including mid-run resumes, damaged cards and short buffer checks passed.")
