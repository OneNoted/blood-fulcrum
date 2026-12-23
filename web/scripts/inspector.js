const unit=(key)=>`<span data-reading="${key}">—</span>`
const action=(op,title,glyph,cls="")=>`<button type="button" class="${cls}" data-op="${op}">${glyph?icon(glyph):""}${title}</button>`
const field=(key,label,value,units,step=.1,min=-100,max=100)=>`<label>${label}<span class="numeric"><input type="number" name="${key}" aria-label="${label}" step="any" min="${min}" max="${max}" required value="${fix(value,7)}" data-nudge="${step}"><small>${units}</small></span></label>`
function group(name,...items) {
    return `<fieldset><legend>${name}</legend><div class="fields">${items.join("")}</div></fieldset>`
}
function pairReadings(a,b) {
    return `<div class="readings"><div>${a[0]}<strong>${unit(a[1])} <small>${a[2]}</small></strong></div><div>${b[0]}<strong>${unit(b[1])} <small>${b[2]}</small></strong></div></div>`
}
function titleBlock(kind,title,sub,accent) {
    return `<div class="paneltitle"><div class="badge ${accent}">${icon(kind)}</div><div><h2>${title}</h2><p>${sub}</p></div></div>`
}
function bodyPanel(id) {
    const f=ui.start,p=partAt(id),owner=f[p],b=bodyAt(owner),fixed=!f[p+8],round=f[p+1]===1
    const name=nameOf(f,id),glyph=round?"disc":fixed?"ground":"box"
    const size=round?[field("width","Diameter",2*f[p+2],"m",.1,.04,50)]:[
        field("width","Width",2*f[p+2],"m",.1,.04,50),field("height","Height",2*f[p+3],"m",.1,.04,50)]
    const material=fixed?[]:[field("density","Density",f[p+8],"kg/m²",.1,.1,50)]
    let n=0
    for(let i=1;i<=f[3];i++) if(f[partAt(i)]===owner) n++
    return titleBlock(glyph,name+" "+pair(id),`Body ${pair(owner)} · ${n>1?n+" shapes":fixed?"fixed":"moving"}`,"green")
        +pairReadings(["Centre X","x","m"],["Centre Y","y","m"])
        +(fixed?"":pairReadings(["Mass","mass","kg"],["Speed","speed","m/s"]))
        +(!ui.order&&round&&!fixed&&e.can_aim(runningFrame,count,owner)?'<div class="commands">'+action("aim","Aim + preview","push","green")+'</div>':"")
        +group("Position",field("x","Centre X",f[b],"m"),field("y","Centre Y",f[b+1],"m"),field("angle","Angle",f[b+2]*DEG,"°",5,-100000,100000))
        +group("Shape",...size,...material,field("bounce","Bounce",f[p+9],"",.05,0,1),field("grip","Grip",f[p+10],"",.05,0,5))
        +(fixed?"":group("Launch",field("vx","Speed X",f[b+3],"m/s"),field("vy","Speed Y",f[b+4],"m/s"),field("spin","Spin",f[b+5],"rad/s")))
        +`<div class="commands">${action("duplicate","Duplicate","copy")}${action("anchor",fixed?"Free":"Fix","ground")}${n>1?action("trim","Cut shape","trash","warn"):""}${action("erase","Delete body","trash","warn")}</div>`
}
function linkPanel(id) {
    const f=ui.start,k=linkAt(id),type=f[k],motor=!!f[k+11]
    const kind=["",motor?"motor":"pin","rod","cable","spring","guide","gear"][type]
    const sub=subjectName(f,f[k+1])+" → "+subjectName(f,f[k+2])
    let html=titleBlock(kind,linkName(f,id)+" "+pair(id),sub,motor?"amber":"green")
    if(motor) html+='<canvas id="dial" aria-label="Relative spin in radians per second"></canvas>'
    if(type===1) {
        html+=motor?pairReadings(["Torque","torque","N·m"],["Power","power","W"]):pairReadings(["Bearing load","load","N"],["Speed","rate","rad/s"])
        const driver=controller(f,id)
        if(driver) html+='<div class="commands">'+action("rewire","Edit relay "+pair(driver),"wire")+'</div><p class="note">The circuit controls this drive. Disconnect the relay for manual settings.</p>'
        else {
            html+=group("Drive",field("speed","Target speed",f[k+10],"rad/s",.5),field("torque","Torque limit",f[k+11],"N·m",5,0,100000))
            html+='<div class="commands">'+(motor?action("reverse","Reverse","reverse")+action("coast","Coast","disc"):action("engage","Add motor","motor"))+'</div>'
        }
        html+=group("Pivot",field("px","Pivot X",f[k+16],"m"),field("py","Pivot Y",f[k+17],"m"))
    } else if(type===6) {
        html+=pairReadings(["Torque","torque","N·m"],["Relative spin","rate","rad/s"])
        html+=group("Coupling",field("ratio","Ratio",f[k+12],"×",.25))
        html+='<p class="note">Positive ratios reverse the second shaft. Use a negative ratio for wheels turning the same way. Magnitude must be at least 0.01.</p>'
    } else if(type===5) {
        html+=pairReadings(["Normal load","load","N"],["Drift","error","m"])+pairReadings(["Position X","bx","m"],["Position Y","by","m"])
        html+='<p class="note">The carriage follows the first body’s axis. Rebuild the slide to change its direction.</p>'
    } else {
        const spring=type===4
        html+=pairReadings(["Length","length","m"],["Load","load","N"])
        html+=group("Connection",field("length",type===3?"Limit":"Rest length",f[k+7],"m",.1,spring?0:.000001,200),
            ...(spring?[field("stiffness","Stiffness",f[k+8],"N/m",5,.000001,100000),field("damping","Damping",f[k+9],"N s/m",.1,0,100000)]:[]))
    }
    return html+`<div class="commands last">${action("erase","Remove link","trash","warn")}${action("chart","Measure","trace")}</div>`
}
function worldPanel() {
    return titleBlock("settings","Environment",state[2]+(state[2]===1?" body · ":" bodies · ")+state[4]+(state[4]===1?" link":" links"),"green")
        +pairReadings(["Kinetic","kinetic","J"],["Elastic","elastic","J"])
        +pairReadings(["Potential","potential","J"],["Contacts","contacts",""])
        +(!ui.order?flightControl():"")
        +group("Gravity",field("gx","Gravity X",ui.start[5],"m/s²"),field("gy","Gravity Y",ui.start[6],"m/s²"))
        +`<div class="commands">${action("earth","Earth")}${action("zero","Zero gravity")}</div>`
        +'<p class="note">Position and speed use metres and seconds. Positive angles turn counterclockwise. Frame 0 is fixed.</p>'
        +'<p class="note">Draw a shape or choose a part to inspect it. Use Plan to edit a design as text.</p>'
}
function partsPanel() {
    let html=`<h3>Shapes · ${state[3]}/80</h3>`
    for(let i=1;i<=state[3];i++) {
        const k=partAt(i)
        html+=`<button class="part" data-kind="part" data-id="${i}">${icon(state[k+1]?"disc":state[k+8]?"box":"ground")}<span>${nameOf(state,i)} ${pair(i)}</span><small>Body ${pair(state[k])}</small></button>`
    }
    html+=`<h3>Links · ${state[4]}/48</h3>`
    for(let i=1;i<=state[4];i++) {
        const k=linkAt(i)
        const kind=state[k+11]?"motor":["","pin","rod","cable","spring","guide","gear"][state[k]]
        html+=`<button class="part" data-kind="link" data-id="${i}">${icon(kind)}<span>${linkName(state,i)} ${pair(i)}</span><small>${pair(state[k+1])} → ${pair(state[k+2])}</small></button>`
    }
    if(!state[3]) html+='<p class="note">This bench is empty. Choose Disc or Box and drag on the drawing.</p>'
    return html
}
function renderPanel() {
    const list=ui.tab==="parts",circuit=ui.tab==="circuit",job=ui.tab==="job"&&ui.order
    const {id,kind}=ui.selection
    const box=$("panelContent")
    $("properties").setAttribute("aria-pressed",String(!list&&!circuit&&!job))
    $("jobTab").setAttribute("aria-pressed",String(!!job))
    $("circuit").setAttribute("aria-pressed",String(circuit))
    $("parts").setAttribute("aria-pressed",String(list))
    $("total").textContent=state[3]+state[4]
    const panels={part:bodyPanel,link:linkPanel,sensor:sensorPanel,relay:relayPanel,world:worldPanel}
    if(ui.tab==="aim"||ui.tab==="impacts") {
        renderShotPanel(box)
        ui.dirty=true
        return
    }
    const html=job?assignmentPanel():list?partsPanel():circuit?circuitPanel():panels[kind](id)
    box.innerHTML=list||circuit||job?html:'<form id="fields">'+html+'<button id="submit" class="green" type="submit" hidden>Apply changes</button></form>'
    box.scrollTop=0
    if(ui.order) restrictPanel(box)
    if(!list&&!circuit&&!job) {
        $("fields").oninput=()=>{ $("submit").hidden=false }
        $("fields").onsubmit=applyFields
    }
    ui.dirty=true
}
function applyFields(event) {
    event.preventDefault()
    const {id,kind}=ui.selection
    const f=ui.start,commands=[]
    const data=new FormData(event.currentTarget)
    const value=key=>Number(data.get(key))
    const changed=(name,old)=>data.has(name)&&Math.abs(value(name)-old)>1e-7
    if(kind==="sensor") commands.push(sensorEdit(id,value))
    if(kind==="world") commands.push(join("gravity",value("gx"),value("gy")))
    if(kind==="part") {
        const k=partAt(id), owner=f[k],b=bodyAt(owner)
        if(changed("x",f[b])||changed("y",f[b+1])||changed("angle",f[b+2]*DEG)) commands.push(join("pose",owner,value("x"),value("y"),value("angle")))
        if(changed("width",f[k+2]*2)||changed("height",f[k+3]*2)||changed("density",f[k+8])||changed("bounce",f[k+9])||changed("grip",f[k+10])) {
            commands.push(join("reshape",id,value("width"),f[k+1]?value("width"):value("height"),value("density"),value("bounce"),value("grip")))
        }
        if(changed("vx",f[b+3])||changed("vy",f[b+4])||changed("spin",f[b+5])) commands.push(join("velocity",owner,value("vx"),value("vy"),value("spin")))
    }
    if(kind==="link") {
        const k=linkAt(id)
        if(f[k]===1) {
            if(changed("px",f[k+16])||changed("py",f[k+17])) commands.push(join("pivot",id,value("px"),value("py")))
            if(changed("speed",f[k+10])||changed("torque",f[k+11])) commands.push(join("drive",id,value("speed"),value("torque")))
        }
        if(f[k]===6) commands.push(join("ratio",id,value("ratio")))
        if(f[k]>=2&&f[k]<=4) commands.push(join("tension",id,value("length"),value("stiffness"),value("damping")))
    }
    if(commands.length) revisePlan(commands,ui.selection,{run:ui.run,follow:false})
    else $("submit").hidden=true
}
function editAction(op) {
    if(!ui.order&&shotAction(op)) return
    if(ui.order&&orderAction(op)) return
    if(circuitAction(op)) return
    const {id,kind}=ui.selection
    const body=selectedBody(), f=ui.start, b=bodyAt(body), k=linkAt(id)
    if(op==="chart") {
        chooseSignal(signalFor(ui.selection))
        if(!ui.scope) $("hideScope").click()
        $("panel").classList.remove("open")
        openChannels()
    }
    if(op==="erase"&&kind!=="world") revisePlan(kind==="link"?join("unlink",id):join("erase",body),machineSelection())
    if(op==="duplicate"&&body) {
        const offset=f[partAt(id)+2]*2+.2
        const x=f[b]+offset<=100?f[b]+offset:f[b]-offset
        if(revisePlan(join("duplicate",body,x,f[b+1]),selected("part",f[3]+1))) fitView()
    }
    if(op==="trim"&&body) revisePlan(join("trim",id),machineSelection())
    if(op==="anchor"&&body) revisePlan(join("density",body,f[b+6]?0:1))
    if(op==="earth"||op==="zero") revisePlan(join("gravity",0,op==="earth"?-9.81:0))
    if(["reverse","coast","engage"].includes(op)&&kind==="link") {
        const speed=op==="engage"?3:op==="reverse"?-f[k+10]:f[k+10]
        const torque=op==="engage"?30:op==="coast"?0:f[k+11]
        revisePlan(join("drive",id,speed,torque),ui.selection,{run:ui.run,follow:false})
    }
}
function bindInspector() {
    $("panelContent").onclick=event=>{
        const target=event.target.closest("button")
        if(!target) return
        if(target.dataset.kind) selectItem(selected(target.dataset.kind,+target.dataset.id))
        if(target.dataset.op) editAction(target.dataset.op)
    }
    $("properties").onclick=()=>{ui.tab="properties";renderPanel();updateHint()}
    $("parts").onclick=()=>{ui.tab="parts";renderPanel();updateHint()}
    $("circuit").onclick=showCircuit
    $("closePanel").onclick=()=>$("panel").classList.remove("open")
    $("inspect").onclick=()=>{$("panel").classList.toggle("open");ui.dirty=true}
    $("world").onclick=()=>selectItem(machineSelection())
    $("panelContent").onkeydown=event=>{
        const n=event.target
        if(!n.dataset.nudge||!["ArrowUp","ArrowDown"].includes(event.key)) return
        event.preventDefault()
        const amount=Number(n.dataset.nudge)*(event.shiftKey?10:1)*(event.key==="ArrowUp"?1:-1)
        n.value=fix(clamp(Number(n.value)+amount,+n.min,+n.max),7)
        $("submit").hidden=false
    }
}
function gauge(canvas,speed,target) {
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!w||!h) return
    const c=brush(canvas), radius=Math.min(.423*w,(h-27)/1.01)
    const cx=w/2,cy=h-23
    const max=Math.max(5,Math.ceil(Math.abs(target)*1.25),Math.ceil(Math.abs(speed)*.95))
    const direction=val=>Math.PI+Math.PI*clamp(Math.abs(val)/max,0,1)
    function arc(amount,color,width) {
        if(!amount) return
        c.beginPath()
        c.arc(cx,cy,radius,Math.PI,direction(amount))
        c.lineWidth=width
        c.strokeStyle=color
        c.stroke()
    }
    arc(max,"#c6d0c8",7)
    arc(speed,"#0e8175",7)
    for(let i=0;i<=30;i++) {
        const x=-Math.cos(i*Math.PI/30),y=-Math.sin(i*Math.PI/30)
        line(c,cx+(radius-8)*x,cy+(radius-8)*y,cx+(radius-(i%5?11:15))*x,cy+(radius-(i%5?11:15))*y,ink,i%5?.8:1.6)
    }
    const a=direction(target),dx=Math.cos(a),dy=Math.sin(a)
    line(c,cx+dx*(radius-6),cy+dy*(radius-6),cx+dx*(radius+6),cy+dy*(radius+6),"#e65527",3)
    const t=direction(speed)
    ring(c,cx+Math.cos(t)*radius,cy+Math.sin(t)*radius,5,paper,ink,2)
    c.fillStyle=ink
    c.textAlign="center"
    c.font="bold "+clamp(radius*.37,17,34)+"px ui-monospace,monospace"
    c.fillText(numberLabel(speed),cx,cy-7,radius*1.35)
    c.font="11px ui-monospace,monospace"
    c.fillStyle="#47615a"
    c.fillText("rad/s",cx,cy+9)
    c.fillText("0",cx-radius,cy+15)
    c.fillText(max,cx+radius,cy+15)
}
function updateInspector() {
    if(ui.tab==="parts"||ui.tab==="job"||ui.tab==="impacts"||ui.tab==="aim") return
    if(ui.tab==="circuit") return updateCircuit()
    const {kind,id}=ui.selection
    const values={}
    if(kind==="part") {
        const b=bodyAt(selectedBody())
        Object.assign(values,{x:state[b],y:state[b+1],speed:Math.hypot(state[b+3],state[b+4]),mass:1/state[b+6]})
    } else if(kind==="link") {
        const k=linkAt(id)
        Object.assign(values,{load:Math.hypot(state[k+20],state[k+21]),torque:state[k+22],power:state[k+22]*state[k+25],rate:state[k+25],
            length:Math.hypot(state[k+18]-state[k+16],state[k+19]-state[k+17]),error:state[k+23],bx:state[k+18],by:state[k+19]})
        if($("dial")) gauge($("dial"),values.rate,state[k+10])
    } else if(kind==="sensor"||kind==="relay") Object.assign(values,sensorReadings(kind,id))
    else Object.assign(values,{kinetic:state[9],potential:state[10],elastic:state[11],contacts:state[7]})
    for(const node of $("panelContent").querySelectorAll("[data-reading]")) {
        const key=node.dataset.reading
        node.textContent=typeof values[key]==="string"||["contacts","applied","trips"].includes(key)?values[key]:numberLabel(values[key])
    }
}
