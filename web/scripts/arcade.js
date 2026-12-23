const lineup=[
    ["press","Punch clock","Clutch","Hold Down to turn the crank. Release just after the slider crosses gate 1. Its brake must stop in the outlined bay.",[,,,"Drive"]],
    ["tram","Last tram","Inertia","Drive right to the middle gate. Brake with Left and coast to a stop inside the second target.",["Left","Right"]],
    ["swing","Bell tower","Pendulum","Give the bob a short pull to the left. Let it swing right, then back left. The outer gates are too far.",["Pull","Pull"]],
    ["twins","Double shift","Timing","Start both cars coasting. Tap Left to stop the top car in its bay. Tap Right for the lower car.",["Top","Bottom"]],
    ["hopper","Skipjack","Impulse","Choose Start to launch. Tap Up near the bottom of each arc to skip through all three gaps. A held key only fires once.",[,,"Boost"]],
    ["dock","Air lock","Four jets","Fly through the slot and stop in the square. Combine two arrows for diagonal thrust. Reverse early to slow down.",["Left","Right","Up","Down"]],
    ["vault","Spring vault","Resonance","Pull down, coast through the upper gate, then catch the return with upward thrust. Rest inside the centre target.",[,,"Lift","Press"]],
    ["balance","Tilting yard","Balance","Dip the right end to roll past both gates. Tilt left before the far gate, then level out to catch the disc on its return.",["Tilt","Tilt"]],
].map(([key,title,tag,brief,labels],index)=>({key,title,tag,brief,labels,index}))
const asBytes=text=>new TextEncoder().encode(text)
const fromBytes=bytes=>new TextDecoder().decode(bytes)
let game=null

function readGame(source) {
    const bytes=asBytes(source)
    if(bytes.length>textBuffer.length) return {error:errorTypes[8]}
    textBuffer.set(bytes)
    if(e.load_game(planStore,bytes.length,spareFrame,count,scratchScore,cardSize,tapePtr,tape.length,errors,3)) {
        const [row,column,code]=diagnostic
        return {error:`Line ${row}, column ${column} · ${errorTypes[code]||"Invalid game."}`}
    }
    const start=scratch.slice(),initial=intake.slice()
    const history=Array.from(tape.subarray(3,3+tape[0]))
    const design=fromBytes(bytes.subarray(0,initial[7]))
    const blank=fromBytes(bytes.subarray(0,initial[8]))+"play 1 0"+(initial[8]+9<=65536?"\n":"")
    const {rims,error}=assemble(design)
    if(error) return {error}
    return {start,initial,design,blank,history,rims}
}
function verifyRun(blank,source) {
    const rules=asBytes(blank),submission=asBytes(source)
    if(rules.length>65536||submission.length>65536) return
    template.set(rules)
    textBuffer.set(submission)
    if(e.referee(reference,rules.length,planStore,submission.length,scratchScore,cardSize,errors,3)) return
    return {source,stars:intake[117],score:intake[118],outcome:intake[112],tick:intake[113]}
}
function personalBest(key) {
    const source=recall("run."+key)
    if(typeof source!=="string"||source.length>65536) return
    const verified=verifyRun(games[key],source)
    if(verified?.outcome===1) return verified
}
function arcadeMessage(text="") {
    $("arcadeMessage").textContent=text
    $("arcadeMessage").hidden=!text
}
function encodeRun() {
    const bytes=asBytes(game.blank)
    template.set(bytes)
    tape.set(game.history)
    if(e.record_game(reference,bytes.length,tapePtr,game.history.length,planStore,textBuffer.length,errors,3)) {
        arcadeMessage(errorTypes[diagnostic[2]]||"Could not encode the run.")
        return
    }
    return fromBytes(textBuffer.subarray(0,diagnostic[0]))
}
function finishRun() {
    playRun(false)
    if(game.review||round[112]!==1) return
    const source=encodeRun()
    if(!source) return
    const {key}=game.entry,verified=verifyRun(key?games[key]:game.blank,source)
    if(verified?.outcome!==1||verified.tick!==round[113]||verified.score!==round[118]||verified.stars!==round[117]) {
        return arcadeMessage("The replay differed from the live result. The previous best is unchanged.")
    }
    const best=game.best
    if(!best||verified.stars>best.stars||verified.stars===best.stars&&verified.score>best.score) {
        game.best=verified
        game.record=true
        if(key) remember("run."+key,source)
    }
}
function openArcade() {
    openDialog("arcade")
    showShelf()
}
function showShelf() {
    stopAudio()
    $("gameAudio").hidden=true
    if(game) playRun(false)
    arcadeMessage()
    $("shelf").hidden=false
    $("cabinet").hidden=$("toShelf").hidden=true
    $("cabinetBadge").hidden=false
    $("arcadeTitle").textContent="Arcade"
    $("resumeGame").hidden=!game
    $("makeGame").disabled=!!ui.order
    $("makeGame").title=ui.order?"Return to the workshop first.":"Set goals for the current machine"
    const grid=$("cartridges")
    grid.replaceChildren()
    let total=0
    for(const entry of lineup) {
        const {key,index,title,tag}=entry,built=readGame(games[key])
        if(built.error) throw Error(title+" · "+built.error)
        const best=personalBest(key)
        total+=best?.stars||0
        const item=document.createElement("button")
        item.dataset.game=key
        item.innerHTML=`<div><span>${pair(index+1)} / ${tag}</span>${stars(best?.stars||0)}</div>
            <canvas aria-hidden="true"></canvas>
            <strong>${title}</strong><small>${best?best.score+" pts":entry.labels.map((v,i)=>v?arrows[i+1]:"").join("  ").trim()}</small>`
        const canvas=item.querySelector("canvas")
        paintCabinet(canvas,built,built.start,built.initial,true)
        item.onclick=()=>loadCabinet(built,entry,best)
        grid.append(item)
    }
    $("arcadeTotal").innerHTML=icon("star")+total+" / "+3*lineup.length
    grid.scrollTop=0
}
function loadCabinet(built,entry,best) {
    clearTrack(tableAudio)
    game={...built,entry,best,play:false,review:built.history.length>0,record:false,last:0,carry:0,path:[],dirty:true}
    cabinetState.set(game.start)
    round.set(game.initial)
    $("pace").value="1"
    buildPads(gamePad,round[14],entry.labels)
    showCabinet()
}
function showCabinet() {
    $("gameAudio").hidden=false
    arcadeMessage()
    $("shelf").hidden=$("cabinetBadge").hidden=true
    $("cabinet").hidden=$("toShelf").hidden=false
    const {entry}=game
    $("arcadeTitle").textContent=entry.title
    $("arcadeTotal").textContent=entry.key?"№ "+pair(entry.index+1):"Custom"
    $("briefing").textContent=entry.brief||"Activate the highlighted sensors in order. Never trip a red guard."
    $("nextGame").hidden=!entry.key
    $("editGame").disabled=!!ui.order
    $("editGame").title=ui.order?"Return to the workshop first.":"Open the starting machine in the editor. Undo restores the previous bench."
    $("parLine").innerHTML=icon("star")+" "+round[3]+(round[3]===1?" press":" presses")+" &nbsp; "+icon("star")+" "+seconds(round[4])+" s"
    $("playbook").scrollTop=0
    game.dirty=true
    drawRound()
    $("screen").focus({preventScroll:true})
}
function playRun(play) {
    if(!game) return
    game.play=play&&!round[112]
    game.last=0
    game.carry=0
    if(!game.play) clearPad(gamePad)
    game.dirty=true
}
function restartRound() {
    clearTrack(tableAudio)
    playRun(false)
    arcadeMessage()
    game.history=[]
    game.path=[]
    game.review=false
    game.record=false
    cabinetState.set(game.start)
    round.set(game.initial)
    $("screen").focus({preventScroll:true})
}
function toggleRound() {
    if(round[112]) restartRound()
    else playRun(!game.play)
}
function takeOver() {
    if(!game.review||round[112]) return
    game.history.length=round[113]
    game.review=false
    game.record=false
    game.dirty=true
}
function seekTo(tick) {
    stopAudio()
    playRun(false)
    const n=clamp(tick,0,game.history.length)
    const rules=asBytes(game.blank)
    template.set(rules)
    tape.set(game.history)
    if(e.seek_game(reference,rules.length,tapePtr,n,cabinetPtr,count,roundPtr,cardSize,errors,3)) {
        return arcadeMessage("Cannot replay those inputs. Retry to start a new run.")
    }
    game.path=[]
    game.review=round[113]<game.history.length
    game.record=false
    game.dirty=true
    drawRound()
}
function watchRun(history) {
    if(history) {
        clearTrack(tableAudio)
        game.history=history
    }
    seekTo(0)
    playRun(true)
    $("screen").focus({preventScroll:true})
}
function stepRound() {
    playRun(false)
    advanceRun(1)
}
function advanceRun(steps) {
    for(let i=0;i<steps&&!round[112];i++) {
        const tick=round[113],mask=game.review?game.history[tick]:readPad(gamePad)
        if(e.listen_game(cabinetPtr,count,roundPtr,cardSize,mask,pickupPtr,pickupSize)) {
            playRun(false)
            arcadeMessage("The simulation reached its load limit. Rewind or retry.")
            break
        }
        captureSound(tableAudio,round[113],!!round[112])
        if(!game.review) game.history.push(mask)
        if(round[113]%4===0) {
            game.path.push(cabinetState.slice(16,16+8*cabinetState[2]))
            if(game.path.length>18) game.path.shift()
        }
        if(round[112]) { finishRun(); break }
        if(game.review&&round[113]===game.history.length) {
            game.review=false
            playRun(false)
            break
        }
    }
    flushAudio(Number($("pace").value))
    game.dirty=true
}
function playFrame(now) {
    if(game.play&&!document.hidden) {
        const dt=game.last?clamp(now-game.last,0,100):0
        game.last=now
        game.carry+=dt*.12*Number($("pace").value)
        const steps=Math.floor(game.carry+1e-8)
        game.carry-=steps
        if(steps>0) advanceRun(steps)
    }
    if(game.dirty) drawRound()
}
async function importGame(file) {
    if(!file) return
    if(file.size>65536) return arcadeMessage(errorTypes[8])
    let source
    try { source=new TextDecoder("utf-8",{fatal:true}).decode(await file.arrayBuffer()) }
    catch { return arcadeMessage("Could not read the file as UTF-8.") }
    if(!$("arcade").open||$("shelf").hidden) return
    const built=readGame(source)
    if(built.error) return arcadeMessage(built.error)
    const title=file.name.replace(/\.(fga|txt)$/i,"").slice(0,48)
    loadCabinet(built,{title:title||"Imported game"})
}
function bindArcade() {
    $("games").onclick=openArcade
    $("arcade").addEventListener("close",()=>{ stopAudio(); if(game) playRun(false) })
    $("toShelf").onclick=showShelf
    $("resumeGame").onclick=showCabinet
    $("openGame").onclick=()=>$("gameFile").click()
    $("gameFile").onchange=event=>{
        const file=event.target.files[0]
        event.target.value=""
        importGame(file)
    }
    $("makeGame").onclick=()=>startAuthor(true)
    $("gameReset").onclick=restartRound
    $("gamePlay").onclick=toggleRound
    $("gameBack").onclick=()=>seekTo(round[113]-1)
    $("gameStep").onclick=stepRound
    $("scrub").oninput=event=>seekTo(+event.target.value)
    $("scrub").onpointerdown=()=>playRun(false)
    $("scrub").onchange=()=>$("screen").focus({preventScroll:true})
    $("pace").onchange=()=>$("screen").focus({preventScroll:true})
    $("watchRun").onclick=()=>watchRun()
    $("watchBest").onclick=()=>{
        if(!game.best) return
        const built=readGame(game.best.source)
        if(!built.error) watchRun(built.history)
    }
    $("takeOver").onclick=()=>{ takeOver(); playRun(false); $("screen").focus({preventScroll:true}) }
    $("saveRun").onclick=()=>{
        const source=encodeRun()
        if(source) download(source,safeName(game.entry.title)+"-run.fga","text/plain")
    }
    $("saveGame").onclick=()=>download(game.blank,safeName(game.entry.title)+".fga","text/plain")
    $("editGame").onclick=()=>{
        if(ui.order) return
        const result=openDesign({name:game.entry.title,source:game.design},{remember:true,focus:true})
        if(result.error) return arcadeMessage(result.error)
        $("arcade").close("loaded")
        $("bench").focus()
    }
    $("nextGame").onclick=()=>{
        const next=lineup[(game.entry.index+1)%lineup.length]
        loadCabinet(readGame(games[next.key]),next,personalBest(next.key))
    }
    const invalidate=()=>{ if(game) game.dirty=true }
    new ResizeObserver(invalidate).observe($("tube"))
    window.addEventListener("resize",invalidate)
}
