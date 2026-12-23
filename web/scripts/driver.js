const e = new WebAssembly.Instance(new WebAssembly.Module(Uint8Array.from(atob(encoded),c=>c.charCodeAt(0)))).exports
e.blood_free(e.blood_alloc(1<<22,8),1<<22)
const count=e.automation_words()
const alloc=n=>e.blood_alloc(n,8)
const runningFrame=alloc(8*count), spareFrame=alloc(8*count)
const planStore=alloc(65536), errors=alloc(12), result=alloc(1796*8)
const cardSize=e.order_words()
const scorePtr=alloc(8*cardSize),scratchScore=alloc(8*cardSize),reference=alloc(65536)
const cabinetPtr=alloc(8*count),roundPtr=alloc(8*cardSize),tapePtr=alloc(14403*4)
const pickupSize=e.acoustic_words(),mixerSize=e.mixer_words()
const pickupPtr=alloc(8*pickupSize),mixerPtr=alloc(8*mixerSize),channelPtr=alloc(8*400),pcmPtr=alloc(800)
const replayPtr=alloc(8*count),replayScore=alloc(8*cardSize)
const replayFrame=new Float64Array(e.memory.buffer,replayPtr,count),replayCard=new Float64Array(e.memory.buffer,replayScore,cardSize)
const mixer=new Float64Array(e.memory.buffer,mixerPtr,mixerSize)
const cues=new Float64Array(e.memory.buffer,pickupPtr,pickupSize)
const pcm=new Uint8Array(e.memory.buffer,pcmPtr,800)
const cabinetState=new Float64Array(e.memory.buffer,cabinetPtr,count)
const round=new Float64Array(e.memory.buffer,roundPtr,cardSize)
const tape=new Uint32Array(e.memory.buffer,tapePtr,14403)
const card=new Float64Array(e.memory.buffer,scorePtr,cardSize)
const intake=new Float64Array(e.memory.buffer,scratchScore,cardSize)
const template=new Uint8Array(e.memory.buffer,reference,65536)
const state=new Float64Array(e.memory.buffer,runningFrame,count)
const scratch=new Float64Array(e.memory.buffer,spareFrame,count)
const textBuffer=new Uint8Array(e.memory.buffer,planStore,65536)
const diagnostic=new Uint32Array(e.memory.buffer,errors,3)
const work=new Float64Array(e.memory.buffer,result,1796)
const errorTypes=["","Start with one ‘fulcrum 1 BASE’ header, using 0 to 16.","Unknown instruction.","Wrong number of values.","Expected a decimal number.","Value outside the working range.","Check the selected bodies, materials or joints.","The machine is at capacity.","Limit the plan to 65,536 bytes.",
    "Check the deadline, budget, targets, stock and build marker.","Check each goal and guard sensor.","That part is locked or unavailable in this order.",
    "Over budget. Remove a part or choose cheaper stock.","Check the part size and power limits.","The supplied machine or work order has changed.",
    "Check the play header and connected buttons.","Check the tick and button levels.","Check the arcade rules, goals and connected buttons."]
const orderText=text=>/^[ \t\r]*order(?:\s|$)/m.test(text)
function assemble(text) {
    const bytes=new TextEncoder().encode(text)
    if(bytes.length>65536) return {error:errorTypes[8]}
    textBuffer.set(bytes)
    const assignment=orderText(text)
    const status=assignment?e.load_order(planStore,bytes.length,spareFrame,count,scratchScore,cardSize,errors,3):
        e.blueprint(planStore,bytes.length,spareFrame,count,errors,3)
    if(status) {
        const [row,column,code]=diagnostic
        return {error:`Line ${row}, column ${column} · ${errorTypes[code]}`,row,column}
    }
    const rims=new Map()
    for(let i=1;i<=scratch[3];i++) {
        const k=partAt(i)
        if(!scratch[k+1]||e.bench_wheel(spareFrame,count,i,result,work.length)||!work[0]) continue
        const shape=new Path2D()
        for(let j=0;j<work[1];j++) shape.lineTo(work[6+2*j],-work[7+2*j])
        shape.closePath()
        rims.set(i,{shape,teeth:work[0],pitch:work[4]})
    }
    return {start:scratch.slice(),rims,order:assignment?intake.slice():null}
}
function probeAt(p,radius,frame=runningFrame) {
    if(e.bench_probe(frame,count,p.x,p.y,radius,result,18)) throw Error("Point outside the drawing range")
    const [part,id,otherPart,other,link,gap,x,y,snap,lx,ly,vx,vy,left,bottom,right,top,distance]=work
    const sensor=frame===runningFrame&&state[5232]?e.bench_sensor(frame,count,p.x,p.y,radius):0
    return {part,id,otherPart,other,link,gap,x,y,snap,lx,ly,vx,vy,left,bottom,right,top,distance,sensor}
}
function capture(frame,sig) {
    if(frame!==state) scratch.set(frame)
    if(e.bench_sample(frame===state?runningFrame:spareFrame,count,sig.metric,sig.id,result,2)) return 0
    return work[1]
}
function fitBox(frame) {
    scratch.set(frame)
    return probeAt({x:0,y:0},0,spareFrame)
}
function tickWorld(pull) {
    if(ui.order) return e.listen_order(runningFrame,count,scorePtr,cardSize,pickupPtr,pickupSize)
    if(benchPad.connected&&e.press_buttons(runningFrame,count,readPad(benchPad))) return 2
    const code=e.listen_tick(runningFrame,count,pull?.id||0,pull?.lx||0,pull?.ly||0,pull?.end.x||0,pull?.end.y||0,result,work.length,pickupPtr,pickupSize)
    if(!code&&state[5234]) captureImpacts()
    return code
}
function sendImpulse(id,start,vector) {
    return e.bench_kick(runningFrame,count,id,start.x,start.y,vector.x,vector.y)
}

function captureEvents() {
    if(e.bench_events(runningFrame,count,result,work.length)) return
    const n=work[0]
    for(let i=0;i<n;i++) ui.events.push(work.slice(1+i*7,8+i*7))
    let discarded=0
    while(discarded<ui.events.length&&ui.events[discarded][0]<state[1]-960) discarded++
    if(discarded) ui.events.splice(0,discarded)
}

function matchesOrder(original,source) {
    const a=new TextEncoder().encode(original),b=new TextEncoder().encode(source)
    if(a.length>template.length||b.length>textBuffer.length) return false
    template.set(a)
    textBuffer.set(b)
    return !!e.order_matches(reference,a.length,planStore,b.length)
}
function stockCode(word) {
    const bytes=new TextEncoder().encode(word)
    textBuffer.set(bytes)
    return e.item_code(planStore,bytes.length)
}
