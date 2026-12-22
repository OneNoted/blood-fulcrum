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
function startAuthor() {
    if(ui.order) return
    $("jobBoard").close("loaded")
    if(!state[5232]) {
        showCircuit()
        notice("Add a sensor for the first goal, then choose Jobs and New order.")
        return
    }
    $("orderName").value=ui.name==="Untitled"?"New order":ui.name
    $("terms").innerHTML=group("Targets · 120 ticks per second",
        field("deadline","Deadline",600,"ticks",1,1,14400),field("budget","Budget",10,"cr",1,1,1000),
        field("pace","Time target",480,"ticks",1,1,14400),field("par","Cost target",8,"cr",1,0,1000))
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
    if(!checked("bins").length) return fail("Choose the available stock.")
    if(value("par")>value("budget")||value("pace")>value("deadline")) return fail("Keep both targets within the budget and deadline.")
    const contract=[join("order",1,value("deadline"),value("budget"),value("par"),value("pace")),"allow "+checked("bins").join(" ")]
    const guards=checked("guards")
    for(const row of $("rules").children) {
        const input=name=>row.querySelector("[name="+name+"]").value
        if(guards.includes(input("channel"))) return fail("S"+input("channel")+" cannot be both a guard and a goal.")
        const hold=input("clause")==="2"
        if(hold&&Number(input("amount"))>value("deadline")) return fail("The hold must fit within the deadline.")
        contract.push(join(hold?"hold":"trip",Number(input("channel")),Number(input("amount"))))
    }
    for(const id of guards) contract.push(join("avoid",Number(id)))
    const source=[ui.source.trimEnd(),...contract,"build",""].join("\n")
    const result=openDesign({name:$("orderName").value,source},{remember:true,focus:true})
    if(result.error) return fail(result.error)
    $("author").close("loaded")
    $("bench").focus()
    notice("Order ready. Save a blank copy with Plan before building a solution.")
}
function bindAuthor() {
    $("authorJob").onclick=startAuthor
    $("addRule").onclick=addRequirement
    $("authorForm").onsubmit=authorOrder
    $("authorForm").oninput=()=>{ $("authorError").textContent="" }
}
