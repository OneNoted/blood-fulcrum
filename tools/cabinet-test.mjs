import { strict as assert } from "node:assert"
import { readFileSync, writeFileSync } from "node:fs"
import { join,resolve } from "node:path"
import { inGame } from "./browser.mjs"
import { gestures } from "./gestures.mjs"
import { json } from "./engine.mjs"

const files=["press","tram","swing","twins","hopper","dock","vault","balance"]
const keys=["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"]
const codes=[37,39,38,40]
const readFile=path=>readFileSync(path,"utf8")
const slug=text=>text.toLowerCase().replaceAll(" ","-")
const sizes=[[1440,900],[1200,700],[970,660],[860,650],[768,1024],[655,430],[640,640],[393,852],[360,740],[320,568]]
let comparisons=0,poses=0

await inGame(async app=>{
    const {command,evaluate,key,navigate,folder}=app
    const {read,value,pulse,ticks,view,press,tool,put,point,draw,tap,current,plan,startDownloads,download,saveShot}=gestures(app)
    const gameTick=async()=>parseInt(await read("#gameTick"))
    const advance=async count=>{await ticks(count*1000/120)}
    const keypress=(key,code,down)=>command("Input.dispatchKeyEvent",{type:down?"rawKeyDown":"keyUp",key,windowsVirtualKeyCode:code})
    const level=async(mask,was,wasd=false)=>{
        for(let i=0;i<4;i++) if((mask^was)&(1<<i)) {
            const letter="adws"[i]
            await keypress(wasd?letter:keys[i],wasd?letter.toUpperCase().charCodeAt(0):codes[i],!!(mask&(1<<i)))
        }
    }
    const pad=n=>'#gamePads [data-pad="'+n+'"]'
    const mouse=async(n,down)=>{
        const p=await point(pad(n))
        await command("Input.dispatchMouseEvent",{type:down?"mousePressed":"mouseReleased",...p,button:"left",buttons:down?1:0,clickCount:1})
    }
    const open=key=>press("[data-game="+key+"]")
    const openFile=async(path,error=false)=>{
        const {root}=await command("DOM.getDocument")
        const {nodeId}=await command("DOM.querySelector",{nodeId:root.nodeId,selector:"#gameFile"})
        await command("DOM.setFileInputFiles",{nodeId,files:[resolve(path)]})
        for(let i=0;i<50;i++) {
            if(await evaluate(error?"!document.querySelector('#arcadeMessage').hidden":"!document.querySelector('#cabinet').hidden")) return
            await new Promise(resolve=>setTimeout(resolve,10))
        }
        throw Error("File not loaded · "+await read("#arcadeMessage"))
    }
    await pulse()
    await startDownloads()
    const original=await plan()
    await press("#reset")
    await press("#play")
    await advance(120)
    await key("y")
    await pulse()
    assert.equal(await current(),120)
    assert.equal(await read("#arcadeTotal"),"0 / 24")
    assert.equal(await evaluate("document.querySelectorAll('[data-game]').length"),8)
    await saveShot("arcade")
    for(const id of files) {
        const path="games/"+id+".fga",controls="games/runs/"+id+".keys"
        const blank=readFile(path),tape=readFile(controls)
        const expected=json("arcade",path,controls,"--json")
        const [[,duration],...events]=tape.trim().split("\n").map(row=>row.split(" ").slice(1).map(Number))
        await open(id)
        const name=slug(await read("#arcadeTitle"))
        await press("#gamePlay")
        let time=0,held=0
        for(const [at,mask] of events) {
            await advance(at-1-time)
            time=at-1
            assert.equal(await gameTick(),time,id)
            if(id==="press") await mouse(4,!!mask)
            else await level(mask,held,id==="balance")
            held=mask
            poses++
        }
        await advance(duration+12-time)
        await level(0,held,id==="balance")
        assert.equal(await gameTick(),duration,id+" · "+await read("#gameStatus"))
        assert.equal(await read("#gameStatus"),"Personal best",id)
        assert.equal(await read("#gameBest"),expected.trial.score+" pts")
        assert.equal(await evaluate("document.querySelectorAll('#achievement .won').length"),3)
        assert.equal(await evaluate("document.querySelectorAll('#stages .passed').length"),expected.stages)
        assert.equal(await read("#arcadeMessage"),"")
        if(id==="press"||id==="balance") await saveShot("won-"+id)
        await press("#saveRun")
        const file=name+"-run.fga",take=await download(file)
        assert.equal(take,blank.replace("play 1 0\n",tape),id)
        assert.deepEqual(json("referee",path,join(folder,file),"--json"),expected)
        comparisons++
        await press("#gameReset")
        await press("#gamePlay")
        await advance(expected.deadline)
        assert.match(await read("#gameStatus"),/Guard|Time ran out/,id)
        await press("#watchBest")
        await advance(duration+4)
        assert.equal(await read("#gameStatus"),"Cleared")
        assert.equal(await gameTick(),duration)
        await press("#toShelf")
    }
    assert.equal(await read("#arcadeTotal"),"24 / 24")
    await evaluate("void(window.arcadeClose=new Promise(done=>document.querySelector('#arcade').addEventListener('close',()=>done(true),{once:true})))")
    await press("#arcade [data-close]")
    await evaluate("window.arcadeClose")
    await pulse()
    assert.equal(await current(),120)
    await advance(24)
    assert.equal(await current(),144)
    await press("#play")
    assert.equal(await plan(),original)
    await navigate()
    await pulse()
    await press("#games")
    assert.equal(await read("#arcadeTotal"),"24 / 24")
    await open("tram")
    await press("#watchBest")
    await advance(230)
    await put("#scrub",120)
    assert.equal(await gameTick(),120)
    assert.equal(await read("#gameStatus"),"Review")
    await press("#gameBack")
    assert.equal(await gameTick(),119)
    await press("#gameStep")
    assert.equal(await gameTick(),120)
    await saveShot("review-tram")
    await press("#takeOver")
    await put("#pace",.25)
    await level(1,0)
    await advance(240)
    assert.equal(await gameTick(),180)
    await level(0,1)
    await advance(200)
    assert.equal(await read("#gameStatus"),"Cleared")
    assert.equal(await gameTick(),219)
    await press("#watchRun")
    await advance(80)
    await press("#gamePlay")
    await advance(200)
    assert.equal(await gameTick(),20)
    await key("r")
    await pulse()
    assert.equal(await gameTick(),0)
    await put("#pace",1)
    await press("#gamePlay")
    for(let i=0;i<6;i++) {
        await level(3,0)
        await advance(1)
        await level(0,3)
        await advance(1)
    }
    assert.equal(await read("#gameStatus"),"Press limit")
    assert.equal(await gameTick(),11)
    await press("#toShelf")
    await open("dock")
    for(const [width,height] of sizes) {
        await view(width,height)
        const fits=await evaluate(`(()=>{
            const node=selector=>document.querySelector(selector)
            const visible=n=>{
                const r=n.getBoundingClientRect()
                return r.left>=0&&r.right<=innerWidth+.01&&r.width>0&&r.bottom<=innerHeight+.01
            }
            const controls=[...document.querySelectorAll("#deck button,#deck select,#recorder button,#scrub,#screen")]
            const area=node("#screen").getBoundingClientRect()
            return [controls.every(visible),area.height>140,node("#cabinet").scrollWidth<=node("#cabinet").clientWidth,
                node("#deck").scrollWidth<=node("#deck").clientWidth,node("#playbook").scrollWidth<=node("#playbook").clientWidth]
        })()`)
        assert(fits.every(Boolean),width+" × "+height+" · "+fits)
        if([655,393,320].includes(width)) await saveShot("air-lock-"+width)
    }
    await view(393,852)
    await command("Emulation.setTouchEmulationEnabled",{enabled:true,maxTouchPoints:5})
    for(const group of [[2,3],[4],[1]]) {
        const pts=await Promise.all(group.map(i=>point(pad(i))))
        await tap("touchStart",pts)
        await advance(60)
        await tap("touchEnd",[])
    }
    await advance(60)
    assert.equal(await gameTick(),235)
    assert.equal(await read("#gameStatus"),"Cleared")
    await command("Emulation.setTouchEmulationEnabled",{enabled:false})
    await saveShot("touch-win")
    await view(1440,900)
    await press("#editGame")
    assert.equal(await plan(),readFile("games/dock.fga").split("arcade ")[0])
    await press("#undo")
    assert.equal(await plan(),original)
    await press("#games")
    const bad=join(folder,"broken.fga")
    writeFileSync(bad,readFile("games/dock.fga").replace("play 1 0","play 1 1\nkeys 2 4"))
    await openFile(bad,true)
    assert.match(await read("#arcadeMessage"),/button levels/)
    await openFile(join(folder,"last-tram-run.fga"))
    assert.equal(await read("#gameStatus"),"Review")
    await press("#gamePlay")
    await advance(219)
    assert.equal(await read("#gameStatus"),"Cleared")
    await press("#arcade [data-close]")
    await press("#new")
    const op=action=>press("[data-op="+action+"]")
    const wire=(name,v)=>put("#wiring [name="+name+"]",v)
    await op("zero")
    await draw("box",-.5,.5,.5,-.5)
    await tool("wire")
    await op("button")
    await put("#fields select[name=a]",2)
    await press("#submit")
    await op("wire")
    await wire("actuator",3)
    await wire("c",3)
    await wire("d",0)
    await press("#wiring button[type=submit]")
    await tool("wire")
    await op("beam")
    await draw(null,2,-1,2,1)
    await saveShot("button-build")
    assert.match(await plan(),/button 1\neditbutton 1 2\nkick 1 1 1 0 0 0 3 0\nbeam /)
    await key("2")
    await advance(132)
    await press("#play")
    assert.equal(await read("[data-reading=trips]"),"1")
    await press("#reset")
    await press("#circuit")
    await op("newGame")
    await put("#orderName","Relay sprint")
    await put("#terms input[name=deadline]",300)
    await put("#terms input[name=pace]",180)
    await put("#terms input[name=budget]",1)
    await put("#terms input[name=par]",1)
    await put("#rules [name=channel]",2)
    await press("#guards input[value='2']")
    await press("#authorForm button[type=submit]")
    assert.match(await read("#authorError"),/guard and a goal/)
    await press("#guards input[value='2']")
    await saveShot("game-author")
    await press("#authorForm button[type=submit]")
    assert.equal(await read("#arcadeTitle"),"Relay sprint")
    await press("#saveGame")
    assert.match(await download("relay-sprint.fga"),/arcade 1 300 1 1 180\ntrip 2 1\nplay 1 0\n$/)
    await press(pad(2))
    await advance(180)
    assert.equal(await read("#gameStatus"),"Personal best")
    await press("#saveRun")
    await download("relay-sprint-run.fga")
    const result=json("referee",join(folder,"relay-sprint.fga"),join(folder,"relay-sprint-run.fga"),"--json")
    assert.equal(result.trial.stars,3)
    assert.equal(result.trial.tick,121)
    await press("#toShelf")
    await openFile(join(folder,"relay-sprint-run.fga"))
    await press("#gamePlay")
    await advance(180)
    assert.equal(await read("#gameStatus"),"Cleared")
    assert.equal(await gameTick(),121)
}, {manualClock:true})
console.log(`${comparisons} arcade wins and idle losses, ${poses} input changes, ${sizes.length} layouts, touch chords, branching, saved bests and file exchange verified. Built and refereed a new game from an empty bench.`)
