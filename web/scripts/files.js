const library=[
    ["Drive trains",[
        ["Geared feed","feed","Twin gears and a spring-loaded carriage",1,{metric:6,id:4}],
        ["Crank press",14,"A slider driven directly by the crank",1,{metric:6,id:3}],
        ["Spring return","return","A reversed crank under load",1,{metric:14,id:5}],
        ["Bell crank","bell-crank","Counter-rotating compound arms",1],
        ["Line shaft","line-shaft","One reversing pair and a direct pair",1],
        ["Reduction gears",13,"A motor with a 2∶1 reduction",1],
        ["Motor brake",12,"A shaft with a limited drive",1],
        ["Eccentric",15,"A driven rotor with an offset mass",1],
    ]],
    ["Suspension",[
        ["Drawbridge","drawbridge","A rolling load above a counterweight",1],
        ["Steelyard","steelyard","An unequal pair in balance",1],
        ["Pendulum",7,"A bob on a two-metre rod",1],
        ["Tether",8,"A loose cable catches a wheel",1],
        ["Oscillator",9,"A damped spring in zero gravity",1],
        ["Hanging chain",10,"Five hinged links in series",1],
        ["Footbridge",11,"Seven planks under a moving load",1],
    ]],
    ["Free motion",[
        ["Turnstile",16,"A powered paddle and four drops",1],
        ["Projectile",1,"A spinning disc in free fall"],
        ["Exchange",2,"A collision between unequal masses"],
        ["Rebound",3,"A disc on a smooth surface"],
        ["Incline",4,"A wheel on a twenty-degree slope"],
        ["Tower",5,"The weight of a stack"],
        ["Break",6,"A loose triangular rack"],
    ]],
    ["Automation",[
        ["Shuttle","shuttle","Two beams and a reversing carriage",0,{metric:6,id:1}],
        ["Indexer","indexer","A timed step and a powered brake",1,{metric:12,id:1}],
        ["Cutout","cutout","A latched spring load switch",1,{metric:20,id:1}],
        ["Lane reader","reader","Count three lanes through two gates",0,{metric:22,id:1}],
    ]],
    ["High speed",[
        ["Bank shot","bank","Find a line through the right gate",0,{metric:6,id:1}],
        ["Peg board","peg","Land a disc in the centre pocket",0,{metric:7,id:1}],
        ["Carom","carom","Split six neighbours with one strike",0,{metric:10,id:1}],
        ["Echo","echo","Four hundred contacts every second",0,{metric:22,id:1}],
    ]],
    ["Controls",[
        ["Rail car","cart","Accelerate and brake with two jets",0,{metric:6,id:1}],
        ["Free flyer","vector","Mix four thrust directions",0,{metric:7,id:1}],
        ["Clutch","clutch","Hold the button to spin the hub",1,{metric:12,id:1}],
    ]],
    ["Sound",[
        ["Carillon","carillon","A five-note scale played in both directions",0,{metric:6,id:1}],
        ["Polybeat","polybeat","Three lanes strike in a 4∶3∶2 rhythm",0,{metric:6,id:2}],
        ["Four hammers","hammers","Tap 1 to 4 to lift a hammer through its beam",0,{metric:7,id:1}],
    ]],
]
function designOf(item) {
    const [name,index,,link,signal]=item
    return {name,source:typeof index==="number"?`fulcrum 1 ${index}\n`:examples[index],
        selection:["bank","peg","carom","echo"].includes(index)?selected("part",1):["shuttle","cutout","indexer","reader"].includes(index)?selected("sensor",1):link?selected("link",link):machineSelection(),signal}
}
function newMachine() {
    openDesign({name:"Untitled",source:"fulcrum 1 0\n"},{remember:true,focus:true})
    notice("Blank bench · Choose a disc or box to begin")
}
function showLibrary(group) {
    $("galleryTabs").innerHTML=library.map(([name],index)=>`<button aria-pressed="${group===index}" data-group="${index}">${name}</button>`).join("")
    const grid=$("libraryGrid")
    grid.replaceChildren()
    for(const entry of library[group][1]) {
        const doc=designOf(entry),item=document.createElement("button")
        const built=assemble(doc.source)
        if(built.error) throw Error(doc.name+" · "+built.error)
        item.innerHTML=`<canvas aria-hidden="true"></canvas><strong>${entry[0]}</strong><small>${entry[2]}</small>`
        const thumb=item.firstChild
        const c=brush(thumb,240,112,1.5)
        drawAssembly(c,built.start,camera(built.start,240,112,.82),built.rims,false)
        item.onclick=()=>{
            openDesign(doc,{remember:true,focus:true})
            $("gallery").close("loaded")
            $("bench").focus()
        }
        grid.append(item)
    }
    grid.scrollTop=0
}
function openDialog(id) {
    const dialog=$(id)
    const resume=ui.run
    clearPad(benchPad)
    running(false)
    dialog.returnValue=""
    dialog.onclose=()=>{ if(resume&&dialog.returnValue!=="loaded") running(true) }
    dialog.showModal()
}
function openPlan() {
    $("planName").value=ui.name
    $("source").value=ui.source
    fileLabels()
    $("error").textContent=ui.order?"Append construction below build. Changed terms make a custom order.":"Use metres and degrees. The plan begins at tick zero."
    $("error").classList.remove("warn")
    openDialog("editor")
}
function safeName(name) {
    return name.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"")||"machine"
}
function download(text,name,type) {
    const href=URL.createObjectURL(new Blob([text],{type}))
    const a=document.createElement("a")
    a.href=href
    a.download=name
    document.body.append(a)
    a.click()
    a.remove()
    setTimeout(()=>URL.revokeObjectURL(href),1500)
}
function message(text,error=false) {
    $("error").textContent=text
    $("error").classList.toggle("warn",error)
}
function planCandidate() {
    const text=$("source").value
    const built=assemble(text)
    if(!built.error) return {source:text,name:$("planName").value}
    message(built.error,true)
    if(built.row) {
        const lines=text.split("\n")
        const start=lines.slice(0,built.row-1).reduce((s,line)=>s+line.length+1,0)+built.column-1
        $("source").focus()
        $("source").setSelectionRange(start,start+(text.slice(start).match(/^\S+/)?.[0].length||1))
    }
}
function fileLabels() {
    const isOrder=orderText($("source").value)
    $("planTitle").textContent=isOrder?"Work order":"Machine plan"
    $("save").innerHTML=icon("download")+(isOrder?" Save .fjo":" Save .fcm")
}
async function loadFile(file) {
    if(!file) return
    if(file.size>65536) return message(errorTypes[8],true)
    try {
        const text=new TextDecoder("utf-8",{fatal:true}).decode(await file.arrayBuffer())
        $("source").value=text
        fileLabels()
        $("planName").value=file.name.replace(/\.(fcm|fjo|txt)$/i,"").slice(0,48)
        if(planCandidate()) message("Ready to load. Apply to switch machines.")
    } catch { message("Could not read the file as UTF-8.",true) }
}
function bindFiles() {
    $("galleryTabs").onclick=event=>{
        const target=event.target.closest("[data-group]")
        if(target) showLibrary(+target.dataset.group)
    }
    $("library").onclick=()=>{ if(ui.order) return openJobs(); openDialog("gallery"); showLibrary(0) }
    $("source").oninput=fileLabels
    $("new").onclick=newMachine
    $("help").onclick=()=>openDialog("manual")
    $("plans").onclick=openPlan
    $("import").onclick=()=>$("file").click()
    $("file").onchange=event=>{
        const file=event.target.files[0]
        event.target.value=""
        loadFile(file)
    }
    $("save").onclick=()=>{
        const doc=planCandidate()
        if(!doc) return
        download(doc.source,safeName(doc.name)+(orderText(doc.source)?".fjo":".fcm"),"text/plain")
        message("Plan file prepared. Apply to keep any edits on the bench.")
    }
    $("apply").onclick=()=>{
        const doc=planCandidate()
        if(!doc) return
        if(doc.source===ui.source) {
            doc.selection=ui.selection
            doc.signal=ui.signal
        }
        openDesign(doc,{remember:true,focus:true})
        $("editor").close("loaded")
        $("bench").focus()
    }
    $("copy").onclick=async()=>{
        const doc=planCandidate()
        if(!doc) return
        try {
            await navigator.clipboard.writeText(doc.source)
            message("Plan copied.")
        } catch {
            $("source").focus()
            $("source").select()
            message("Plan selected. Press Ctrl+C or ⌘C to copy.")
        }
    }
    for(const button of document.querySelectorAll("[data-close]")) button.onclick=()=>button.closest("dialog").close()
    const keys=[...tools.map(([,label,key])=>[key,label]),["← →","Previous / next"],["F","Fit drawing"],["Alt + drag","Pan"],["N","New machine"],["Ctrl + S","Plan editor"],["O","Work orders"],["Y","Arcade"],["1 to 4","Circuit buttons"],["Delete","Remove selected"],["Esc","Select tool"]]
    $("shortcuts").innerHTML=keys.map(([k,label])=>`<dt><kbd>${k}</kbd></dt><dd>${label}</dd>`).join("")
}
