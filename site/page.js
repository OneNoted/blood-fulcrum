const calm=matchMedia("(prefers-reduced-motion: reduce)").matches
const presets={
    feed:{plan:examples.feed,wait:432,at:4,shove:[-9,0],hint:"Drag this block"},
    turnstile:{plan:"fulcrum 1 16\n",wait:0,loop:1080,at:1,shove:[0,-14]},
    bridge:{plan:"fulcrum 1 11\n",wait:0,at:4,shove:[0,-9]},
    chain:{plan:"fulcrum 1 10\n",wait:0,at:5,shove:[5,0]},
    crank:{plan:examples["bell-crank"],wait:240,at:3,shove:[0,-9],fill:.64},
}
const benches=new Map()
const sight=new IntersectionObserver(entries=>{
    for(const {target,isIntersecting} of entries) benches.get(target).seen=isIntersecting
})
const shape=new ResizeObserver(entries=>{
    for(const {target} of entries) Object.assign(benches.get(target),{view:null,dirty:true})
})

function mount(canvas,parts) {
    const at=alloc(8*count)
    const bench={canvas,at,frame:new Float64Array(e.memory.buffer,at,count),run:false,carry:0,seen:false,dirty:true,view:null,pull:null,...parts}
    benches.set(canvas,bench)
    sight.observe(canvas)
    shape.observe(canvas)
    return bench
}
function place(bench,built) {
    Object.assign(bench,{built,view:null,pull:null,carry:0,dirty:true})
    bench.frame.set(built.start)
}
function simulate(bench,ticks) {
    const {at,pull}=bench
    const failed=pull?e.drag_ticks(at,count,ticks,pull.id,pull.lx,pull.ly,pull.end.x,pull.end.y):e.run_ticks(at,count,ticks)
    if(failed) place(bench,bench.built)
}
let before=0
function turn(now) {
    const elapsed=before?clamp((now-before)/1000,0,.1):0
    before=now
    for(const bench of benches.values()) {
        if(!bench.seen) continue
        if(bench.run) {
            bench.carry+=elapsed*120
            const ticks=Math.floor(bench.carry)
            bench.carry-=ticks
            if(ticks) {
                bench.step(bench,ticks)
                bench.dirty=true
            }
        }
        if(bench.dirty) {
            bench.dirty=false
            bench.draw(bench)
        }
    }
    requestAnimationFrame(turn)
}
function sheet(bench,top=0,padding=.86,largest=128) {
    const {clientWidth:width,clientHeight:height}=bench.canvas
    const room=camera(bench.built.start,width,height-top,padding)
    room.scale=room.fit=Math.min(room.scale,largest)
    const whole={...room,height,y:room.y+top/2/room.scale}
    return {room,whole,top}
}
function drawPull(c,{pull,frame,view}) {
    if(!pull) return
    const k=bodyAt(pull.id),t=frame[k+2]
    const from=px(view.whole,frame[k]+pull.lx*Math.cos(t)-pull.ly*Math.sin(t),frame[k+1]+pull.ly*Math.cos(t)+pull.lx*Math.sin(t))
    const to=px(view.whole,pull.end.x,pull.end.y)
    line(c,from.x,from.y,to.x,to.y,"#d3521a",2.4)
    ring(c,from.x,from.y,4,paper,ink,1.5)
    ring(c,to.x,to.y,4,paper,"#d3521a",1.8)
}
function grabbable(bench,grabbed=()=>{}) {
    const {canvas}=bench
    const spot=event=>{
        const box=canvas.getBoundingClientRect(),v=bench.view.whole
        return {x:(event.clientX-box.left-v.width/2)/v.scale+v.x,y:(v.height/2-event.clientY+box.top)/v.scale+v.y}
    }
    const reach=event=>{
        const end=spot(event),{id,lx,ly}=probeAt(end,0,bench.at)
        return id&&bench.frame[bodyAt(id)+6]?{id,lx,ly,end}:null
    }
    canvas.addEventListener("touchstart",event=>{ if(event.touches.length===1&&reach(event.touches[0])) event.preventDefault() },{passive:false})
    canvas.addEventListener("pointerdown",event=>{
        if(event.button) return
        bench.pull=reach(event)
        if(!bench.pull) return
        canvas.setPointerCapture(event.pointerId)
        canvas.style.cursor="grabbing"
        grabbed()
    })
    canvas.addEventListener("pointermove",event=>{
        if(bench.pull) bench.pull.end=spot(event)
        else canvas.style.cursor=reach(event)?"grab":"default"
    })
    for(const name of ["pointerup","pointercancel"]) canvas.addEventListener(name,()=>{
        bench.pull=null
        bench.dirty=true
        canvas.style.cursor="default"
    })
}
const link=(name,plan)=>"workshop/#"+new URLSearchParams({name,plan})

function openHero() {
    let chosen="feed",hinting=true
    const motorOf=frame=>{ for(let i=1;i<=frame[4];i++) if(frame[linkAt(i)+11]>0) return linkAt(i); return 0 }
    const hero=mount($("hero"),{
        step(bench,ticks) {
            simulate(bench,ticks)
            const {loop}=presets[chosen]
            if(loop&&bench.frame[1]>loop&&!bench.pull) reset()
        },
        draw(bench) {
            const {frame,built}=bench
            const c=brush(bench.canvas)
            const view=bench.view??=sheet(bench,$("pitch").offsetHeight,presets[chosen].fill)
            drawGrid(c,view.whole)
            drawAssembly(c,frame,view.whole,built.rims)
            c.save()
            c.translate(0,view.top)
            label(c,frame,view.room)
            c.restore()
            drawPull(c,bench)
        },
    })
    function label(c,frame,room) {
        Object.assign(view,room)
        callouts(c,frame,room)
        const {at,hint}=presets[chosen]
        if(!hinting||!hint) return
        const k=bodyAt(at),centre=px(room,frame[k],frame[k+1])
        flag(c,{x:centre.x,y:centre.y+.5*room.scale},centre.x,Math.min(room.height-20,centre.y+1.62*room.scale),hint,"#ef663c")
    }
    function tune() {
        const motor=motorOf(hero.frame)
        $("motor").hidden=!motor
        if(motor) hero.frame[motor+10]=Number($("speed").value)
        $("rate").textContent=Number($("speed").value).toFixed(1)+" rad/s"
    }
    function reset(wait=0) {
        place(hero,hero.built)
        if(wait) simulate(hero,wait)
        tune()
    }
    function run(on) {
        hero.run=on
        $("pause").textContent=on?"Pause":"Run"
    }
    function choose(key) {
        chosen=key
        const button=document.querySelector(`[data-machine=${key}]`),{plan,wait}=presets[key]
        for(const other of $("machines").children) other.setAttribute("aria-pressed",String(other===button))
        place(hero,assemble(plan))
        const motor=motorOf(hero.frame)
        if(motor) $("speed").value=hero.frame[motor+10]
        reset(wait)
        $("take").href=link(button.textContent,plan)
    }
    grabbable(hero,()=>{ hinting=false; run(true) })
    $("pause").onclick=()=>run(!hero.run)
    $("again").onclick=()=>{ reset(); run(true) }
    $("speed").oninput=()=>{ tune(); run(true) }
    $("shove").onclick=()=>{
        const {at,shove}=presets[chosen],k=bodyAt(at)
        e.bench_kick(hero.at,count,at,hero.frame[k],hero.frame[k+1],...shove)
        run(true)
    }
    $("machines").onclick=event=>{
        const key=event.target.dataset.machine
        if(key) { choose(key); run(true) }
    }
    choose("feed")
    run(!calm)
    hero.draw(hero)
    $("bar").hidden=false
}

function openParcel() {
    const stops=$("stops")
    const parcel=mount($("parcel"),{
        step(bench,ticks) {
            if(e.advance_order(bench.at,count,scorePtr,cardSize,ticks)||card[112]) finish(bench)
        },
        draw(bench) {
            const c=brush(bench.canvas)
            const {whole}=bench.view??=sheet(bench)
            drawGrid(c,whole)
            ui.order=bench
            drawAssembly(c,bench.frame,whole,bench.built.rims)
            ui.order=null
        },
    })
    function finish(bench) {
        bench.run=false
        const seconds=(card[113]/120).toFixed(2)+" s"
        const verdict=card[112]===1?`Delivered after ${seconds} for ${card[5]} credits: ${card[117]} of 3 stars.`:
            card[5]?`It bounced out of the zone. No delivery after ${seconds}.`:`It ran into the red line after ${seconds}.`
        $("verdict").textContent=verdict
        $("verdict").dataset.end=card[112]===1?1:2
    }
    function send(button) {
        for(const other of stops.children) other.setAttribute("aria-pressed",String(other===button))
        const built=assemble(orders.parcel.trimEnd()+"\n"+button.dataset.stop+"\n")
        place(parcel,built)
        card.set(built.order)
        $("verdict").textContent="On its way."
        delete $("verdict").dataset.end
        parcel.run=true
    }
    stops.onclick=event=>{ if(event.target.matches("button")) send(event.target) }
    send(stops.firstElementChild)
    if(calm) {
        parcel.run=false
        $("verdict").textContent="The carriage starts at 3 m/s."
    }
}

function openGames() {
    const text=new TextEncoder()
    let playing=null
    for(const canvas of document.querySelectorAll("[data-game]")) {
        const key=canvas.dataset.game,table=mount(canvas,{path:[],step,draw})
        const source=games[key].replace(/play 1 0\s*$/,runs[key])
        const {rims}=assemble(source.slice(0,source.search(/^arcade /m)))
        const bytes=text.encode(source)
        textBuffer.set(bytes)
        e.load_game(planStore,bytes.length,spareFrame,count,scratchScore,cardSize,tapePtr,tape.length,errors,3)
        Object.assign(table,{start:scratch.slice(),initial:intake.slice(),history:Array.from(tape.subarray(3,3+tape[0]))})
        table.built={start:table.start,rims}
        table.rims=rims
        table.frame.set(table.start)
        table.card=table.initial
        const door=canvas.closest("a")
        if(calm) continue
        door.addEventListener("pointerenter",event=>{ if(event.pointerType!=="touch") play(table) })
        door.addEventListener("focus",()=>play(table))
        door.addEventListener("pointerleave",()=>rest(table))
        door.addEventListener("blur",()=>rest(table))
    }
    function play(table) {
        if(playing===table) return
        if(playing) rest(playing)
        playing=table
        round.set(table.initial)
        table.card=round
        table.run=true
    }
    function rest(table) {
        if(playing===table) playing=null
        Object.assign(table,{run:false,path:[],card:table.initial,dirty:true})
        table.frame.set(table.start)
    }
    function step(table,ticks) {
        for(let i=0;i<ticks&&!round[112];i++) {
            const tick=round[113]
            if(e.advance_game(table.at,count,roundPtr,cardSize,table.history[tick]??0,1)) break
            if(tick%4===0) table.path.push(table.frame.slice(16,16+8*table.frame[2]))
            if(table.path.length>18) table.path.shift()
        }
        if(round[112]) table.run=false
    }
    function draw(table) {
        paintCabinet(table.canvas,table,table.frame,table.card,table.canvas.clientWidth<230)
    }
    $("hover").hidden=calm||!matchMedia("(hover: hover)").matches
}

function openPlan() {
    const words={
        fulcrum:"VERSION BASE",gravity:"X Y",flight:"ON",
        disc:"X Y RADIUS DENSITY BOUNCE GRIP",box:"X Y WIDTH HEIGHT DEGREES DENSITY BOUNCE GRIP",
        adddisc:"BODY X Y RADIUS DENSITY BOUNCE GRIP",addbox:"BODY X Y WIDTH HEIGHT DEGREES DENSITY BOUNCE GRIP",
        velocity:"BODY X Y SPIN",pin:"BODY BODY X Y",rod:"BODY BODY X Y X Y LENGTH",cable:"BODY BODY X Y X Y LENGTH",
        spring:"BODY BODY X Y X Y REST STIFFNESS DAMPING",gear:"BODY BODY RATIO",guide:"BODY BODY X Y ALONG-X ALONG-Y",drive:"JOINT SPEED TORQUE",
    }
    const source=$("source"),signature=$("signature"),original=source.value
    let fault=""
    const lever=mount($("lever"),{
        step:simulate,
        draw(bench) {
            const {frame,built}=bench
            const c=brush(bench.canvas)
            const {whole}=bench.view??=sheet(bench,0,.8)
            whole.scale=Math.min(whole.scale,bench.canvas.clientHeight/7)
            drawGrid(c,whole)
            drawAssembly(c,frame,whole,built.rims)
            drawPull(c,bench)
            tell(frame)
        },
    })
    function tell(frame) {
        const round=frame[partAt(1)+1],turned=Math.abs(frame[bodyAt(1)+2])*DEG
        const text=!frame[2]?"There is nothing on the sheet yet.":
            turned>=.05?`The ${round?"first disc":"beam"} has turned ${turned.toFixed(turned<10?1:0)}°.`:
            round?"The first disc has not turned.":"The beam is level."
        if($("tilt").textContent!==text) $("tilt").textContent=text
    }
    function explain() {
        signature.classList.toggle("wrong",!!fault)
        if(fault) { signature.textContent=fault; return }
        const at=source.selectionStart,start=source.value.lastIndexOf("\n",at-1)+1
        const row=source.value.slice(start).split("\n",1)[0],[verb]=row.trim().split(/\s+/)
        const nth=source.value.slice(start,at).trimStart().split(/\s+/).length-1
        signature.replaceChildren(verb||"An empty line is fine.")
        for(const [i,name] of (words[verb]||"").split(" ").entries()) {
            const node=document.createElement(i+1===nth?"b":"span")
            node.textContent=name
            signature.append(" ",node)
        }
    }
    function read() {
        const built=assemble(source.value)
        fault=built.error||""
        if(!fault) {
            place(lever,built)
            lever.run=true
            $("share").href=link("Lever",source.value)
        }
        explain()
    }
    source.oninput=read
    document.addEventListener("selectionchange",()=>{ if(document.activeElement===source) explain() })
    $("edits").onclick=event=>{
        const {from,to,add}=event.target.dataset
        if(!event.target.matches("button")) return
        const text=from?original.replace(from,to):add?original+add+"\n":original
        source.value=text
        const spot=text.indexOf(to||add||"box")
        source.setSelectionRange(spot,spot)
        read()
    }
    grabbable(lever,()=>{ lever.run=true })
    read()
    source.setSelectionRange(original.indexOf("box"),original.indexOf("box"))
    explain()
    lever.run=!calm
}

openHero()
openParcel()
openGames()
openPlan()
document.body.classList.add("live")
requestAnimationFrame(turn)
