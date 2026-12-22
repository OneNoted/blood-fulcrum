import {strict as assert} from "node:assert"
import {e,alloc,floats,json,near} from "./engine.mjs"
import {ptr,extended,state,build} from "./instruments.mjs"

const src=alloc(128),dst=alloc(80)
const input=floats(src,16),out=floats(dst,10)
const cross=([x,y],[a,b])=>x*b-y*a
const sub=([x,y],[a,b])=>[x-a,y-b]
const dist=([x,y])=>Math.hypot(x,y)
const dot=([x,y],[a,b])=>x*a+y*b
const scale=([x,y],s)=>[x*s,y*s]
const pos=(s,t)=>[s[1]+t*s[6],s[2]+t*s[7]]
const radius=s=>s[0]?s[3]:0
function vertices([disc,x,y,w,h,t]) {
    if(disc) return [[x,y]]
    const c=Math.cos(t),s=Math.sin(t)
    return [[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>[
        x+(w*i*c-h*j*s)/2,y+(w*i*s+h*j*c)/2])
}
function half(points) {
    const boundary=[]
    for(const p of points) {
        while(boundary.length>1&&cross(sub(boundary.at(-1),boundary.at(-2)),sub(p,boundary.at(-1)))<=0) boundary.pop()
        boundary.push(p)
    }
    return boundary.slice(0,-1)
}
function hull(points) {
    if(points.length===1) return points
    points.sort(([x,y],[a,b])=>x-a||y-b)
    return half(points).concat(half(points.reverse()))
}
function distance(boundary,p) {
    if(boundary.length===1) return dist(sub(p,boundary[0]))
    let inside=true,best=Infinity
    for(let i=0;i<boundary.length;i++) {
        const a=boundary[i],v=sub(boundary[(i+1)%boundary.length],a),q=sub(p,a)
        if(cross(v,q)<0) inside=false
        const u=Math.min(1,Math.max(0,dot(q,v)/dot(v,v)))
        best=Math.min(best,dist(sub(q,scale(v,u))))
    }
    return inside?-best:best
}
function predict(a,b) {
    const cloud=vertices(a).flatMap(p=>vertices(b).map(q=>sub(p,q)))
    const poly=hull(cloud),travel=sub(b.slice(6),a.slice(6))
    const gap=t=>distance(poly,scale(travel,t))-radius(a)-radius(b)
    if(gap(0)<=0) return 0
    let l=0,r=1
    for(let i=0;i<80;i++) {
        const p=(2*l+r)/3,q=(l+2*r)/3
        if(gap(p)<gap(q)) r=q
        else l=p
    }
    if(gap(r)>1e-10) return null
    l=0
    for(let i=0;i<56;i++) {
        const mid=(l+r)/2
        if(gap(mid)>1e-12) l=mid
        else r=mid
    }
    return r
}

function query(a,b) {
    input.set([...a,...b])
    assert.equal(e.sweep_shapes(src,16,dst,10),0)
    return Array.from(out)
}
let seed=17302547
function unit() {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    return seed/2**32
}
const symmetric=s=>s*(unit()*2-1)
const shape=disc=>[disc,symmetric(3),symmetric(3),.02+unit()*1.8,.02+unit()*2,symmetric(4),symmetric(8),symmetric(8)]
let impacts=0,overlaps=0,clear=0
for(let i=0;i<2400;i++) {
    const a=shape(i&1),b=shape((i>>1)&1)
    if(i%3===0) {
        a[6]=b[6]+1.5*(b[1]-a[1])
        a[7]=b[7]+1.5*(b[2]-a[2])
    }
    const t=predict(a,b),[hit,time,inside,x,y,nx,ny]=query(a,b)
    const reverse=query(b,a)
    assert.equal(hit,reverse[0])
    assert.equal(hit,Number(t!==null),JSON.stringify({a,b,t,time}))
    if(t===null) { clear++; continue }
    near(time,t,"first touch",1e-7)
    near(reverse[1],t,"reverse",1e-7)
    near(Math.hypot(nx,ny),1)
    near(nx,-reverse[5])
    near(ny,-reverse[6])
    if(t===0) {
        assert.equal(inside,1)
        overlaps++
        continue
    }
    impacts++
    assert.equal(inside,0)
    assert(dot(sub(b.slice(6),a.slice(6)),[nx,ny])<1e-9)
    for(const s of [a,b]) {
        const placed=[s[0],...pos(s,time),...s.slice(3)]
        near(distance(vertices(placed),[x,y]),radius(s),"contact point")
    }
}
assert(impacts>600&&overlaps>150&&clear>700)

for(const [i,n] of [[3,-1],[12,NaN],[15,Infinity],[8,.3]]) {
    input.set([...shape(0),...shape(0)])
    input[i]=n
    const saved=out.slice()
    assert.equal(e.sweep_shapes(src,16,dst,10),2)
    assert.deepEqual(out,saved)
}
assert.equal(e.sweep_shapes(src,15,dst,10),1)
assert.equal(e.sweep_shapes(src,16,dst,9),1)
const cli=json("sweep","disc",3,3,.5,-4,-4,"box",0,0,2,2,0,0,0,"--json")
near(cli.fraction,(2-Math.SQRT1_2/2)/4)
near(cli.normal.x,-Math.SQRT1_2)
build(`fulcrum 1 2`)
const start=state.slice()
assert.equal(e.cast_body(ptr,extended,1,8,0,dst,10),0)
assert.deepEqual(state,start)
const cast=json("cast","exchange",1,8,0,"--json")
near(cast.fraction,3/8)
assert.deepEqual(Array.from(out),[1,3/8,0,1.5,0,1,0,1,2,2])
for(const id of [0,5]) assert.equal(e.cast_body(ptr,extended,id,0,0,dst,10),2)
console.log(`2,400 casts and reversals checked against independent convex hull distances. ${impacts} impacts, ${overlaps} overlaps, ${clear} clear paths.`)
