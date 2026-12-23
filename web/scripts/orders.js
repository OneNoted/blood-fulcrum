const docket=[
    ["parcel","Parcel stop","Park the carriage in the receiving bay. Keep it there for one second.","Drag a Ground bumper across the rail just beyond the green zone. A soft face gives the parcel room to settle.",6,1],
    ["spillway","Spillway","Roll the loose wheel across the gap and into the lower bin.","Draw a long Ground block below the wheel. Choose it and drag the orange handle clockwise to slope toward the bin.",6,1],
    ["catch","Catch","Swing the bob right and back before it hits the lower gate.","Drag a rod from the centre of the overhead beam to the bob. A cable can also catch the fall.",6,1],
    ["buffer","Soft landing","Pull the carriage into the right bay, then damp the motion before the red line.","Stretch a spring from the carriage to the end post. Shorten its rest length and increase damping to ease it into the bay.",6,1],
    ["switchback","Switchback","Send the carriage through the right gate and return it through the left gate.","Open the first beam and wire a kicker. The carriage weighs 1 kg and moves at 3 m/s. Reversing it at that speed needs −6 N·s in X.",6,1],
    ["cadence","Cadence","Make three press strokes. Stay below the 75 N bearing load limit.","Place a motor on the pin at the centre of the crank wheel. Watch the load on S2 and tune speed and torque in the inspector.",20,2],
    ["reducer","Reducer","Drive the ram out and back with a coupling between the two wheels.","Drag a gear connection from the small wheel to the large wheel. The 2∶1 pitch ratio slows the crank and reduces force at the ram.",6,4],
    ["index","Dead centre","Brake the press inside the left zone. Hold it there for a full second.","Wire beam S1 to the crank pin. Use Toggle to change from a running low bank to a high bank with zero speed and positive braking torque.",6,3],
    ["hoist","Hoist","Raise the load in zero gravity and park it at the upper landing.","Use the timer for the first upward kick. Use the crossing at S2 for an equal and opposite kick. Set X to zero on both.",7,1],
    ["dispatch","Split shift","Stop the lower truck first. Leave both trucks in their bays until the inspection ends.","Each beam needs a kicker on the correct truck. Multiply mass by speed. The lower truck is 1.5 kg moving left at 4 m/s.",6,2],
].map(([key,title,brief,hint,metric,id],index)=>({key,title,brief,hint,index,signal:{metric,id}}))
const bins=[
    ["ground","Ground"],["disc","Disc"],["box","Box"],["pin","Pin"],["drive","Motor"],["rod","Rod"],["spring","Spring"],
    ["cable","Cable"],["guide","Slide"],["gear","Gear"],["beam","Beam"],["zone","Zone"],["limit","Load"],["timer","Timer"],
    ["relay","Motor switch"],["jet","Jet"],["kick","Kicker"],
].map(([name,label])=>({name,label,code:stockCode(name)}))
const savedOrders=new Map()
let freeBench=null
function remember(name,value) {
    savedOrders.set(name,value)
    try { localStorage.setItem("fulcrum."+name+".1",JSON.stringify(value)) } catch {}
}
function recall(name) {
    if(savedOrders.has(name)) return savedOrders.get(name)
    try { return JSON.parse(localStorage.getItem("fulcrum."+name+".1")) } catch {}
}
function jobBest(key) {
    const best=recall("best."+key)
    if(!best||!Number.isInteger(best.stars)||best.stars<1||best.stars>3||
        !Number.isInteger(best.score)||best.score<1000||best.score>2000||typeof best.source!=="string"||
        !matchesOrder(orders[key],best.source)) return null
    return best
}
function rememberBuild() {
    if(ui.order.ticket) remember("build."+ui.order.ticket.key,ui.source)
}
function loadAssignment(initial,doc) {
    if(!initial) {
        ui.order=null
        return
    }
    if(!ui.order&&ui.source) {
        freeBench=fileState()
        remember("bench",freeBench)
    }
    card.set(initial)
    const ticket=docket.find(item=>matchesOrder(orders[item.key],doc.source))
    ui.order={initial,ticket,best:ticket?jobBest(ticket.key):null,dismissed:false}
}
function startSignal() {
    if(ui.order.ticket) return ui.order.ticket.signal
    return {metric:22,id:card[16]}
}
function linePrice(name) {
    const item=bins.find(b=>b.name===name)
    return item?card[64+item.code]:0
}
function supplied(sel) {
    if(!ui.order) return false
    return sel.kind==="world"||sel.id<=card[{part:10,link:11,sensor:12,relay:13}[sel.kind]]
}
function toolAvailable(name) {
    if(!ui.order||["pan","select","wire"].includes(name)) return true
    return !!linePrice(name==="motor"?"drive":name)
}
function guideColor(id) {
    if(id<=card[12]&&card[39+id]) return "#b53723"
    let done=false
    for(let i=0;i<card[6];i++) if(card[16+3*i]===id) {
        if(i===card[114]) return "#007861"
        if(i<card[114]) done=true
    }
    return done?"#456e59":null
}
function issueOrder(ticket,fresh=false) {
    const base=orders[ticket.key]
    const draft=fresh?null:recall("build."+ticket.key)
    const source=typeof draft==="string"&&matchesOrder(base,draft)?draft:base
    const result=openDesign({name:ticket.title,source},{remember:true,focus:true})
    if(result.error) return notice(result.error)
    $("bench").focus()
}
function restoreWorkshop() {
    const prior=freeBench||recall("bench")
    const valid=typeof prior?.source==="string"&&typeof prior.name==="string"&&!orderText(prior.source)&&!assemble(prior.source).error
    openDesign(valid?prior:designOf(library[0][1][0]),{remember:true,focus:true})
    $("bench").focus()
}
function finishAttempt() {
    running(false)
    ui.drag=null
    ui.order.dismissed=false
    const {ticket,best}=ui.order
    if(card[112]!==1||!ticket) return
    if(best&&(card[117]<best.stars||card[117]===best.stars&&card[118]<=best.score)) return
    const result={stars:card[117],score:card[118],source:ui.source}
    remember("best."+ticket.key,result)
    ui.order.best=result
    if(ui.tab==="job") renderPanel()
}
function styleAssignment() {
    const active=!!ui.order
    document.body.classList.toggle("onJob",active)
    for(const id of ["jobTab","backBench","mission"]) $(id).hidden=!active
    $("outcome").hidden=true
    $("world").hidden=active
    $("library").setAttribute("aria-label",active?"Open work orders":"Machine library")
    $("library").title=active?"Open work orders":"Open the machine library"
    for(const node of $("tools").children) node.disabled=!toolAvailable(node.dataset.tool)
}
function restrictPanel(root) {
    if(ui.tab==="job"||ui.tab==="parts") return
    const {kind,id}=ui.selection
    const locked=supplied(ui.selection)
    const drive=kind==="link"&&ui.start[linkAt(id)]===1&&linePrice("drive")&&(!locked||!ui.start[linkAt(id)+11])
    const actuator=!!(linePrice("relay")||linePrice("jet")||linePrice("kick"))
    const hide=(node,flag)=>{ if(flag) node.hidden=true }
    if(locked&&ui.tab!=="circuit") {
        const label=document.createElement("div")
        label.className="sealed"
        label.innerHTML=icon("lock")+"Supplied part"+(drive?" · drive adjustable":"")
        root.prepend(label)
    }
    for(const field of root.querySelectorAll("input,select")) {
        const motor=["speed","torque"].includes(field.name)
        field.disabled=motor?!drive:locked||["vx","vy","spin"].includes(field.name)
    }
    for(const node of root.querySelectorAll("[data-op]")) {
        const op=node.dataset.op
        if(["beam","zone","limit","timer"].includes(op)) node.disabled=!linePrice(op)
        if(op==="wire") hide(node,!actuator)
        if(op==="rewire") {
            const relay=kind==="link"?controller(ui.start,id):id
            hide(node,relay<=card[13])
        }
        if(["duplicate","trim","zero","earth","anchor"].includes(op)) hide(node,true)
        if(["reverse","coast","engage"].includes(op)) hide(node,!drive)
        if(op==="erase") hide(node,locked)
    }
}
function orderAction(op) {
    if(op==="erase"&&supplied(ui.selection)) {
        notice("Supplied parts are locked for this order.")
        return true
    }
    if(op==="clearBuild") {
        const source=ui.source.slice(0,card[8])
        openDesign({name:ui.name,source},{remember:true,focus:true})
        return true
    }
    if(op==="recallBest"&&ui.order.best) {
        openDesign({name:ui.name,source:ui.order.best.source},{remember:true,focus:true})
        return true
    }
    if(op==="extract") {
        const source=ui.source.slice(0,card[7])+ui.source.slice(card[8])
        openDesign({name:ui.name,source},{remember:true,focus:true})
        return true
    }
    return false
}
