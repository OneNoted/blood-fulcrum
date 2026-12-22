const e = new WebAssembly.Instance(new WebAssembly.Module(Uint8Array.from(atob(encoded),c=>c.charCodeAt(0)))).exports
const count=e.automation_words()
const alloc=n=>e.blood_alloc(n,8)
const runningFrame=alloc(8*count), spareFrame=alloc(8*count)
const planStore=alloc(65536), errors=alloc(12), result=alloc(1158*8)
const state=new Float64Array(e.memory.buffer,runningFrame,count)
const scratch=new Float64Array(e.memory.buffer,spareFrame,count)
const textBuffer=new Uint8Array(e.memory.buffer,planStore,65536)
const diagnostic=new Uint32Array(e.memory.buffer,errors,3)
const work=new Float64Array(e.memory.buffer,result,1158)
const errorTypes=["","Start with one ‘fulcrum 1 BASE’ header, using 0 to 16.","Unknown instruction.","Wrong number of values.","Expected a decimal number.","Value outside the working range.","Check the selected bodies, materials or joints.","The machine is at capacity.","Limit the plan to 65,536 bytes."]
function assemble(text) {
    const bytes=new TextEncoder().encode(text)
    if(bytes.length>65536) return {error:errorTypes[8]}
    textBuffer.set(bytes)
    if(e.blueprint(planStore,bytes.length,spareFrame,count,errors,3)) {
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
    return {start:scratch.slice(),rims}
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
function tickWorld(ticks,pull) {
    if(!pull) return e.run_ticks(runningFrame,count,ticks)
    return e.drag_ticks(runningFrame,count,ticks,pull.id,pull.lx,pull.ly,pull.end.x,pull.end.y)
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
