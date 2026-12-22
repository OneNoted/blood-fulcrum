const aiming=()=>ui.tab==="aim"&&!!ui.aim
function flightControl() {
    const label=state[5234]?"Flight on":"Flight off"
    return '<div class="commands">'+action("flight",label,"push",state[5234]?"green":"")
        +action("aim","Aim disc","disc")+'</div><p class="note">Track fast, unlinked discs between ticks. Other bodies still use the standard contact solver.</p>'
}
function flightStep(pull) {
    const error=pull?e.flight_pull(runningFrame,count,pull.id,pull.lx,pull.ly,pull.end.x,pull.end.y,result,work.length)
        :e.flight_tick(runningFrame,count,result,work.length)
    if(error) return error
    const list=ui.impacts
    for(let i=0;i<work[0];i++) {
        const k=2+9*i
        list.push([state[1],(state[1]-1+work[k])/120,...work.slice(k,k+9),work[1]])
    }
    let old=0
    while(old<list.length&&list[old][0]<state[1]-960) old++
    if(old) list.splice(0,old)
    if(work[1]&&state[5236]===1) notice("32 impacts in one tick. Reduce speed or widen the gap.")
    return 0
}
function activeDisc(preferred) {
    const candidates=[]
    for(let i=1;i<=state[3];i++) {
        const k=partAt(i)
        if(state[k+1]&&e.can_aim(runningFrame,count,state[k])) candidates.push(i)
    }
    return {candidates,part:candidates.includes(preferred)?preferred:candidates[0]}
}
function openAim(preferred=ui.selection.kind==="part"?ui.selection.id:0) {
    if(ui.order) return
    const {part,candidates}=activeDisc(preferred)
    if(!part) return notice("Add a moving disc with no joints or attached shapes to aim it.")
    chooseTool("select")
    rewind()
    ui.tab="aim"
    const id=state[partAt(part)],b=bodyAt(id),vx=state[b+3],vy=state[b+4]
    const speed=Math.hypot(vx,vy)
    ui.aim={part,candidates,id,speed:Math.min(100,speed||12),angle:speed?Math.atan2(vy,vx)*DEG:25,spin:state[b+5],ticks:120}
    ui.selection=selected("part",part)
    chooseSignal({metric:6,id})
    renderPanel()
    updateHint()
    $("bench").focus()
}
function renderAim(box) {
    const a=ui.aim
    const options=a.candidates.map(p=>`<option value="${p}" ${a.part===p?"selected":""}>Disc ${pair(p)}</option>`).join("")
    const knob=(id,label,min,max,step,unit)=>`<label>${label}<span><input type="range" min="${min}" max="${max}" step="${step}" id="set-${id}" aria-label="${label} slider"><input aria-label="${label}" id="aim-${id}" type="number" step="any" min="${min}" max="${max}"><small>${unit}</small></span></label>`
    box.innerHTML=titleBlock("push","Launch table","Point anywhere on the drawing to aim","amber")
        +`<div id="aimTools"><div><select id="discId" aria-label="Launch disc">${options}</select>
        <select id="horizon" aria-label="Preview duration"><option value="30">0.25 sec</option><option value="60">0.5 sec</option><option value="120" selected>1 second</option><option value="240">2 seconds</option></select></div>
        ${knob("speed","Speed",0,100,.1,"m/s")}${knob("angle","Angle",-180,180,.5,"°")}${knob("spin","Spin",-100,100,.5,"rad/s")}
        </div><div class="commands">${action("launch","Launch","play","green")}${action("cancelAim","Cancel","close")}</div>
        <p class="note">Launch saves this velocity and enables continuous flight. Undo restores the previous plan.</p>
        <div id="previewResult"></div>`
    $("discId").onchange=event=>openAim(+event.target.value)
    $("horizon").onchange=event=>{a.ticks=+event.target.value;previewShot()}
    for(const key of ["speed","angle","spin"]) {
        for(const prefix of ["set-","aim-"]) {
            const input=$(prefix+key)
            input.oninput=()=>{
                if(input.value===""||!input.validity.valid) return
                a[key]=Number(input.value)
                previewShot(input)
            }
            input.onchange=()=>previewShot()
        }
    }
    previewShot()
}
function pointShot(p) {
    if(!aiming()) return
    const a=ui.aim,b=bodyAt(a.id)
    const x=p.x-state[b],y=p.y-state[b+1]
    a.angle=fix(Math.atan2(y,x)*DEG,2)
    a.speed=fix(clamp(Math.hypot(x,y)*5,0,100),2)
    previewShot()
}
function previewShot(edit=null) {
    const a=ui.aim
    for(const key of ["speed","angle","spin"]) {
        for(const prefix of ["set-","aim-"]) {
            if($(prefix+key)!==edit) $(prefix+key).value=fix(a[key],3)
        }
    }
    a.vx=fix(a.speed*Math.cos(a.angle/DEG),7)
    a.vy=fix(a.speed*Math.sin(a.angle/DEG),7)
    const code=e.aim_path(runningFrame,count,a.id,a.vx,a.vy,fix(a.spin,7),a.ticks,result,work.length)
    a.path=[]
    ui.dirty=true
    if(code) {
        $("previewResult").textContent="Outside the simulation range. Try a slower launch."
        return
    }
    for(let i=0;i<work[0];i++) {
        const k=4+7*i
        const [t,x,y,part,cx,cy,push]=work.subarray(k,k+7)
        a.path.push({t,x,y,part,cx,cy,push})
    }
    const hits=a.path.filter(p=>p.part),last=a.path.at(-1)
    const warning=work[3]?"Impact limit reached.":work[2]?"First 256 points shown.":""
    $("previewResult").innerHTML=`<h3>Preview · ${number(last.t/120)} s</h3><div class="impactHead"><b>${hits.length} ${hits.length===1?"impact":"impacts"}</b><span>End (${fix(last.x)}, ${fix(last.y)}) m</span></div>`
        +hits.slice(0,5).map((p,i)=>`<div class="impactItem"><b>${i+1}</b><span>Part ${pair(p.part)}</span><time>${(p.t/120).toFixed(4)} s</time><span>${fix(p.push,3)} N·s</span></div>`).join("")
        +(warning?`<p class="note warn">${warning}</p>`:"")
}
function launchShot(run=true) {
    if(!aiming()||!ui.aim.path.length) return false
    const a=ui.aim,lines=[join("velocity",a.id,a.vx,a.vy,a.spin)]
    if(!state[5234]) lines.unshift("flight 1")
    if(!revisePlan(lines,ui.selection,{run,follow:false})) return false
    openImpactLog(false)
    return true
}
function openImpactLog(reveal=true) {
    if(!state[5234]||ui.order) return
    chooseTool("select")
    ui.tab="impacts"
    renderPanel()
    updateHint()
    if(reveal) revealInspector()
}
function renderShotPanel(box) {
    if(aiming()) return renderAim(box)
    box.innerHTML=titleBlock("trace","Impact log","Continuous flight · last eight seconds","green")
        +'<div class="impactHead"><b id="hitCount"></b><span id="capCount"></span></div>'
        +'<div class="commands">'+action("aim","Aim again","push","green")+action("hitsCSV","CSV","download")+"</div>"
        +'<p class="note">Choose a contact to pause on its tick. Numbers identify the two parts. Impulses use N·s.</p><div id="impactList"></div>'
    $("impactList").onclick=event=>{
        const target=event.target.closest("[data-impact]")
        if(!target) return
        const row=ui.impacts[+target.dataset.impact]
        if(!row) return
        const idx=ui.samples.findIndex(sample=>sample.frame[1]>=row[0])
        if(idx<0) return
        review(idx)
        ui.marker=row
        $("panel").classList.remove("open")
    }
    refreshImpacts()
}
const hitHeader="tick,time,fraction,left,right,x,y,nx,ny,push,slide,stalled"
function refreshImpacts() {
    const dest=$("impactList")
    if(!dest) return
    $("hitCount").textContent=state[5235]+" total"
    $("capCount").textContent=state[5236]?state[5236]+" saturated ticks":"Within limits"
    const markers=ui.impacts
    let i=markers.length-1
    while(i>=0&&markers[i][0]>state[1]) i--
    const rows=[]
    for(;i>=0&&rows.length<32;i--) {
        const ev=markers[i]
        rows.push(`<button type="button" class="impactItem" data-impact="${i}" aria-pressed="${ev===ui.marker}"><span>${pair(ev[3])} · ${pair(ev[4])}</span><time>${ev[1].toFixed(4)} s</time><strong>${number(ev[9])} N·s</strong></button>`)
    }
    const html=rows.join("")||'<p class="note">No recent impacts. Run the machine or launch a disc.</p>'
    if(dest.content!==html) { dest.content=html;dest.innerHTML=html }
}
function shotAction(op) {
    if(op==="flight") revisePlan("flight "+(state[5234]?0:1))
    else if(op==="aim") openAim()
    else if(op==="cancelAim") chooseTool("select")
    else if(op==="launch") launchShot(true)
    else if(op==="hitsCSV") {
        const rows=ui.impacts.filter(row=>row[0]<=state[1]).map(row=>row.join(","))
        download([hitHeader,...rows,""].join("\n"),safeName(ui.name)+"-impacts.csv","text/csv")
    } else return false
    return true
}
function updateFlight() {
    const show=!ui.order&&(state[5234]||aiming())
    $("flightBar").hidden=!show
    if(!show) return
    const a=ui.aim
    $("flightTool").textContent=aiming()?"Launch":"Aim"
    $("flightData").textContent=aiming()?fix(a.speed,1)+" m/s  ·  "+fix(a.angle,1)+"°":state[5235]+" impacts"
    $("flightData").classList.toggle("warn",!!state[5236])
    if(ui.tab==="impacts") refreshImpacts()
}
function bindShots() {
    $("flightTool").onclick=()=>aiming()?launchShot(true):openAim()
    $("flightData").onclick=()=>aiming()?revealInspector():openImpactLog()
}
function drawShot(c) {
    if(aiming()) return drawForecast(c,ui.aim)
    if(!state[5234]) return
    c.save()
    let shown=0
    for(let i=ui.impacts.length-1;i>=0&&shown<20;i--) {
        const ev=ui.impacts[i]
        if(ev[0]>state[1]) continue
        if(state[1]-ev[0]>20) break
        if(ui.marker&&ui.marker!==ev) continue
        const p=px(view,ev[5],ev[6])
        const t=ui.marker?0:(state[1]-ev[0])/21
        c.globalAlpha=1-t
        ring(c,p.x,p.y,5+14*t,null,"#d44f1c",2)
        ring(c,p.x,p.y,3,"#f46c26",paper,1)
        if(ui.marker||ui.layers.contacts) arrow(c,p,{x:p.x-30*ev[7],y:p.y+30*ev[8]},ink,2)
        shown++
    }
    c.restore()
}
function drawForecast(c,a) {
    if(!a.path.length) return
    c.save()
    const to=p=>px(view,p.x,p.y)
    const start=to(a.path[0]),end=to(a.path.at(-1))
    const path=new Path2D()
    for(const p of a.path) {
        const q=to(p)
        path.lineTo(q.x,q.y)
    }
    stylePath(c,path,null,paper,4.6)
    c.setLineDash([6,5])
    stylePath(c,path,null,"#087664",2.4)
    c.setLineDash([])
    const r=state[partAt(a.part)+2]*view.scale
    ring(c,end.x,end.y,r,"#129c792d","#126358",1.7)
    ring(c,end.x,end.y,3,"#126358",paper,1)
    const labels=[]
    const dots=[]
    const first=a.path.find(p=>p.part)
    const arm=Math.min(.2,first?first.t/120*.73:.2)
    arrow(c,start,px(view,a.path[0].x+a.vx*arm,a.path[0].y+a.vy*arm),"#dc5520",2.8)
    let hit=0
    for(const p of a.path) {
        const q=to(p)
        if(!p.part) {
            if(p.t%12===0&&p.t>0) dots.push(q)
            continue
        }
        const contact=px(view,p.cx,p.cy)
        ring(c,contact.x,contact.y,4,"#ec602c",ink,1)
        hit++
        if(hit>9||labels.some(old=>Math.hypot(old.x-q.x,old.y-q.y)<24)) continue
        labels.push(q)
        ring(c,q.x,q.y,9,ink,paper,1.3)
        c.fillStyle=paper
        c.font="bold 11px ui-monospace,monospace"
        c.textAlign="center"
        c.textBaseline="middle"
        c.fillText(hit,q.x,q.y)
    }
    for(const q of dots) {
        if(labels.every(p=>Math.hypot(p.x-q.x,p.y-q.y)>13)) ring(c,q.x,q.y,2.4,paper,"#087664",1.4)
    }
    c.restore()
}
