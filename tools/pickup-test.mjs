import {strict as assert} from "node:assert"
import {readFileSync} from "node:fs"
import {e,alloc,floats,native,near} from "./engine.mjs"
import {build,ptr,state,extended,step,mirror,other} from "./instruments.mjs"

const width=e.acoustic_words()
assert.equal(width,2369)
const output=alloc(8*width),air=alloc(8*290)
const rows=floats(output,width),hits=floats(air,290)
const read=file=>readFileSync(file,"utf8")
const at=(r,t)=>near(r,t,"physical event",2e-7)
let compared=0,steps=0
function run(name,plan,n,controls=null) {
    build(plan)
    other.set(state)
    const trace=native("listen",name,n,...controls?[controls]:[]).trim().split("\n").slice(1).map(row=>row.split(",").map(Number))
    const events=[]
    const masks=Array(n).fill(0)
    if(controls) {
        const [header,...lines]=read(controls).trim().split("\n")
        const stop=Number(header.split(" ")[2])
        for(const row of lines) {
            const [,first,mask]=row.split(" ").map(Number)
            masks.fill(mask,first-1,stop)
        }
    }
    for(let i=0;i<n;i++) {
        if(controls) for(const where of [ptr,mirror]) assert.equal(e.press_buttons(where,extended,masks[i]),0)
        assert.equal(e.listen_tick(ptr,extended,0,0,0,0,0,air,290,output,width),0)
        step(1,mirror)
        assert.deepEqual(state,other)
        assert.equal(hits[0],state[5237])
        steps++
        for(let j=0;j<rows[0];j++) {
            const r=rows.slice(1+j*8,9+j*8)
            const values=[i+1,(i+r[3])/120,...r]
            assert(r[3]>=0&&r[3]<=1&&r[4]>0&&r[4]<3000&&r[5]>0&&r[5]<=1)
            values.forEach((v,k)=>near(v,trace[events.length][k],"native pickup "+i+" field "+k))
            events.push(values)
            compared++
        }
    }
    assert.equal(events.length,trace.length)
    return events
}
for(const [id,preset] of [[1,"throw"],[5,"tower"]]) assert.deepEqual(run(preset,"fulcrum 1 "+id,360),[])
const motor=run("drive","fulcrum 1 12",360)
assert.equal(motor.length,360)
for(const [tick,time,kind,id,,,hz,amp,,rate] of motor) {
    const inertia=6*(4+1)/12
    const speed=Math.min(4,5/inertia*tick/120)
    assert.equal(kind,3)
    assert.equal(id,1)
    at(time,(tick-1)/120)
    at(rate,speed)
    at(hz,48+24*speed)
    assert(amp>0)
}
const roll=run("ramp","fulcrum 1 4",180)
assert(roll.length>160)
for(const [tick,,kind,,,,hz,,,speed] of roll) {
    assert.equal(kind,2)
    const v=tick/120*9.81*Math.sin(Math.PI/9)*2/3
    assert(Math.abs(speed-v)<.002)
    at(hz,62+38*speed)
}
const echoes=run("@examples/echo.fcm",read("examples/echo.fcm"),120).filter(row=>row[2]===1)
assert.equal(echoes.length,400)
const mass=2*Math.PI*.03**2
for(const [i,[,time,,left,right,,hz,level,x,impulse]] of echoes.entries()) {
    assert.deepEqual([left,right],[1,2+i%2])
    at(time,(i+.5)*.24/96)
    at(impulse,2*96*mass)
    at(hz,110+500/(.25+Math.sqrt(mass)))
    at(level,192*Math.sqrt(mass)/(192*Math.sqrt(mass)+3))
    at(x,i%2?-.15:.15)
}
const inputs=run("@examples/cart.fcm",read("examples/cart.fcm"),252,"examples/cart.keys")
const jets=inputs.filter(row=>row[2]===4)
assert.equal(jets.length,120)
for(const [i,[tick,,kind,id,body,,hz,,,force]] of jets.entries()) {
    assert.deepEqual([tick,kind,id,body,force],[i+2+(i<60?0:60),4,i<60?2:1,1,8])
    at(hz,190+420*8/33)
}
const rhythm=run("@examples/polybeat.fcm",read("examples/polybeat.fcm"),480)
assert.equal(rhythm.length,18)
for(const [i,speed] of [10.4,7.8,5.2].entries()) {
    const strikes=rhythm.filter(r=>r[2]===1&&r[3]===i+1)
    assert.equal(strikes.length,Math.round(4*speed/5.2))
    for(const [j,row] of strikes.entries()) at(row[1],(j+1)*5.2/speed)
}
const scale=[523.25,659.25,783.99,880,1046.5]
const bells=run("@examples/carillon.fcm",read("examples/carillon.fcm"),480).filter(r=>r[2]===5)
assert.equal(bells.length,10)
for(const [i,[tick,,,beam,,,hz]] of bells.entries()) {
    const x=(beam-3)*1.35
    const travel=i<5?x+3.2:3.6+3.2+3.6-x
    assert.equal(tick,Math.ceil(travel/3.6*120))
    assert.equal(hz,scale[beam-1])
}
const hammers=run("@examples/hammers.fcm",read("examples/hammers.fcm"),600,"examples/hammers.keys")
const chord=hammers.filter(row=>row[2]===5&&row[3]<=4)
assert.equal(chord.length,12)
for(const [tick,,,beam,,,hz] of chord) {
    const button=hammers.filter(r=>r[0]<tick&&r[2]===5&&r[3]===beam+4).at(-1)
    assert.equal(tick-button[0],26)
    assert.equal(hz,scale[beam-1])
}
for(const [index,length,target,status] of [[0,width-1,0,1],[1,width,999,2],[2,width,0,1]]) {
    const before=state.slice(),data=rows.slice(),log=hits.slice()
    assert.equal(e.listen_tick(ptr,extended,target,0,0,0,0,air,index===2?289:290,output,length),status)
    assert.deepEqual(before,state)
    assert.deepEqual(data,rows)
    assert.deepEqual(log,hits)
}
console.log(`${compared} native pickup rows, ${steps} unchanged poses, 400 timed echoes, three tuned machines, ${roll.length} rolling speeds, 360 shaft pitches and 120 jet intervals matched.`)
