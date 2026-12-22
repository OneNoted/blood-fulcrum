import {strict as assert} from "node:assert"
import {readFileSync} from "node:fs"
import {e,alloc,floats,json,native,near} from "./engine.mjs"
import {build,ptr,extended,state,step,sensor,mirror,other} from "./instruments.mjs"

const echo=readFileSync("examples/echo.fcm","utf8")
const dest=alloc(290*8),log=floats(dest,290)
function flight() {
    assert.equal(e.flight_tick(ptr,extended,dest,290),0)
    assert.equal(log[0],state[5237])
    assert.equal(log[1],state[5247])
    const hits=Array.from({length:log[0]},(_,i)=>Array.from(log.slice(2+9*i,11+9*i)))
    if(hits.length) assert.deepEqual(Array.from(state.slice(5238,5247)),hits.at(-1))
    return hits
}
function line(...parts) {
    return parts.map(a=>typeof a==="number"?a.toFixed(9):a).join(" ")
}
function shifted(length,speed,time) {
    const d=speed*time,reflections=Math.floor((d+length)/(2*length))
    if(Math.abs(speed)<=.35&&reflections!==0) return [Math.sign(speed)*length,0]
    const sign=reflections%2===0?1:-1
    return [sign*(d-reflections*2*length),speed*sign]
}
function billiard(angle,width,height,steps) {
    const ux=Number((93*Math.cos(angle)).toFixed(9)),uy=Number((93*Math.sin(angle)).toFixed(9))
    const radius=.035,mass=Math.PI*radius**2*3.25
    const plan=[
        "fulcrum 1 0","flight 1","gravity 0 0",line("disc",0,0,radius,3.25,1,0),
        line("velocity",1,ux,uy,0),
        ...[1,-1].map(s=>line("box",s*(width+radius+.02),0,.04,height*2+1,0,0,1,0)),
        ...[1,-1].map(s=>line("box",0,s*(height+radius+.02),width*2+1,.04,0,0,1,0))
    ].join("\n")
    build(plan)
    const expected=[]
    for(const [axis,speed,length] of [[0,ux,width],[1,uy,height]]) {
        const first=length/Math.abs(speed)
        for(let i=0;(2*i+1)*first<=steps/120;i++) {
            const time=(2*i+1)*first,sign=Math.sign(speed)*(i%2===0?1:-1)
            const x=axis===0?sign*(width+radius):shifted(width,ux,time)[0]
            const y=axis===1?sign*(height+radius):shifted(height,uy,time)[0]
            const right=2+2*axis+(sign===1?0:1)
            const stops=Math.abs(speed)<=.35
            expected.push([time,1,right,x,y,axis?0:sign,axis?sign:0,(stops?1:2)*mass*Math.abs(speed),0])
            if(stops) break
        }
    }
    expected.sort(([a],[b])=>a-b)
    let total=0
    for(let i=0;i<steps;i++) {
        const hits=flight()
        assert.equal(log[1],0)
        for(const [fraction,...others] of hits) {
            assert(fraction>=0&&fraction<=1)
            const found=[(i+fraction)/120,...others]
            const next=expected[total++]
            assert(next)
            found.forEach((v,k)=>near(v,next[k],"unfolded reflection "+k,1e-7))
        }
        const t=(i+1)/120
        const [x,vx]=shifted(width,ux,t),[y,vy]=shifted(height,uy,t)
        for(const [k,v] of [[16,x],[17,y],[19,vx],[20,vy],[9,mass*(vx**2+vy**2)*.5]]) {
            near(state[k],v,"free motion "+k,1e-7)
        }
    }
    assert.equal(total,expected.length)
    assert.equal(state[5235],total)
    return total
}
let reflected=0
for(let i=0;i<28;i++) reflected+=billiard(i*1.03+.1,.147+i*.006,.209+i*.004,150)
assert(reflected>7000)
const path="examples/echo.fcm"
const csv=native("impacts","@"+path,120).trim().split("\n").slice(1).map(s=>s.split(",").map(Number))
assert.equal(csv.length,400)
build(echo)
other.set(state)
let count=0
for(let i=0;i<120;i++) {
    for(const hit of flight()) {
        const [tick,time,...row]=csv[count]
        assert.equal(tick,i+1)
        near(time,(count+.5)/400,"exact echo")
        near(time,(i+hit[0])/120)
        hit.forEach((v,k)=>near(v,row[k]))
        count++
    }
}
assert.equal(count,400)
assert.equal(sensor(1)[9],400)
assert.equal(sensor(2)[9],200)
assert.equal(sensor(3)[9],200)
step(120,mirror)
assert.deepEqual(other,state)
const result=json("run",path,120,"--json")
assert.equal(result.impacts,400)
assert.equal(result.saturations,0)
near(result.bodies[0].at.x,0)
assert.equal(result.sensors[0].trips,400)

for(let i=1;i<=180;i++) {
    const angle=i*.13,u=[Math.cos(angle),Math.sin(angle)],v=[-u[1],u[0]]
    const ca=.03,cb=.04,ma=Math.PI*ca**2*5,mb=Math.PI*cb**2*3
    const speed=72,drag=(i%11)-5,restitution=(i%7)/8
    const x=-.32*u[0],y=-.32*u[1],t=(.32-ca-cb)/speed
    const plan=[
        "fulcrum 1 0","flight 1","gravity 0 0",
        line("disc",x,y,ca,5,restitution,0),
        line("disc",0,0,cb,3,0,0),
        line("velocity",1,speed*u[0]+drag*v[0],speed*u[1]+drag*v[1],0),
        line("velocity",2,drag*v[0],drag*v[1],0)
    ].join("\n")
    build(plan)
    const hits=flight()
    assert.equal(hits.length,1)
    const J=(1+restitution)*speed/(1/ma+1/mb)
    near(hits[0][0]/120,t)
    near(hits[0][7],J)
    for(let axis=0;axis<2;axis++) {
        const av=(speed-J/ma)*u[axis]+drag*v[axis],bv=J/mb*u[axis]+drag*v[axis]
        near(state[19+axis],av,"disc A",2e-6)
        near(state[27+axis],bv,"disc B",2e-6)
        near(state[16+axis],-(ca+cb)*u[axis]+t*drag*v[axis]+(1/120-t)*av,"exit A")
        near(state[24+axis],t*drag*v[axis]+(1/120-t)*bv,"exit B")
    }
}
build("fulcrum 1 2")
const saved=state.slice(),record=log.slice()
assert.equal(e.flight_tick(ptr,extended,dest,289),1)
assert.equal(e.flight_tick(ptr,extended,dest,290),2)
assert.deepEqual(state,saved)
assert.deepEqual(log,record)
build(echo)
state[19]=5000
const capped=flight()
assert.equal(capped.length,32)
assert.equal(log[1],1)
near(state[16],-.12)
assert.equal(state[5236],1)
step(1)
assert.equal(state[5236],2)
for(const [k,value] of [[5234,2],[5235,Infinity],[5236,4],[5235,1]]) {
    const old=state[k]
    state[k]=value
    assert.equal(e.flight_tick(ptr,extended,dest,290),3)
    assert.equal(state[k],value)
    state[k]=old
}
console.log(`${reflected} contacts matched unfolded tables, 180 moving pairs conserved momentum, 400 native and WebAssembly impacts and beam counts agreed. Event cap, short outputs and damaged frames checked.`)
