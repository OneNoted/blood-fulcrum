const sensorAt=id=>5248+24*(id-1)
const relayAt=id=>5824+16*(id-1)
const sensorNames=["","Zone","Beam","Load switch","Timer","Button"]
const relayNames=["","Motor switch","Jet","Kicker"]
const modeNames=["","Follow","Toggle","Pulse","Latch","Both","Either","Count","Delay","Invert"]
const sensorWords=["","zone","beam","limit","timer","button"]
const relayWords=["","relay","jet","kick"]
const tips=[
    "","High while the sensor is active.","Change banks on every trip.","Hold high after each trip. Another trip restarts the pulse.",
    "Set when the source is high. Reset wins if both are high.","Both sensors must be high.","Either sensor may be high.",
    "Stay high once the trip count is reached.","Wait for a continuous high interval before switching on.","High while the source is off.",
]
function controller(f,pin) {
    for(let i=1;i<=f[5233];i++) {
        const k=relayAt(i)
        if(f[k]===1&&f[k+2]===pin) return i
    }
    return 0
}
function componentName(f,kind,id) {
    if(kind==="sensor"&&f[sensorAt(id)]===5) return directions[f[sensorAt(id)+2]]+" button"
    return (kind==="sensor"?sensorNames[f[sensorAt(id)]]:relayNames[f[relayAt(id)]])+" "+pair(id)
}
function componentRow(kind,id) {
    const k=kind==="sensor"?sensorAt(id):relayAt(id)
    const description=kind==="sensor"?componentName(state,kind,id):componentName(state,kind,id)+" · S"+state[k+1]
    return `<button class="part" data-kind="${kind}" data-id="${id}"><i class="lamp" data-light="${kind==="sensor"?k+7:k+9}"></i><span>${description}</span><small data-counter="${kind==="sensor"?k+9:k+11}"></small></button>`
}
function circuitPanel() {
    let html='<div class="addSensors">'+action("beam","Beam","beam")+action("zone","Zone","zone")
        +action("timer","Timer","timer")+action("limit","Load","limit")+'</div>'
    if(!ui.order) html+='<div class="commands">'+action("button","Add button","button")+action("newGame","Make game","arcade")+'</div>'
    if(!state[5232]) html+='<p class="note">Draw a beam to count centre crossings, or a zone to detect overlapping parts. Timers pulse at a regular interval. Load switches measure a joint.</p>'
    html+='<h3>Sensors · '+state[5232]+'/24</h3>'
    for(let i=1;i<=state[5232];i++) html+=componentRow("sensor",i)
    html+='<h3>Relays · '+state[5233]+'/24</h3>'
    for(let i=1;i<=state[5233];i++) html+=componentRow("relay",i)
    html+='<div class="commands">'+action("wire","Wire output","wire")+'</div>'
    if(state[5232]) html+='<h3>Event log</h3><div id="events"></div><div class="commands">'+action("events","Event CSV","download")+'</div>'
    return html
}
function menuField(name,label,options,choice) {
    const list=options.map(([id,text])=>`<option value="${id}" ${Number(choice)===id?"selected":""}>${text}</option>`).join("")
    return `<label class="choice">${label}<select name="${name}" aria-label="${label}" required>${list}</select></label>`
}
const ids=(n,fn)=>Array.from({length:n},(_,i)=>[i+1,fn(i+1)])
const bodies=()=>ids(state[2],i=>subjectName(state,i))
const joints=()=>ids(state[4],i=>linkName(state,i)+" "+pair(i))
const inputs=()=>ids(state[5232],i=>componentName(state,"sensor",i))
const param=(key,label,value,units="ticks")=>field(key,label,value,units,1,1,100000)
function sensorPanel(id) {
    const k=sensorAt(id),f=ui.start,kind=f[k],name=componentName(f,"sensor",id)
    const title=titleBlock(sensorWords[kind],name,"S"+id+" · live input","green")
    const v=f.slice(k+2,k+7)
    let edit=""
    if(kind===1||kind===2) {
        const target=menuField("watch","Watch",[[0,"All moving bodies"],...bodies()],f[k+1])
        edit=kind===1?group("Detection zone",target,
            field("a","Centre X",v[0],"m"),field("b","Centre Y",v[1],"m"),
            field("c","Width",v[2],"m",.1,.02,200),field("d","Height",v[3],"m",.1,.02,200)):
            group("Optical gate",target,menuField("sense","Crossing",[[0,"Either direction"],[1,"Right to left"],[-1,"Left to right"]],v[4]),
                field("a","Start X",v[0],"m"),field("b","Start Y",v[1],"m"),field("c","End X",v[2],"m"),field("d","End Y",v[3],"m"))
        if(kind===2) edit+='<p class="note">Look from the round emitter toward the square receiver to read left and right.</p>'
    }
    if(kind===3) edit=group("Thresholds",menuField("watch","Joint",joints(),f[k+1]),
        field("a","Trip at",v[0],"N",1,.000001,100000),field("b","Reset at",v[1],"N",1,0,99999))
    if(kind===5) {
        const choices=ids(4,i=>directions[i]+" · "+i).filter(([i])=>i===v[0]||!(buttonMask(f)&bitFor(i)))
        edit=group("Button",menuField("a","Direction",choices,v[0]))+
            '<p class="note">Hold '+v[0]+' or use the pad on the drawing. Wire an output to move a part. Arcade games also accept arrows and WASD.</p>'
    }
    if(kind===4) edit=group("Timing",param("a","First tick",v[0],""),param("b","Period",v[1]),param("c","Pulse width",v[2]))
    return title+pairReadings(["Reading","reading",kind===3?"N":""],["Trips","trips",""])+pairReadings(["Time high","held","s"],["Last trip","last","s"])+edit+
        '<div class="commands">'+action("wire","Wire output","wire")+action("erase","Remove","trash","warn")+'</div>'
}
function relayPanel(id) {
    const k=relayAt(id),f=ui.start,mode=f[k+3],kind=f[k]
    const destination=kind===1?linkName(f,f[k+2])+" "+pair(f[k+2]):subjectName(f,f[k+2])
    const dual=mode>=4&&mode<=6
    const source=componentName(f,"sensor",f[k+1])+(dual?" + S"+f[k+4]:"")
    return titleBlock("wire",componentName(f,"relay",id),"R"+id+" · "+modeNames[mode],"amber")
        +pairReadings(["Next tick","output",""],["Applications","applied",""])
        +`<div class="wirepath"><span>${source}</span>${icon("down")}<strong>${modeNames[mode]}</strong>${icon("down")}<span>${destination}</span></div>`
        +`<p class="note">${tips[mode]}</p><div class="commands">${action("rewire","Edit wiring","edit")}${action("erase","Remove","trash","warn")}</div>`
}
function sensorReadings(kind,id) {
    if(kind==="relay") {
        const k=relayAt(id)
        return {applied:state[k+12],output:state[k+9]?"High":"Low"}
    }
    const k=sensorAt(id)
    return {reading:state[k+8],trips:state[k+9],held:state[k+12]/120,last:state[k+10]?state[k+10]/120:"—"}
}
function sensorEdit(id,value) {
    const kind=ui.start[sensorAt(id)]
    const v=[value("watch"),value("a"),value("b"),value("c"),value("d"),value("sense")]
    const args=kind===5?[v[1]]:kind===4?v.slice(1,4):v.slice(0,[0,5,6,3][kind])
    return join("edit"+sensorWords[kind],id,...args)
}
function updateCircuit() {
    for(const n of $("panelContent").querySelectorAll("[data-light]")) n.classList.toggle("on",!!state[n.dataset.light])
    for(const n of $("panelContent").querySelectorAll("[data-counter]")) n.textContent="×"+state[n.dataset.counter]
    const log=$("events")
    if(!log) return
    const current=[]
    for(let i=ui.events.length-1;i>=0&&current.length<10;i--) {
        if(ui.events[i][0]<=state[1]) current.push(ui.events[i])
    }
    const html=current.map(([tick,source,id,high,,total])=>`<div class="event"><span>${tick}t</span><strong>${source===1?"S":"R"}${id}</strong><b class="${high?"up":""}">${high?"High":"Low"}</b><span>×${total}</span></div>`).join("")||'<p class="note">Run the machine to capture transitions.</p>'
    if(html!==log.dataset.last) { log.innerHTML=html; log.dataset.last=html }
}
function circuitAction(op) {
    const {id,kind}=ui.selection
    if(op==="erase"&&(kind==="sensor"||kind==="relay")) {
        if(revisePlan(join(kind==="sensor"?"discard":"unwire",id),machineSelection())) showCircuit()
        return true
    }
    if(op==="wire"||op==="rewire") {
        const driver=kind==="link"?controller(state,id):0
        editWire(op==="rewire"?(driver||id):0)
        return true
    }
    if(op==="newGame"&&!ui.order) { startAuthor(true); return true }
    if(op==="button"&&!ui.order) {
        const mask=buttonMask(state)
        const key=[1,2,3,4].find(i=>!(mask&bitFor(i)))
        if(!key) { notice("All four buttons are connected."); return true }
        const sel=selected("sensor",state[5232]+1)
        if(revisePlan(join("button",key),sel)) selectItem(sel)
        return true
    }
    if(op==="events") {
        const rows=ui.events.filter(ev=>ev[0]<=state[1]).map(([tick,source,slot,high,reading,total,body])=>[tick,tick/120,source===1?"sensor":"relay",slot,high,reading,total,body].join(","))
        download(["tick,time,source,id,high,reading,total,body",...rows].join("\n")+"\n",safeName(ui.name)+"-events.csv","text/csv")
        return true
    }
    if(op==="beam"||op==="zone") { chooseTool(op); return true }
    if(op!=="timer"&&op!=="limit") return false
    if(op==="limit"&&!state[4]) { notice("Add a joint before attaching a load switch."); return true }
    const sel=selected("sensor",state[5232]+1)
    if(revisePlan(op==="timer"?"timer 1 120 30":join("limit",kind==="link"?id:1,40,20),sel)) selectItem(sel)
    return true
}
function revealInspector() {
    if(matchMedia("(max-width:970px)").matches) $("panel").classList.add("open")
}
function showCircuit() {
    chooseTool("select")
    ui.tab="circuit"
    revealInspector()
    renderPanel()
}
function wireTargets(kind) {
    return kind===1?joints().filter(([i])=>state[linkAt(i)]===1):bodies().filter(([i])=>state[bodyAt(i)+6]>0)
}
function editWire(id,requested=0) {
    if(!state[5232]) return notice("Add a sensor before wiring an output.")
    const k=relayAt(id),f=ui.start
    const types=ids(3,i=>relayNames[i]).filter(([kind])=>wireTargets(kind).length&&toolAvailable(relayWords[kind]))
    if(!types.length) return notice("Add a moving part or pin before wiring an output.")
    if(requested&&!types.some(([i])=>i===requested)) return notice(requested===1?"Add a pin to control a drive.":"Add a moving body to take the load.")
    const kind=id?f[k]:requested||types[0][0]
    const source=id?f[k+1]:ui.selection.kind==="sensor"?ui.selection.id:1
    const form=$("wiring")
    const opt=(key)=>Number(form.elements[key].value)
    let mode=id?f[k+3]:1
    const arg=id?f[k+4]:0
    $("wireTitle").textContent=id?"Edit relay "+pair(id):"Wire an output"
    form.innerHTML=group("Input",menuField("source","Sensor",inputs(),source),
        menuField("mode","Logic",ids(9,i=>modeNames[i]),mode))+
        '<div id="argument"></div><p class="note" id="logic"></p>'+
        group("Output",menuField("actuator","Actuator",id?types.filter(([i])=>i===kind):types,kind))+
        '<div id="settings"></div><p class="warn" id="wireError" role="status"></p><button class="green" type="submit">Connect</button>'
    function setLogic() {
        mode=opt("mode")
        $("logic").textContent=tips[mode]
        const n=id&&mode===f[k+3]?arg:0
        $("argument").innerHTML=mode>=4&&mode<=6?menuField("arg",mode===4?"Reset sensor":"Second sensor",inputs(),n||Math.min(2,f[5232])):
            [3,7,8].includes(mode)?param("arg",mode===7?"Trip count":"Duration",n||(mode===7?2:24),mode===7?"":"ticks"):""
    }
    function setActuator() {
        const type=opt("actuator")
        const targets=wireTargets(type)
        const target=id?f[k+2]:targets.find(([i])=>i===(type===1?ui.selection.kind==="link"&&ui.selection.id:selectedBody()))?.[0]||targets[0][0]
        const v=id?f.slice(k+5,k+9):type===1?[0,40,3,40]:[0,0,0,type===2?10:4]
        const controls=type===1?[field("a","Low speed",v[0],"rad/s"),field("b","Low torque",v[1],"N·m",1,0,100000),
            field("c","High speed",v[2],"rad/s"),field("d","High torque",v[3],"N·m",1,0,100000)]:
            [field("a","Mount X",v[0],"m",.1,-10000,10000),field("b","Mount Y",v[1],"m",.1,-10000,10000),
            field("c","World X",v[2],type===2?"N":"N·s",1,-100000,100000),field("d","World Y",v[3],type===2?"N":"N·s",1,-100000,100000)]
        const text=type===1?"Each bank overrides the initial pin speed and torque. Set speed to zero to brake.":type===2?"Apply force on every high tick. Mount coordinates are relative to the body centre.":"Deliver one impulse on each rising edge. Mount coordinates are relative to the body centre."
        $("settings").innerHTML=menuField("target",type===1?"Output pin":"Output body",targets,target)+'<div class="fields">'+controls.join("")+'</div><p class="note">'+text+'</p>'
    }
    form.elements.mode.onchange=setLogic
    form.elements.actuator.onchange=setActuator
    setLogic()
    setActuator()
    const resume=ui.run
    form.onsubmit=event=>{
        event.preventDefault()
        const type=opt("actuator")
        const args=[opt("source"),opt("target"),mode,form.elements.arg?opt("arg"):0,opt("a"),opt("b"),opt("c"),opt("d")]
        if(type===1&&controller(f,args[1])&&controller(f,args[1])!==id) {
            $("wireError").textContent="This pin already has a relay. Edit that wire first."
            return
        }
        const cmd=join((id?"edit":"")+relayWords[type],...(id?[id]:[]),...args)
        const sel=selected("relay",id||state[5233]+1)
        if(!revisePlan(cmd,sel,{run:resume})) {
            $("wireError").textContent=$("notice").textContent
            return
        }
        $("wireEditor").close("loaded")
        selectItem(sel)
    }
    openDialog("wireEditor")
}
