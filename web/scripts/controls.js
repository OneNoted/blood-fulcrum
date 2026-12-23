const tools=[
    ["select","Select","V","Select a shape or joint · Drag while running to pull"],
    ["pan","Pan","H","Drag to pan · Wheel or pinch to zoom · F to fit"],
    ["disc","Disc","C","Drag from the centre to set the radius"],
    ["box","Box","B","Drag between opposite corners"],
    ["ground","Ground","G","Draw a fixed support between opposite corners"],
    ["pin","Pin","P","Click a body to pin it · Overlap two bodies to join them"],
    ["motor","Motor","M","Click a body to drive it · Click an existing pin to power it"],
    ["rod","Rod","R","Drag between anchors to fit a rigid rod"],
    ["spring","Spring","S","Drag between anchors for a spring at rest"],
    ["cable","Cable","L","Drag between anchors for a flexible limit"],
    ["guide","Slide","I","Drag from a body along its travel axis"],
    ["gear","Gear","K","Drag from a moving wheel to a second wheel"],
    ["wire","Circuit","D","Add a sensor or wire an output"],
    ["push","Push","J","Drag from a moving body to apply an impulse, 2 N·s per metre"],
]
const layers=[
    ["grid","Grid"],["labels","Instruments"],["trails","Motion trails"],
    ["contacts","Contact points"],["velocity","Velocity arrows"],["forces","Joint forces"],
]
const toolFor=id=>tools.find(t=>t[0]===id)||[id,id,"",id==="beam"?"Draw a beam from emitter to receiver":"Drag a box to watch for overlapping parts"]
const designing=tool=>!["select","pan","push"].includes(tool)
function updateHint() {
    const [tool,,,tip]=toolFor(ui.tool)
    if(aiming()) {
        $("tip").textContent="Point on the drawing to aim · Space to launch · Escape to cancel"
        $("hint").replaceChildren()
        $("bench").style.cursor="crosshair"
        return
    }
    const help=ui.order&&tool==="select"?"Tests run hands off · Click the goal strip for tools and hints":tip
    $("tip").textContent=ui.tab!=="job"&&tool==="select"&&selectedBody()&&!supplied(ui.selection)&&!ui.run&&!state[1]?"Drag a white handle to resize · Drag the orange handle to rotate":help
    $("hint").replaceChildren()
    const canJoin=!ui.order&&selectedBody()&&(tool==="disc"||tool==="box")
    const bench=$("bench")
    bench.style.cursor=tool==="pan"?"grab":tool==="select"?"default":"crosshair"
    if(designing(tool)||tool==="push") {
        const node=document.createElement("span")
        node.textContent=tip
        $("hint").append(node)
        if(canJoin) {
            const button=document.createElement("button")
            button.setAttribute("aria-pressed",String(!!ui.join))
            button.innerHTML=icon("attach")+" Join "+pair(selectedBody())
            button.onclick=()=>{ ui.join=ui.join?0:selectedBody(); updateHint() }
            $("hint").append(button)
        }
    }
    const active=["zone","beam"].includes(tool)?"wire":tool
    for(const node of $("tools").children) node.setAttribute("aria-pressed",String(node.dataset.tool===active))
}
function chooseTool(tool) {
    if(aiming()) {
        ui.aim=null
        ui.tab="properties"
        renderPanel()
    }
    if(tool==="wire") return showCircuit()
    if(!toolAvailable(tool)) return notice("Choose a tool from the job’s stock list.")
    ui.drag=null
    ui.hover=null
    ui.tool=tool
    ui.join=0
    if(designing(tool)&&ui.start&&(state[1]||ui.run)) rewind()
    $("panel").classList.remove("open")
    updateHint()
    ui.dirty=true
}
function syncControls() {
    $("undo").disabled=!ui.undo.length
    $("redo").disabled=!ui.redo.length
    $("previous").disabled=!ui.cursor
    $("reset").disabled=!state[1]&&!ui.run
    const play=$("play")
    play.setAttribute("aria-label",ui.run?"Pause":"Run")
    play.innerHTML=icon(ui.run?"pause":"play")+"<span>"+(ui.run?"Pause":"Run")+"</span>"
    $("clock").classList.toggle("running",ui.run)
    $("snap").setAttribute("aria-pressed",String(ui.snap))
    ui.dirty=true
}
function toggleRun() {
    if(aiming()) return launchShot(true)
    if(designing(ui.tool)) chooseTool("select")
    if(ui.order&&card[112]) {
        if(!state[1]) return showJob()
        rewind()
    }
    running(!ui.run)
}
function pointer(event) {
    const r=$("bench").getBoundingClientRect()
    const x=event.clientX-r.left,y=event.clientY-r.top
    const raw=worldPoint(x,y)
    const radius=clamp((event.pointerType==="touch"?14:8)/view.scale,.005,100)
    const hit=probeAt(raw,radius)
    const snap=ui.snap!==event.shiftKey
    const unit=gridPitch(view.scale)/10
    const grid=v=>Math.round(v/unit)*unit
    const point=snap?(hit.snap?{x:hit.x,y:hit.y}:{x:grid(raw.x),y:grid(raw.y)}):raw
    const near=needsAnchorHit()?probeAt(point,radius):hit
    const selection=hit.sensor?selected("sensor",hit.sensor):hit.link&&(!hit.id||state[linkAt(hit.link)]===1)?selected("link",hit.link):hit.part?selected("part",hit.part):machineSelection()
    return {x,y,raw,hit,near,point,selection,snap,unit}
}
function needsAnchorHit() { return designing(ui.tool)&&ui.tool!=="box"&&ui.tool!=="ground" }
const fingers=new Map()
function pinchDistance() {
    const [a,b]=[...fingers.values()]
    return Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))
}
function handleAt(data,touch) {
    if(aiming()||ui.tab==="job"||supplied(ui.selection)||ui.tool!=="select"||!selectedBody()||ui.run||state[1]!==0) return null
    const k=partAt(ui.selection.id), s=view.scale
    const dx=data.raw.x-state[k+11],dy=data.raw.y-state[k+12]
    const x=(dx*state[k+13]+dy*state[k+14])*s
    const y=(dy*state[k+13]-dx*state[k+14])*s
    const w=state[k+2]*s+5,h=state[k+3]*s+5
    const r=touch?13:8
    if(Math.hypot(x,y-h-24)<r) return "rotate"
    if(Math.hypot(Math.abs(x)-w,y)<Math.min(r,w*.8)) return "x"
    if(Math.hypot(x,Math.abs(y)-h)<Math.min(r,h*.8)) return "y"
    return null
}
function transformPreview(d,p,snap) {
    const k=partAt(ui.selection.id)
    if(d.type==="rotate") {
        const i=bodyAt(state[k])
        const angle=q=>Math.atan2(q.y-state[i+1],q.x-state[i])
        const diff=angle(p)-angle(d.start)
        const unit=Math.PI/12
        d.turn=snap?Math.round(diff/unit)*unit:diff
        return
    }
    const dx=p.x-state[k+11],dy=p.y-state[k+12]
    const extent=d.handle==="x"?dx*state[k+13]+dy*state[k+14]:dy*state[k+13]-dx*state[k+14]
    const length=2*(Math.abs(extent)-5/view.scale)
    const size=clamp(snap?Math.round(length*10)/10:length,.04,50)
    if(d.handle==="x"||state[k+1]) d.width=size
    if(d.handle==="y"||state[k+1]) d.height=size
}
function startGesture(event) {
    if(event.button!==0&&event.button!==1) return
    const data=pointer(event)
    const {x,y,raw,hit,point,near,selection}=data
    const bench=$("bench")
    bench.setPointerCapture(event.pointerId)
    fingers.set(event.pointerId,{x,y})
    if(fingers.size>1) {
        ui.drag={type:"pinch",distance:pinchDistance(),scale:view.scale}
        return
    }
    ui.hover=null
    if(ui.tool==="pan"||event.button===1||event.altKey) {
        ui.drag={type:"pan",x,y,cx:view.x,cy:view.y}
        bench.style.cursor="grabbing"
        return
    }
    if(aiming()) {
        ui.drag={type:"aim",x,y}
        pointShot(raw)
        return
    }
    if(ui.tool==="select") {
        const handle=handleAt(data,event.pointerType==="touch")
        if(handle) {
            const k=partAt(ui.selection.id)
            ui.drag={type:handle==="rotate"?"rotate":"resize",handle,x,y,start:raw,width:2*state[k+2],height:2*state[k+3],turn:0}
            return
        }
        selectItem(selection)
        if(!hit.id||selection.kind!=="part"||supplied(selection)||ui.order&&(ui.run||state[1])) return
        const fixed=state[bodyAt(hit.id)+6]===0
        if(!ui.run&&state[1]===0) {
            ui.drag={type:"move",id:hit.id,start:raw,x,y}
        } else if(!fixed) {
            ui.drag={type:"pull",id:hit.id,start:raw,x,y,lx:hit.lx,ly:hit.ly}
        }
        return
    }
    const start=ui.tool==="push"?raw:point
    ui.drag={type:ui.tool,start,x,y,hit:near}
    ui.dirty=true
}
function moveGesture(event) {
    const {x,y,raw,point,hit,selection,unit,snap}=pointer(event)
    const d=ui.drag
    if(fingers.has(event.pointerId)) fingers.set(event.pointerId,{x,y})
    if(d?.type==="pinch") {
        if(fingers.size===2) {
            const [a,b]=[...fingers.values()]
            zoomBy((d.scale*pinchDistance()/d.distance)/view.scale,(a.x+b.x)/2,(a.y+b.y)/2)
        }
        return
    }
    $("pos").textContent=`x ${raw.x.toFixed(2)}   y ${raw.y.toFixed(2)} m`
    if(d?.type==="aim") return pointShot(raw)
    if(!d) {
        if(aiming()) return
        ui.hover={...point,selection}
        if(ui.tool==="select") $("bench").style.cursor=handleAt({raw},false)?"grab":hit.id||hit.link||hit.sensor?"pointer":"default"
        ui.dirty=true
        return
    }
    if(d.type==="pan") {
        view.x=d.cx-(x-d.x)/view.scale
        view.y=d.cy+(y-d.y)/view.scale
        ui.dirty=true
        return
    }
    if(Math.hypot(x-d.x,y-d.y)>3) d.moved=true
    if(d.type==="pull"&&d.moved&&!ui.run) running(true)
    if(d.type==="resize"||d.type==="rotate") {
        transformPreview(d,raw,snap)
        d.end=raw
    } else if(d.type==="move"&&snap) {
        const k=bodyAt(d.id)
        const axis=(v,start,base)=>Math.round((v-start+base)/unit)*unit-base+start
        d.end={x:axis(raw.x,d.start.x,state[k]),y:axis(raw.y,d.start.y,state[k+1])}
    } else d.end=["pull","move","push"].includes(d.type)?raw:point
    ui.dirty=true
}
function lineCommand(d,to,distance) {
    const a=d.start,b=d.end, first=d.hit.id,second=to.id
    if(!d.moved||distance<.04) return notice("Drag a longer connection.")
    if(d.type==="guide") {
        if(!first||!state[bodyAt(first)+6]) return notice("Start the slide on a moving body.")
        return [join("guide",0,first,a.x,a.y,b.x-a.x,b.y-a.y)]
    }
    if(first===second) return notice("Choose two distinct bodies, or one body and the frame.")
    if(d.type==="gear") {
        if(!first||!second||!state[bodyAt(first)+6]||!state[bodyAt(second)+6]) return notice("Draw between two moving bodies.")
        return [join("gear",first,second,state[partAt(to.part)+2]/state[partAt(d.hit.part)+2])]
    }
    return [join(d.type,first,second,a.x,a.y,b.x,b.y,distance,...(d.type==="spring"?[48,3]:[]))]
}
function installGesture(d) {
    if(d.type==="pull"||d.type==="aim") return
    const a=d.start, b=d.end||a
    const delta={x:b.x-a.x,y:b.y-a.y}, distance=Math.hypot(delta.x,delta.y)
    const hit=d.hit
    let instructions,target
    if(d.type==="resize"||d.type==="rotate") {
        if(!d.moved) return
        const part=ui.selection.id,k=partAt(part),id=state[k],i=bodyAt(id)
        if(d.type==="rotate") revisePlan(join("pose",id,state[i],state[i+1],(state[i+2]+d.turn)*DEG))
        else revisePlan(join("reshape",part,d.width,d.height,state[k+8],state[k+9],state[k+10]))
        return
    }
    if(d.type==="move") {
        if(!d.moved) return
        const k=bodyAt(d.id)
        revisePlan(join("pose",d.id,state[k]+delta.x,state[k+1]+delta.y,state[k+2]*DEG))
        return
    }
    if(d.type==="push") {
        if(ui.order) return
        if(!hit.id||!state[bodyAt(hit.id)+6]) return notice("Start the push on a moving body.")
        if(!d.moved) return notice("Drag to set the direction and impulse.")
        if(sendImpulse(hit.id,a,{x:2*delta.x,y:2*delta.y})) return notice("The impulse was out of range.")
        record()
        running(true)
        return
    }
    if(d.type==="beam"||d.type==="zone") {
        if(!d.moved||distance<.02) return notice("Drag a longer sensor across the drawing.")
        const sel=selected("sensor",state[5232]+1)
        const command=d.type==="beam"?join("beam",0,a.x,a.y,b.x,b.y,0):
            join("zone",0,(a.x+b.x)/2,(a.y+b.y)/2,Math.max(.02,Math.abs(delta.x)),Math.max(.02,Math.abs(delta.y)))
        if(revisePlan(command,sel)) {
            chooseTool("select")
            selectItem(sel)
            revealInspector()
        }
        return
    }
    if(["disc","box","ground"].includes(d.type)) {
        const round=d.type==="disc"
        const x=d.moved?(a.x+b.x)/2:a.x, y=d.moved?(a.y+b.y)/2:a.y
        const geometry=round?[a.x,a.y,d.moved?Math.max(.02,distance):.45]:
            [x,y,d.moved?Math.max(.04,Math.abs(delta.x)):1.5,d.moved?Math.max(.04,Math.abs(delta.y)):.45,0]
        const fixed=d.type==="ground"||(ui.join&&!state[bodyAt(ui.join)+6])
        const verb=(ui.join?"add":"")+(round?"disc":"box")
        instructions=[join(verb,...(ui.join?[ui.join]:[]),...geometry,fixed?0:1.5,.15,.65)]
        target=selected("part",state[3]+1)
    } else {
        const id=state[4]+1
        target=selected("link",id)
        if(d.type==="pin"||d.type==="motor") {
            if(d.type==="motor"&&hit.link&&state[linkAt(hit.link)]===1) {
                instructions=[join("drive",hit.link,3,30)]
                target=selected("link",hit.link)
            } else {
                if(!hit.id) return notice("Place a pin on a moving part.")
                let left=hit.other,right=hit.id
                if(!state[bodyAt(right)+6]) [left,right]=[right,left]
                if(!right||!state[bodyAt(right)+6]) return notice("At least one part must move.")
                instructions=[join("pin",left,right,a.x,a.y)]
                if(d.type==="motor") instructions.push(join("drive",id,3,30))
            }
        } else instructions=lineCommand(d,probeAt(b,0),distance)
    }
    if(instructions&&revisePlan(instructions,target)) {
        chooseTool("select")
        selectItem(target)
    }
}
function endGesture(event,cancelled=false) {
    fingers.delete(event.pointerId)
    const d=ui.drag
    if(!d) return
    if(d.type==="pinch"&&fingers.size) return
    if(!cancelled&&!["pinch","pan","pull"].includes(d.type)) moveGesture(event)
    ui.drag=null
    if(!cancelled&&!["pinch","pan"].includes(d.type)) installGesture(d)
    updateHint()
    ui.dirty=true
}
function keyAction(event) {
    const k=event.key.toLowerCase(), mod=event.ctrlKey||event.metaKey
    if(document.querySelector("dialog[open]")) return
    if(k==="escape") {
        $("panel").classList.remove("open")
        $("layers").hidden=true
        $("channels").hidden=true
        chooseTool("select")
        $("bench").focus()
        return
    }
    if(mod&&k==="s") { event.preventDefault(); openPlan(); return }
    if(event.target.matches("input,textarea,select")||event.altKey) return
    if(mod) {
        if(["z","y"].includes(k)) { event.preventDefault(); restore(k==="y"||event.shiftKey) }
        return
    }
    if(k===" "&&event.target.matches("button:focus-visible")) return
    const tool=tools.find(t=>t[2].toLowerCase()===k)
    if(tool) chooseTool(tool[0])
    else if(k===" ") toggleRun()
    else if(k==="home") rewind()
    else if(k==="arrowleft") review(ui.cursor-1)
    else if(k==="arrowright") advanceFrame()
    else if(k==="end") review(ui.samples.length-1)
    else if(k==="f") fitView()
    else if(k==="n") newMachine()
    else if(k==="o") openJobs()
    else if(k==="y") openArcade()
    else if(k==="a"&&!ui.order) openAim()
    else if(k==="?"||k==="/") openDialog("manual")
    else if(k==="delete"||k==="backspace") editAction("erase")
    else if(k==="-"||k==="="||k==="+") zoomBy(k==="-"?.8:1.25)
    else return
    event.preventDefault()
}
function bindControls() {
    $("tools").innerHTML=tools.map(([id,name,key,tip])=>`<button data-tool="${id}" aria-label="${name}" title="${name} (${key}) · ${tip}">${icon(id)}<span>${name}</span></button>`).join("")
    $("tools").onclick=event=>{
        const tool=event.target.closest("[data-tool]")
        if(tool) chooseTool(tool.dataset.tool)
    }
    $("layers").innerHTML=layers.map(([k,label])=>`<label><input type="checkbox" data-layer="${k}" ${ui.layers[k]?"checked":""}>${label}</label>`).join("")
    $("layers").onchange=event=>{ui.layers[event.target.dataset.layer]=event.target.checked;ui.dirty=true}
    $("view").onclick=()=>{$("layers").hidden=!$("layers").hidden}
    $("snap").onclick=()=>{ui.snap=!ui.snap;syncControls()}
    $("undo").onclick=()=>restore(false)
    $("redo").onclick=()=>restore(true)
    $("zoomout").onclick=()=>zoomBy(.8)
    $("zoomin").onclick=()=>zoomBy(1.25)
    $("zoomlevel").onclick=()=>zoomBy(view.fit/view.scale)
    $("fit").onclick=fitView
    $("play").onclick=toggleRun
    $("previous").onclick=()=>review(ui.cursor-1)
    $("step").onclick=advanceFrame
    $("reset").onclick=rewind
    $("rate").onchange=()=>{ ui.speed=Number($("rate").value) }
    const bench=$("bench")
    bench.onpointerdown=startGesture
    bench.onpointermove=moveGesture
    bench.onpointerup=event=>endGesture(event)
    bench.onpointercancel=event=>endGesture(event,true)
    bench.onpointerleave=()=>{ ui.hover=null; ui.dirty=true; $("pos").textContent="" }
    bench.addEventListener("wheel",event=>{
        event.preventDefault()
        const box=bench.getBoundingClientRect()
        zoomBy(Math.exp(clamp(-event.deltaY*.0017,-.4,.4)),event.clientX-box.x,event.clientY-box.y)
    },{passive:false})
    document.addEventListener("keydown",keyAction)
    document.addEventListener("pointerdown",event=>{
        if(!event.target.closest("#view,#layers")) $("layers").hidden=true
        if(!event.target.closest("#signal,#channels")) $("channels").hidden=true
    })
}
