import { strict as assert } from "node:assert"
import {e, words, frame, floats, bytes, alloc, near} from "./engine.mjs"

const id=frame(), src=alloc(1024), err=alloc(12), probe=alloc(18*8)
const state=floats(id), out=floats(probe,18)
function build(s) {
    const data=Buffer.from("fulcrum 1 0\n"+s)
    bytes(src,data.length).set(data)
    assert.equal(e.blueprint(src,data.length,id,words,err,3),0)
}
const h=1/120
for (let i=1;i<=128;i++) {
    const w=1+i%8/4, l=.8+i%6/6, density=i%5+1, rotation=i*31
    const a=rotation*Math.PI/180, c=Math.cos(a), s=Math.sin(a)
    const lx=(i%7-3)*w/8, ly=(i%9-4)*l/10
    const x=lx*c-ly*s, y=lx*s+ly*c
    build(`gravity 0 0\nbox 0 0 ${w} ${l.toFixed(9)} ${rotation} ${density} 0 .4`)
    assert.equal(e.bench_probe(id,words,x,y,.01,probe,18),0)
    assert.equal(out[1],1)
    near(out[9],lx)
    near(out[10],ly)
    near(out[15],(w*Math.abs(c)+l*Math.abs(s))/2)
    near(out[16],(w*Math.abs(s)+l*Math.abs(c))/2)
    const m=w*l*density, inertia=m*(w*w+l*l)/12
    const shot=state.slice()
    assert.equal(e.bench_kick(id,words,1,x,y,1,-2),0)
    near(state[19],1/m)
    near(state[20],-2/m)
    near(state[21],(-2*x-y)/inertia)
    near(state[9],2.5/m+(-2*x-y)**2/(2*inertia))
    state.set(shot)
    const dx=.08, dy=.12
    assert.equal(e.drag_ticks(id,words,1,1,lx,ly,x+dx,y+dy),0)
    const k=22**2*m, t=h*(44*m+h*k)
    const xx=1+t*(1/m+y*y/inertia), xy=-t*x*y/inertia, yy=1+t*(1/m+x*x/inertia)
    const det=xx*yy-xy**2
    const jx=h*k*(yy*dx-xy*dy)/det, jy=h*k*(xx*dy-xy*dx)/det
    near(state[19],jx/m)
    near(state[20],jy/m)
    near(state[21],(x*jy-y*jx)/inertia)
}
for (const density of [.1,.5,1,5,50]) {
    build(`disc 0 3 1 ${density} 0 0`)
    const initial=state.slice()
    assert.equal(e.drag_ticks(id,words,400,1,0,0,0,3),0)
    const sag=9.81*(1+h*(44+22**2*h)/2)/22**2
    near(state[17],3-sag,"elastic deflection")
    near(state[20],-9.81*h/2)
    const current=state.slice()
    state.set(initial)
    for (const n of [30,1,284,85]) assert.equal(e.drag_ticks(id,words,n,1,0,0,0,3),0)
    assert.deepEqual(state,current)
}
const before=state.slice()
for (const invalid of [-Infinity,Infinity,NaN,1e9]) {
    assert.equal(e.drag_ticks(id,words,3,1,0,invalid,0,3),2)
    assert.equal(e.bench_kick(id,words,1,0,0,1,invalid),2)
    assert.equal(e.bench_probe(id,words,invalid,0,.1,probe,18),2)
}
assert.deepEqual(before,state)
console.log("128 rotated probes, off-centre impulses and damped point pulls matched predictions. Five suspended masses held at the analytical deflection.")
