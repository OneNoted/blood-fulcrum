function resize() {
    const width=$("bench").clientWidth,height=$("bench").clientHeight
    if(!width||!height) return
    if(ui.start&&(width!==view.width||height!==view.height)) {
        const scale=view.scale/view.fit
        view.width=width
        view.height=height
        view.fit=camera(ui.start,width,height,.82).scale
        view.scale=view.fit*scale
    } else {
        view.width=width
        view.height=height
    }
    ui.dirty=true
}
function paint() {
    ui.dirty=false
    drawBench()
    drawGraph()
    updateInspector()
    updateFlight()
    if(ui.order) updateAssignment()
    $("clock").querySelector("span").textContent=(state[1]/120).toFixed(2)+" s"
    $("previous").disabled=!ui.cursor
    $("reset").disabled=!state[1]&&!ui.run
}
function followLink(run) {
    for(const dialog of document.querySelectorAll("dialog[open]")) dialog.close("loaded")
    const link=new URLSearchParams(location.hash.slice(1))
    const ticket=docket.find(({key})=>key===link.get("order")),entry=lineup.find(({key})=>key===link.get("game"))
    if(link.has("plan")) {
        const {error}=openDesign({name:link.get("name")||"Shared machine",source:link.get("plan")},{remember:true,focus:true,run})
        if(error) notice(error)
        history.replaceState(null,"",location.href.split("#")[0])
    }
    if(ticket) issueOrder(ticket)
    if(entry||document.body.dataset.open==="arcade") openArcade()
    if(entry) loadCabinet(readGame(games[entry.key]),entry,personalBest(entry.key))
}
function boot() {
    icons()
    bindInspector()
    bindControls()
    bindGraph()
    bindFiles()
    bindJobs()
    bindShots()
    bindPads()
    bindArcade()
    bindAudio()
    resize()
    const draft=localDraft(), reduce=matchMedia("(prefers-reduced-motion: reduce)").matches
    const result=openDesign(draft||designOf(library[0][1][0]),{focus:true,preload:draft?0:432,run:!draft&&!reduce})
    if(result.error) throw Error(result.error)
    if(location.protocol==="file:") $("home").href=new URL("../",document.querySelector("link[rel=canonical]").href)
    followLink(!reduce)
    window.addEventListener("hashchange",()=>followLink(!reduce))
    new ResizeObserver(resize).observe($("board"))
    window.addEventListener("resize",resize)
    document.addEventListener("visibilitychange",()=>{ui.last=0})
    paint()
    document.body.dataset.ready="1"
    requestAnimationFrame(frame)
}
try { boot() }
catch(error) {
    $("failure").textContent="Fulcrum could not start · "+error.message
    $("failure").hidden=false
    throw error
}
