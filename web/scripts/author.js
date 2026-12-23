function addRequirement() {
    if($("rules").children.length>=8) return
    const row=document.createElement("div")
    row.className="rule"
    row.innerHTML=menuField("clause","Goal",[[1,"Trip"],[2,"Hold"]],1)+
        menuField("channel","Sensor",inputs(),1)+
        '<label><span>Count</span><input type="number" min="1" max="14400" value="1" step="1" name="amount" required></label>'+
        '<button type="button" aria-label="Remove goal">'+icon("close")+'</button>'
    row.querySelector("[name=clause]").onchange=event=>{
        const hold=+event.target.value===2
        row.querySelector("label span").textContent=hold?"Ticks":"Count"
        row.querySelector("[name=amount]").value=hold?120:1
    }
    row.querySelector("button").onclick=()=>{
        if($("rules").children.length===1) return
        row.remove()
        $("addRule").disabled=false
    }
    $("rules").append(row)
    $("addRule").disabled=$("rules").children.length>=8
}
function startAuthor(arcade=false) {
    if(ui.order) return
    if($("arcade").open) $("arcade").close("loaded")
    if($("jobBoard").open) $("jobBoard").close("loaded")
    if(arcade&&!buttonMask(state)) {
        showCircuit()
        notice("Add a button, wire an output and choose Make game.")
        return
    }
    if(!state[5232]) {
        showCircuit()
        notice("Add a sensor for the first goal, then choose Jobs and New order.")
        return
    }
    const title=arcade?"New game":"New work order"
    $("author").dataset.type=arcade?"arcade":"order"
    $("authorTitle").textContent=title
    $("authorForm").querySelector("p").textContent=arcade?
        "Use this machine. Each new press costs one, even when two buttons go down together. Holding is free.":
        "Start from this machine. Its parts, sensors and relays will be locked during the test."
    $("authorForm").querySelector("button[type=submit]").textContent=arcade?"Play in Arcade":"Open on the bench"
    $("bins").parentElement.hidden=arcade
    $("orderName").previousSibling.textContent=arcade?"Game name":"Order name"
    $("orderName").value=ui.name==="Untitled"?title:ui.name
    const unit=arcade?"keys":"cr"
    $("terms").innerHTML=group("Targets · 120 ticks per second",
        field("deadline","Deadline",600,"ticks",1,1,14400),field("budget",arcade?"Press limit":"Budget",10,unit,1,1,1000),
        field("pace","Time target",480,"ticks",1,1,14400),field("par",arcade?"Press target":"Cost target",8,unit,1,0,1000))
    $("rules").replaceChildren()
    addRequirement()
    $("guards").innerHTML=inputs().map(([id,title])=>`<label><input type="checkbox" value="${id}">S${id} · ${title}</label>`).join("")
    $("bins").innerHTML=bins.map(({name,label,code})=>`<label><input type="checkbox" value="${name}" ${name==="ground"?"checked":""}>${label}<b>${e.item_cost(code)}</b></label>`).join("")
    $("authorError").textContent=""
    openDialog("author")
}
function authorOrder(event) {
    event.preventDefault()
    const value=name=>Number($("authorForm").elements[name].value)
    const checked=id=>Array.from($(id).querySelectorAll(":checked"),node=>node.value)
    const fail=text=>{ $("authorError").textContent=text }
    const arcade=$("author").dataset.type==="arcade"
    if(!arcade&&!checked("bins").length) return fail("Choose the available stock.")
    if(value("par")>value("budget")||value("pace")>value("deadline")) return fail("Keep both targets within the budget and deadline.")
    const contract=[join(arcade?"arcade":"order",1,value("deadline"),value("budget"),value("par"),value("pace"))]
    if(!arcade) contract.push("allow "+checked("bins").join(" "))
    const guards=checked("guards")
    for(const row of $("rules").children) {
        const input=name=>row.querySelector("[name="+name+"]").value
        if(guards.includes(input("channel"))) return fail("S"+input("channel")+" cannot be both a guard and a goal.")
        const hold=input("clause")==="2"
        if(hold&&Number(input("amount"))>value("deadline")) return fail("The hold must fit within the deadline.")
        contract.push(join(hold?"hold":"trip",Number(input("channel")),Number(input("amount"))))
    }
    for(const id of guards) contract.push(join("avoid",Number(id)))
    const source=[ui.source.trimEnd(),...contract,arcade?"play 1 0":"build",""].join("\n")
    if(arcade) {
        const built=readGame(source)
        if(built.error) return fail(built.error)
        $("author").close("loaded")
        openDialog("arcade")
        return loadCabinet(built,{title:$("orderName").value.trim()||"My game"})
    }
    const result=openDesign({name:$("orderName").value,source},{remember:true,focus:true})
    if(result.error) return fail(result.error)
    $("author").close("loaded")
    $("bench").focus()
    notice("Order ready. Save a blank copy with Plan before building a solution.")
}
function bindAuthor() {
    $("authorJob").onclick=()=>startAuthor(false)
    $("addRule").onclick=addRequirement
    $("authorForm").onsubmit=authorOrder
    $("authorForm").oninput=()=>{ $("authorError").textContent="" }
}
