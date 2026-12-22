import { strict as assert } from "node:assert"
import { e, floats, bytes, alloc, words } from "./engine.mjs"

export const extended=e.automation_words()
assert.equal(words,5232)
assert.equal(extended,6208)
const tmp=alloc(65536), errors=alloc(12), result=alloc(16)
export const ptr=alloc(extended*8), mirror=alloc(extended*8)
export const state=floats(ptr,extended), other=floats(mirror,extended)
const diag=new Uint32Array(e.memory.buffer,errors,3)
export function build(plan,status=0,frame=ptr,n=extended) {
    const data=Buffer.from(plan),before=floats(frame,n).slice()
    assert(data.length<=65536)
    bytes(tmp,data.length).set(data)
    assert.equal(e.blueprint(tmp,data.length,frame,n,errors,3),status,"diagnostic "+diag.join(","))
    if(status) assert.deepEqual(floats(frame,n),before)
}
export function step(n=1,frame=ptr) {
    assert.equal(e.run_ticks(frame,extended,n),0)
}
export function sample(metric,id) {
    assert.equal(e.bench_sample(ptr,extended,metric,id,result,2),0)
    return floats(result,2)[1]
}
export const sensor=id=>state.subarray(5248+24*(id-1),5248+24*id)
