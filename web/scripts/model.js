const ui={
    name:"", source:"", start:null, rims:null, order:null,
    selection:{kind:"world",id:0}, tab:"properties", tool:"select", join:0, snap:true,
    run:false, speed:1, carry:0, last:0, drag:null, hover:null, dirty:true,
    layers:{grid:true,labels:true,trails:false,contacts:false,velocity:false,forces:false},
    impacts:[], aim:null, marker:null,
    events:[], samples:[], cursor:0, signal:{metric:4,id:0},
    undo:[], redo:[], scope:true, noticeTimer:0,
}
const view={width:0,height:0,x:0,y:0,scale:1,fit:1}
const selected=(kind,id)=>({kind,id})
const machineSelection=()=>selected("world",0)
const selectionSize=kind=>({part:state[3],link:state[4],sensor:state[5232],relay:state[5233]})[kind]||0
function selectedBody() {
    return ui.selection.kind==="part"?state[partAt(ui.selection.id)]:0
}
function nameOf(f,id) {
    const k=partAt(id)
    return !f[k+8]?"Ground":f[k+1]?"Disc":"Box"
}
function linkName(f,id) {
    const k=linkAt(id)
    return f[k+11]>0?"Motor":["","Pin","Rod","Cable","Spring","Slide","Gear"][f[k]]
}
function subjectName(f,body) {
    if(!body) return "Frame"
    for(let i=1;i<=f[3];i++) if(f[partAt(i)]===body) return nameOf(f,i)+" "+pair(body)
    return "Body "+pair(body)
}
function notice(message) {
    clearTimeout(ui.noticeTimer)
    $("notice").textContent=message
    $("notice").hidden=false
    ui.noticeTimer=setTimeout(()=>$("notice").hidden=true,3300)
}
function fileState() {
    return {name:ui.name,source:ui.source,selection:ui.selection,signal:ui.signal}
}
function saveDraft() {
    try { localStorage.setItem("fulcrum.draft.1",JSON.stringify(fileState())) } catch {}
    if(ui.order) rememberBuild()
}
function localDraft() {
    try {
        const d=JSON.parse(localStorage.getItem("fulcrum.draft.1"))
        if(typeof d?.source==="string"&&d.source.length<=65536&&typeof d.name==="string"&&!assemble(d.source).error) return d
    } catch {}
}
function record() {
    const list=ui.samples
    if(ui.cursor<list.length-1) {
        list.length=ui.cursor+1
        ui.impacts=ui.impacts.filter(ev=>ev[0]<=state[1])
        if(ui.events.length) ui.events=ui.events.filter(ev=>ev[0]<=state[1])
    }
    const latest=list.at(-1)?.frame[1]
    if(latest===state[1]||(latest%4&&!list.at(-1)?.frame[5237]&&latest<state[1]&&state[1]-latest<=4)) list.pop()
    list.push({frame:state.slice(),trial:ui.order?card.slice():null,reading:capture(state,ui.signal)})
    while(list.length>1&&state[1]-list[0].frame[1]>960) list.shift()
    ui.cursor=list.length-1
}
function review(cursor) {
    running(false)
    stopAudio()
    ui.marker=null
    ui.cursor=clamp(cursor,0,ui.samples.length-1)
    state.set(ui.samples[ui.cursor].frame)
    if(ui.order) card.set(ui.samples[ui.cursor].trial)
    ui.dirty=true
    syncControls()
}
function runFor(ticks) {
    let todo=ticks
    while(todo>0) {
        if(ui.order&&card[112]) { running(false); break }
        const grip=ui.drag?.type==="pull"&&ui.drag.end?ui.drag:null
        if(ui.cursor<ui.samples.length-1) {
            ui.samples.length=ui.cursor+1
            ui.events=ui.events.filter(ev=>ev[0]<=state[1])
            ui.impacts=ui.impacts.filter(ev=>ev[0]<=state[1])
        }
        ui.marker=null
        if(tickWorld(grip)) {
            running(false)
            notice("Simulation stopped. Rewind and lower the speed or load.")
            break
        }
        captureSound(machineAudio,state[1],!!(ui.order&&card[112]))
        if(state[5232]) captureEvents()
        if(!state[1]||state[1]%4===0||state[5237]||todo===1||ui.order&&card[112]) record()
        if(ui.order&&card[112]) { finishAttempt(); break }
        todo--
    }
    flushAudio(ui.speed)
    ui.dirty=true
}
function running(run) {
    ui.run=run&&!(ui.order&&card[112])
    ui.carry=0
    ui.last=0
    syncControls()
}
function rewind() {
    clearTrack(machineAudio)
    running(false)
    ui.drag=null
    state.set(ui.start)
    if(ui.order) { card.set(ui.order.initial); ui.order.dismissed=false }
    ui.samples=[]
    ui.events=[]
    ui.impacts=[]
    ui.marker=null
    ui.cursor=0
    record()
    ui.dirty=true
    syncControls()
}
function advanceFrame() {
    if(aiming()&&!launchShot(false)) return
    running(false)
    if(ui.cursor<ui.samples.length-1) review(ui.cursor+1)
    else runFor(1)
    syncControls()
}
function openDesign(doc,{remember=false,fit=true,focus=false,preload=0,run=false}={}) {
    const built=assemble(doc.source)
    if(built.error) return built
    if(remember&&ui.source&&(doc.source!==ui.source||doc.name!==ui.name)) {
        ui.undo.push(fileState())
        if(ui.undo.length>100) ui.undo.shift()
        ui.redo=[]
    }
    clearTimeout(ui.noticeTimer)
    $("notice").hidden=true
    if(ui.tab==="aim"||ui.tab==="impacts") ui.tab="properties"
    ui.aim=null
    loadAssignment(built.order,doc)
    ui.source=doc.source
    ui.name=doc.name.trim().slice(0,48)||"Untitled"
    ui.start=built.start
    ui.rims=built.rims
    state.set(ui.start)
    const sel=doc.selection
    ui.selection=sel&&["part","link","sensor","relay"].includes(sel.kind)&&Number.isInteger(sel.id)&&sel.id>0&&sel.id<=selectionSize(sel.kind)?sel:machineSelection()
    ui.signal=validSignal(doc.signal)?doc.signal:ui.order?startSignal():signalFor(ui.selection)
    ui.drag=null
    ui.hover=null
    ui.join=0
    if(focus) {
        $("panel").classList.remove("open")
        ui.tool="select"
        ui.tab=ui.order?"job":"properties"
    }
    $("name").textContent=ui.name
    styleAssignment()
    buildPads(benchPad,ui.order?0:buttonMask(state))
    if(remember) document.title=ui.name+" · Fulcrum"
    rewind()
    if(fit) fitView()
    if(preload) runFor(preload)
    running(run)
    renderPanel()
    renderSignal()
    updateHint()
    if(remember) saveDraft()
    return built
}
function revisePlan(lines,selection=ui.selection,{follow=true,run=false}={}) {
    const change=Array.isArray(lines)?lines.join("\n"):lines
    const doc={name:ui.name,source:ui.source.trimEnd()+"\n"+change+"\n",selection,signal:follow?signalFor(selection):ui.signal}
    if(follow&&!validSignal(doc.signal)) delete doc.signal
    const result=openDesign(doc,{remember:true,fit:false,run})
    if(result.error) { notice(result.error); return false }
    return true
}
function restore(redo) {
    const from=redo?ui.redo:ui.undo, to=redo?ui.undo:ui.redo
    if(!from.length) return
    const doc=from.pop()
    const previous=fileState()
    const result=openDesign(doc,{fit:doc.name!==ui.name,focus:true})
    if(result.error) { from.push(doc); notice(result.error); return }
    to.push(previous)
    saveDraft()
    syncControls()
}
function selectItem(selection,follow=true) {
    ui.selection=selection
    ui.tab=ui.order&&selection.kind==="world"?"job":"properties"
    if(follow) chooseSignal(signalFor(selection))
    renderPanel()
    updateHint()
    ui.dirty=true
}
function frame(now) {
    if($("arcade").open&&game&&!$("cabinet").hidden) playFrame(now)
    const dt=ui.last?clamp((now-ui.last)/1000,0,.1):0
    ui.last=now
    if(ui.run&&!document.hidden) {
        ui.carry+=dt*120*ui.speed
        const n=Math.floor(ui.carry+1e-8)
        ui.carry-=n
        if(n) runFor(n)
    }
    if(ui.dirty) paint()
    requestAnimationFrame(frame)
}
