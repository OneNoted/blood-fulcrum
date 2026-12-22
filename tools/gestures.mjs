import { strict as assert } from "node:assert"
import { readFileSync, existsSync, statSync } from "node:fs"
import { resolve } from "node:path"

export function gestures({command,evaluate,click,shot,size,folder}) {
    const read=selector=>evaluate(`document.querySelector(${JSON.stringify(selector)}).textContent.trim()`)
    const value=selector=>evaluate(`document.querySelector(${JSON.stringify(selector)}).value`)
    const pulse=(delta=0)=>evaluate("pulse("+delta+")")
    const ticks=async(ms)=>{
        await pulse()
        for(let i=0;i<ms;i+=100) await pulse(Math.min(100,ms-i))
    }
    const view=async(width,height)=>{
        await size(width,height)
        await evaluate("window.dispatchEvent(new Event('resize')); pulse()")
    }
    const press=async selector=>{ await click(selector); await pulse() }
    const tool=async id=>press('[data-tool="'+id+'"]')
    const put=async(selector,value)=>{
        await evaluate(`(() => {
            const node=document.querySelector(${JSON.stringify(selector)})
            node.value=${JSON.stringify(String(value))}
            node.dispatchEvent(new Event("input",{bubbles:true}))
            node.dispatchEvent(new Event("change",{bubbles:true}))
        })()`)
    }
    const saveShot=async name=>{ if(process.argv.includes("--shots")) await shot(name) }
    const point=(selector,fx=.5,fy=.5)=>evaluate(`(()=>{
        const r=document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect()
        return {x:r.x+r.width*${fx},y:r.y+r.height*${fy}}
    })()`)
    const blankPoint=(x,y)=>evaluate(`(()=>{
        const r=document.getElementById("bench").getBoundingClientRect()
        const scale=Math.min(200,.82*r.width/8,.82*r.height/6)
        return {x:r.x+r.width*.5+scale*${x},y:r.y+r.height*.5-scale*${y}}
    })()`)
    const mouse=(type,p,buttons=1)=>command("Input.dispatchMouseEvent",{type,...p,button:"left",buttons,clickCount:1})
    const drag=async(a,b=a,ms=0)=>{
        await mouse("mouseMoved",a,0)
        await mouse("mousePressed",a)
        if(a.x!==b.x||a.y!==b.y) {
            for(let i=1;i<=5;i++) {
                await mouse("mouseMoved",{x:a.x+(b.x-a.x)*i/5,y:a.y+(b.y-a.y)*i/5})
                if(ms) await ticks(ms/5)
            }
        }
        await mouse("mouseReleased",b,0)
        await pulse()
    }
    const draw=async(id,x1,y1,x2=x1,y2=y1)=>{
        if(id) await tool(id)
        await drag(await blankPoint(x1,y1),await blankPoint(x2,y2))
    }
    const tap=(type,points)=>command("Input.dispatchTouchEvent",{type,touchPoints:points.map(({x,y},id)=>({x,y,id}))})
    const current=()=>evaluate("Number(document.querySelector('#graph').getAttribute('aria-valuenow'))")
    const plan=async()=>{
        await press("#plans")
        const s=await value("#source")
        await press("#editor [data-close]")
        return s
    }
    const apply=async(text,name="Test machine")=>{
        await press("#plans")
        await put("#source",text)
        await put("#planName",name)
        await press("#apply")
        assert.equal(await evaluate("document.querySelector('#editor').open"),false)
    }
    const startDownloads=()=>command("Browser.setDownloadBehavior",{behavior:"allow",downloadPath:folder})
    const downloadBytes=async(name,size=0)=>{
        const path=resolve(folder,name)
        for(let i=0;i<150;i++) {
            if(existsSync(path)) {
                const length=statSync(path).size
                if(length>0&&(!size||length===size)) return readFileSync(path)
            }
            await new Promise(resolve=>setTimeout(resolve,10))
        }
        throw Error("Incomplete download "+name)
    }
    const download=async name=>(await downloadBytes(name)).toString("utf8")
    const openFile=async path=>{
        const {root}=await command("DOM.getDocument")
        const {nodeId}=await command("DOM.querySelector",{nodeId:root.nodeId,selector:"#file"})
        await command("DOM.setFileInputFiles",{nodeId,files:[resolve(path)]})
        for(let i=0;i<60;i++) {
            if((await read("#error")).includes("Ready")) return
            await new Promise(resolve=>setTimeout(resolve,12))
        }
        throw Error(await read("#error"))
    }
    return {read,value,pulse,ticks,view,press,tool,put,point,blankPoint,drag,draw,tap,current,plan,apply,startDownloads,download,downloadBytes,openFile,saveShot}
}
