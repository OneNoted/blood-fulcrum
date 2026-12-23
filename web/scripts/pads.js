const directions=["","Left","Right","Up","Down"]
const arrows=["","←","→","↑","↓"]
const bitFor=key=>1<<(key-1)
const makePad=id=>({id,connected:0,held:new Map(),pending:0,shown:-1})
const benchPad=makePad("benchPads"),gamePad=makePad("gamePads")

function buttonMask(f) {
    let mask=0
    for(let i=1;i<=f[5232];i++) {
        const k=sensorAt(i)
        if(f[k]===5) mask|=bitFor(f[k+2])
    }
    return mask
}
function heldMask(pad) {
    let mask=0
    for(const bit of pad.held.values()) mask|=bit
    return mask
}
function readPad(pad) {
    const mask=heldMask(pad)|pad.pending
    pad.pending=0
    return mask
}
function lightPad(pad,mask=heldMask(pad)) {
    if(pad.shown===mask) return
    pad.shown=mask
    for(const node of $(pad.id).children) {
        node.setAttribute("aria-pressed",!!(mask&bitFor(+node.dataset.pad)))
    }
}
function clearPad(pad) {
    pad.held.clear()
    pad.pending=0
    lightPad(pad)
}
function pushButton(pad,key,source) {
    const bit=bitFor(key)
    if(!(bit&pad.connected)||pad.held.has(source)) return
    if(pad===gamePad) {
        if(!game||round[112]) return
        if(game.review) takeOver()
        if(!game.play) playRun(true)
    } else if(!ui.run) running(true)
    pad.held.set(source,bit)
    pad.pending|=bit
    lightPad(pad)
}
function liftButton(pad,source) {
    if(pad.held.delete(source)) lightPad(pad)
}
function buildPads(pad,mask,labels=[]) {
    const root=$(pad.id)
    clearPad(pad)
    pad.connected=mask
    root.hidden=!mask
    root.replaceChildren()
    const bench=pad===benchPad
    for(const key of [1,2,3,4]) {
        if(!(mask&bitFor(key))) continue
        const title=labels[key-1]||directions[key]
        const button=document.createElement("button")
        button.type="button"
        button.dataset.pad=key
        button.innerHTML=`<b>${arrows[key]}</b><span>${bench?key:title}</span>`
        button.setAttribute("aria-label",title+" · "+directions[key])
        button.setAttribute("aria-pressed","false")
        button.title=bench?"Hold "+key+" to press "+directions[key]:"Hold "+directions[key]+" or "+"ADWS"[key-1]
        button.oncontextmenu=event=>event.preventDefault()
        button.onpointerdown=event=>{
            if(event.button!==0) return
            event.preventDefault()
            button.setPointerCapture(event.pointerId)
            pushButton(pad,key,event.pointerId)
        }
        button.onpointerup=button.onlostpointercapture=button.onpointercancel=event=>liftButton(pad,event.pointerId)
        button.onclick=event=>{
            if(event.detail!==0) return
            pushButton(pad,key,"activate")
            liftButton(pad,"activate")
        }
        root.append(button)
    }
}
function bindPads() {
    const arrowKeys={arrowleft:1,arrowright:2,arrowup:3,arrowdown:4,a:1,d:2,w:3,s:4}
    document.addEventListener("keydown",event=>{
        if(event.ctrlKey||event.metaKey||event.altKey||$("soundDesk").open) return
        const key=event.key.toLowerCase(),playing=$("arcade").open&&game&&!$("cabinet").hidden
        if(!playing&&document.querySelector("dialog[open]")) return
        if(event.target.matches("input,textarea,select")&&(!playing||!["a","d","w","s","r"," "].includes(key))) return
        const pad=playing?gamePad:benchPad
        const number=playing?arrowKeys[key]:/^[1-4]$/.test(key)?Number(key):0
        if(number&&pad.connected&bitFor(number)) {
            event.preventDefault()
            if(!event.repeat) pushButton(pad,number,key)
        } else if(playing&&(key===" "||key==="r"||key==="."||key===",")) {
            if(key===" "&&event.target.matches("button:focus-visible")) return
            event.preventDefault()
            if(event.repeat) return
            if(key===" ") toggleRound()
            if(key==="r") restartRound()
            if(key===".") stepRound()
            if(key===",") seekTo(round[113]-1)
        }
    })
    document.addEventListener("keyup",event=>{
        for(const pad of [benchPad,gamePad]) liftButton(pad,event.key.toLowerCase())
    })
    const release=()=>{
        clearPad(benchPad)
        if(game) playRun(false)
        if(benchPad.connected&&ui.run) running(false)
    }
    window.addEventListener("blur",release)
    document.addEventListener("visibilitychange",()=>{ if(document.hidden) release() })
}
