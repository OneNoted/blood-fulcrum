const channels=[
    null,
    ["Kinetic","J","kinetic"],["Potential","J","potential"],["Elastic","J","elastic"],["Energy","J","energy"],["Contacts","","contacts"],
    ["Position X","m","x"],["Position Y","m","y"],["Velocity X","m/s","vx"],["Velocity Y","m/s","vy"],["Speed","m/s","speed"],
    ["Angle","rad","angle"],["Spin","rad/s","spin"],["Kinetic","J","motion"],
    ["Load","N","load"],["Torque","N·m","torque"],["Length","m","length"],["Error","m","error"],["Relative spin","rad/s","rate"],["Power","W","power"],
]
function signalKind(metric) { return metric<6?"world":metric<14?"body":"link" }
function validSignal(sig) {
    if(!sig||!Number.isInteger(sig.metric)||!channels[sig.metric]||!Number.isInteger(sig.id)) return false
    const kind=signalKind(sig.metric)
    if(kind==="world") return sig.id===0
    if(sig.id<1||sig.id>(kind==="body"?state[2]:state[4])) return false
    return sig.metric!==19||state[linkAt(sig.id)]===1
}
function signalFor(sel) {
    if(sel.kind==="part"&&sel.id>0&&sel.id<=state[3]) return {metric:10,id:state[partAt(sel.id)]}
    if(sel.kind==="link"&&sel.id>0&&sel.id<=state[4]) return {metric:state[linkAt(sel.id)+11]?15:14,id:sel.id}
    return {metric:4,id:0}
}
function chooseSignal(sig) {
    ui.signal=validSignal(sig)?sig:{metric:4,id:0}
    for(const row of ui.samples) row.reading=capture(row.frame,ui.signal)
    renderSignal()
    ui.dirty=true
}
function subjectLabel(kind,id) {
    if(kind==="world") return "Machine"
    if(kind==="link") return linkName(state,id)+" "+pair(id)
    return subjectName(state,id)
}
function renderSignal() {
    const {metric,id}=ui.signal
    $("signal").querySelector("span").textContent=channels[metric][0]
    $("subject").textContent=subjectLabel(signalKind(metric),id)
    $("channels").hidden=true
}
function targetChanged() {
    const [kind,subject]=$("target").value.split("-")
    const id=Number(subject)
    const menu=$("metric")
    menu.replaceChildren()
    for(let i=1;i<channels.length;i++) {
        const [name,unit]=channels[i]
        if(signalKind(i)!==kind||!validSignal({metric:i,id})) continue
        menu.add(new Option(name+(unit?" ("+unit+")":""),i,false,ui.signal.metric===i))
    }
}
function openChannels() {
    if(!$("channels").hidden) { $("channels").hidden=true; return }
    const menu=$("target"),{metric,id}=ui.signal
    menu.replaceChildren()
    for(const kind of ["world","body","link"]) {
        const n=kind==="world"?0:kind==="body"?state[2]:state[4]
        for(let i=kind==="world"?0:1;i<=n;i++) {
            menu.add(new Option(subjectLabel(kind,i),kind+"-"+i,false,kind===signalKind(metric)&&i===id))
        }
    }
    targetChanged()
    $("channels").hidden=false
    menu.focus()
}
let graphWindow=null
function drawGraph() {
    const current=ui.samples[ui.cursor]
    const graph=$("graph"),w=graph.clientWidth,h=graph.clientHeight
    const [,unit]=channels[ui.signal.metric]
    $("value").innerHTML=numberLabel(current.reading)+'<small>'+unit+'</small>'
    if(!ui.scope||!w||!h) return
    const c=brush(graph)
    const first=ui.samples[0].frame[1],last=ui.samples.at(-1).frame[1]
    graph.setAttribute("aria-valuemin",first)
    graph.setAttribute("aria-valuemax",last)
    graph.setAttribute("aria-valuenow",state[1])
    graph.setAttribute("aria-valuetext",(state[1]/120).toFixed(3)+" seconds")
    const left=w>200?44:10,top=13,right=w-17,bottom=h-23
    const span=Math.max(480,last-first)
    const x=t=>left+(right-left)*(t-first)/span
    graphWindow={first,span,left,right,last}
    let lo=Infinity,hi=-Infinity
    for(const row of ui.samples) {
        hi=Math.max(hi,row.reading)
        lo=Math.min(lo,row.reading)
    }
    if(hi-lo<.005) { hi+=.2; lo-=.2 }
    const pad=(hi-lo)*.125
    lo-=pad
    hi+=pad
    const y=n=>bottom-(n-lo)*(bottom-top)/(hi-lo)
    c.font="10px ui-monospace,monospace"
    c.textAlign="right"
    c.textBaseline="middle"
    c.fillStyle="#a5beb4"
    for(let i=0;i<5;i++) {
        let v=lo+i*(hi-lo)/4
        line(c,left,y(v),right,y(v),"#ffffff19")
        if(left>10&&i%2===0) c.fillText(numberLabel(v),left-8,y(v),left-8)
    }
    if(lo<0&&hi>0) line(c,left,y(0),right,y(0),"#d5e6d560")
    c.textAlign="center"
    const every=w<350?240:w<640?120:60
    const stride=span>700?every*2:every
    for(let t=Math.ceil(first/stride)*stride;t<=first+span;t+=stride) {
        line(c,x(t),top,x(t),bottom,"#ffffff20")
        c.fillText((t/120).toFixed(t%120?1:0)+"s",x(t),bottom+13)
    }
    const curve=new Path2D()
    for(const row of ui.samples) curve.lineTo(x(row.frame[1]),y(row.reading))
    const wash=new Path2D(curve)
    wash.lineTo(x(last),bottom)
    wash.lineTo(x(first),bottom)
    wash.closePath()
    stylePath(c,wash,gradient(c,0,top,0,bottom,"#60dec840","#5bddd905"))
    stylePath(c,curve,null,"#6de0be",2)
    const cursor=x(state[1]),level=y(current.reading)
    if(state[1]<last) {
        c.fillStyle="#102b2988"
        c.fillRect(cursor,top,x(last)-cursor,bottom-top)
    }
    line(c,cursor,top-5,cursor,bottom,"#ff905d",1.3)
    ring(c,cursor,level,4.2,"#f79355","#102824",1.5)
}
function numberLabel(value) {
    if(Math.abs(value)>=10000) return value.toExponential(1)
    if(Math.abs(value)>=1000) return value.toFixed(0)
    return value.toFixed(Math.abs(value)>=100?1:2)
}
function scrub(event) {
    const {left,right,first,last,span}=graphWindow
    const local=event.clientX-$("graph").getBoundingClientRect().left
    const target=clamp(first+span*(local-left)/(right-left),first,last)
    let nearest=0
    for(let i=1;i<ui.samples.length;i++) {
        if(Math.abs(ui.samples[i].frame[1]-target)<Math.abs(ui.samples[nearest].frame[1]-target)) nearest=i
    }
    review(nearest)
}
function bindGraph() {
    const graph=$("graph")
    graph.onpointerdown=event=>{
        if(!graphWindow) return
        graph.setPointerCapture(event.pointerId)
        scrub(event)
    }
    graph.onpointermove=event=>{ if(graph.hasPointerCapture(event.pointerId)) scrub(event) }
    $("signal").onclick=openChannels
    $("target").onchange=targetChanged
    $("channels").onsubmit=event=>{
        event.preventDefault()
        chooseSignal({metric:+$("metric").value,id:+$("target").value.split("-")[1]})
        $("signal").focus()
    }
    $("export").onclick=()=>{
        const metric=channels[ui.signal.metric][2]
        const rows=ui.samples.map(r=>[r.frame[1],r.frame[1]/120,r.reading].join(","))
        download(`tick,time,${metric}\n`+rows.join("\n")+"\n",safeName(ui.name)+"-"+metric+"-"+ui.signal.id+".csv","text/csv")
    }
    $("hideScope").onclick=()=>{
        ui.scope=!ui.scope
        $("workspace").classList.toggle("collapsed",!ui.scope)
        $("channels").hidden=true
        resize()
    }
}
