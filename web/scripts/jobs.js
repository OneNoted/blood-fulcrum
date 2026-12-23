function stars(n) {
    return `<span class="stars" aria-label="${n} of 3 stars">${[1,2,3].map(i=>`<i class="${i<=n?"won":""}">${icon("star")}</i>`).join("")}</span>`
}
function openJobs() {
    openDialog("jobBoard")
    const grid=$("tickets")
    grid.replaceChildren()
    let total=0
    for(const entry of docket) {
        const {key,title,index}=entry
        const built=assemble(orders[key]),best=jobBest(key)
        if(built.error) throw Error(title+" · "+built.error)
        const button=document.createElement("button")
        button.dataset.order=key
        button.className="ticket"
        const rating=best?.stars||0
        total+=rating
        const tag=best?best.score+" pts":recall("build."+key)?"In progress":index<3?"Apprentice":index<7?"Mechanic":"Foreman"
        button.innerHTML=`<div><span>№ ${pair(index+1)}</span>${stars(rating)}</div><canvas aria-hidden="true"></canvas><strong>${title}</strong><small>${tag}</small>`
        const c=brush(button.querySelector("canvas"),188,106,2)
        drawAssembly(c,built.start,camera(built.start,188,106,.84),built.rims,false)
        button.onclick=()=>{
            $("jobBoard").close("loaded")
            issueOrder(entry)
        }
        grid.append(button)
    }
    $("boardStars").innerHTML=icon("star")+total+" / "+docket.length*3
    $("authorJob").disabled=!!ui.order
    $("authorJob").title=ui.order?"Return to the workshop to write a new order.":"Use the current machine as a starting point."
    grid.scrollTop=0
}
function showJob() {
    if(!ui.order) return openJobs()
    chooseTool("select")
    ui.tab="job"
    chooseSignal(startSignal())
    updateHint()
    revealInspector()
    renderPanel()
}
function jobGoal(i) {
    const k=16+3*i,id=card[k],hold=card[k+1],amount=card[k+2]
    const description=hold?"Hold S"+id+" · "+number(amount/120)+" s":"Trip S"+id+(amount>1?" × "+amount:"")
    return {id,hold,amount,description}
}
function assignmentPanel() {
    const {ticket,best}=ui.order
    const code=ticket?"ORDER "+pair(ticket.index+1):"CUSTOM ORDER"
    const title=ticket?.title||"Your brief"
    const brief=ticket?.brief||"Complete the goals in order. A guard ends the test as soon as it turns on."
    let html=`<div class="orderTitle"><span>${code}</span>${stars(best?.stars||0)}</div>
        <h2 class="jobName">${title}</h2><p class="brief">${brief}</p>
        <div class="budget"><div>Credits used<strong>${card[5]} / ${card[2]}</strong></div><div>Time left<strong id="remaining"></strong></div></div>
        <div class="target">${icon("star")} Target · ${card[3]} credits &amp; ${number(card[4]/120)} s</div>
        <h3>Delivery</h3>`
    for(let i=0;i<card[6];i++) {
        const goal=jobGoal(i)
        html+=`<button class="condition" data-stage="${i}" data-kind="sensor" data-id="${goal.id}"><b>${i+1}</b><span>${goal.description}</span><small></small></button>`
    }
    for(let i=1;i<=card[12];i++) if(card[39+i]) {
        html+=`<button class="condition guard" data-kind="sensor" data-id="${i}"><b>!</b><span>Avoid S${i}</span><small>${sensorNames[state[sensorAt(i)]]}</small></button>`
    }
    html+='<h3>Stock · credits</h3><div class="stock">'
    for(const {name,label} of bins) {
        const price=linePrice(name)
        if(!price) continue
        html+=`<button data-stock="${name}">${icon(name==="drive"?"motor":relayWords.includes(name)?"wire":name)}${label}<b>${price}</b></button>`
    }
    html+='</div>'
    if(ticket) html+=`<details id="clue"><summary>Show a hint</summary><p>${ticket.hint}</p></details>`
    html+='<div class="commands">'+action("clearBuild","Clear build","reset")+(best?action("recallBest","Load best","star"):"")+'</div>'
    html+='<div class="commands">'+action("extract","Open as free build","edit")+'</div>'
    return html
}
function orderStatus() {
    const end=card[112],blocked=card[116]
    if(end===1) return "Delivered"
    if(end===2) return "Guard S"+blocked+" tripped"
    if(end===3) return "Time ran out"
    if(end===4) return "Simulation limit"
    if(end===5) return "Shape "+blocked+" overlaps"
    if(end===6) return "Link "+blocked+" is strained"
    return jobGoal(card[114]).description
}
function resultPanel() {
    const done=card[112]===1,ticket=ui.order.ticket
    const next=ticket&&docket[ticket.index+1]
    const label=done?(next?"Next order":"Job board"):"Edit build"
    const summary=done?card[118]+" pts · "+card[5]+" credits · "+number(state[1]/120)+" s":
        card[112]===5?"Move the new shape clear of the other part.":card[112]===6?"Adjust the length or move an endpoint.":
        card[112]===4?"Reduce loads or the number of contacts.":card[114]+" / "+card[6]+" complete · "+number(state[1]/120)+" s"
    const el=$("outcome")
    el.classList.toggle("passed",done)
    el.innerHTML=`<div>${done?stars(card[117]):""}<strong>${orderStatus()}</strong><span>${summary}</span></div>
        <button class="resultMain" id="proceed">${label}${icon("right")}</button><button id="dismiss" aria-label="Review this recording">${icon("close")}</button>`
    $("dismiss").onclick=()=>{ ui.order.dismissed=true; el.hidden=true }
    $("proceed").onclick=()=>{
        if(done) return next?issueOrder(next):openJobs()
        if(state[1]) rewind()
        else ui.order.dismissed=true
        showJob()
    }
}
function updateAssignment() {
    const stage=card[114],end=card[112]
    const status=orderStatus()
    const active=end?status:(stage+1)+"/"+card[6]+" · "+status
    const mission=$("mission")
    mission.classList.toggle("problem",end>1)
    const update=active+"   ·   "+(card[2]-card[5])+" cr left"
    if(mission.textContent!==update) mission.textContent=update
    if($("remaining")) {
        $("remaining").textContent=((card[1]-state[1])/120).toFixed(2)+" s"
        for(const node of $("panelContent").querySelectorAll("[data-stage]")) {
            const i=+node.dataset.stage
            node.classList.toggle("active",i===stage)
            node.classList.toggle("complete",i<stage)
            const goal=jobGoal(i)
            node.querySelector("small").textContent=i<stage?number(card[120+i]/120)+" s":i===stage?card[115]+"/"+goal.amount:""
        }
    }
    const result=$("outcome")
    const show=end&&!ui.order.dismissed
    if(show&&result.hidden) resultPanel()
    result.hidden=!show
}
function stockButton(name) {
    if(relayWords.includes(name)) {
        if(!state[5232]) return notice("Add a sensor before wiring a relay.")
        return editWire(0,relayWords.indexOf(name))
    }
    if(["timer","limit"].includes(name)) {
        if(circuitAction(name)) revealInspector()
    } else chooseTool(name==="drive"?"motor":name)
}
function bindJobs() {
    $("jobs").onclick=openJobs
    $("jobTab").onclick=showJob
    $("mission").onclick=showJob
    $("backBench").onclick=restoreWorkshop
    $("continueBench").onclick=()=>{
        if(!ui.order) return $("jobBoard").close()
        $("jobBoard").close("loaded")
        restoreWorkshop()
    }
    $("readJob").onclick=()=>{
        $("jobBoard").close("loaded")
        openPlan()
        $("file").click()
    }
    $("panelContent").addEventListener("click",event=>{
        const item=event.target.closest("[data-stock]")
        if(item) stockButton(item.dataset.stock)
    })
    bindAuthor()
}
