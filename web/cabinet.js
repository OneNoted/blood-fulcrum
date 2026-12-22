const seconds=ticks=>(ticks/120).toFixed(2)
const cabinetColors={active:"#75ffcf",future:"#ffe3a0",done:"#81c1ae",guard:"#ff826c",aux:"#b4cad3"}
function marker(card,id) {
    if(card[39+id]) return {color:cabinetColors.guard,text:"!",type:"guard"}
    let found=-1
    for(let i=0;i<card[6];i++) if(card[16+3*i]===id) {
        found=i
        if(i>=card[114]) break
    }
    const type=found<0?"aux":found<card[114]?"done":found===card[114]?"active":"future"
    return {type,color:cabinetColors[type],text:type==="aux"?"":type==="done"?"✓":String(found+1)}
}
function drawDisplay(c,v,mini) {
    const {width:w,height:h}=v
    const light=c.createRadialGradient(w*.52,h*.46,0,w*.5,h*.48,Math.hypot(w,h)*.6)
    light.addColorStop(0,"#234f52")
    light.addColorStop(1,"#112c34")
    c.fillStyle=light
    c.fillRect(0,0,w,h)
    const pitch=mini?12:26
    c.fillStyle="#86c8bc35"
    for(let x=w/2%pitch;x<w;x+=pitch) for(let y=h/2%pitch;y<h;y+=pitch) {
        c.fillRect(Math.floor(x),Math.floor(y),mini?1:1.6,mini?1:1.6)
    }
    if(mini) return
    for(let x=w/2%16;x<w;x+=16) {
        const height=Math.round((x-w/2)/16)%4===0?8:4
        line(c,x,0,x,height,"#abd7c85e")
        line(c,x,h,x,h-height,"#abd7c85e")
    }
    for(let y=h/2%16;y<h;y+=16) {
        line(c,0,y,5,y,"#abd7c85e")
        line(c,w,y,w-5,y,"#abd7c85e")
    }
}
function drawGates(c,v,f,card,front,mini) {
    for(let id=1;id<=f[5232];id++) {
        const k=sensorAt(id),kind=f[k]
        if(kind>3) continue
        const {color,text,type}=marker(card,id)
        const a=px(v,f[k+2],f[k+3]),b=px(v,f[k+4],f[k+5])
        const glow=type==="active"||type==="guard"&&card[116]===id
        const width=f[k+4]*v.scale,height=f[k+5]*v.scale
        const zone=kind===1?rect(a.x-width/2,a.y-height/2,width,height,Math.min(4,width/3,height/3)):null
        if(!front) {
            if(zone) stylePath(c,zone,color+(f[k+7]?"55":"24"))
            else if(kind===2) line(c,a.x,a.y,b.x,b.y,color+"20",mini?4:9)
            continue
        }
        let label
        c.save()
        if(glow&&!mini) {
            c.shadowColor=color
            c.shadowBlur=6
        }
        c.setLineDash(type==="done"?[2,5]:mini?[3,2]:[7,4])
        const weight=mini?1.2:glow?2.5:1.7
        if(zone) {
            stylePath(c,zone,null,color,weight)
            label={x:a.x,y:a.y-height/2}
        }
        if(kind===2) {
            line(c,a.x,a.y,b.x,b.y,color,weight)
            label=a.y<=b.y?a:b
        }
        c.setLineDash([])
        if(zone) {
            for(const x of [-1,1]) for(const y of [-1,1]) {
                const u=a.x+x*width/2,v=a.y+y*height/2
                line(c,u,v,u-x*Math.min(9,width*.4),v,color,weight*1.6)
                line(c,u,v,u,v-y*Math.min(9,height*.4),color,weight*1.6)
            }
        }
        if(kind===2) {
            for(const p of [a,b]) ring(c,p.x,p.y,mini?1.8:3.5,color,"#173333",1)
            if(!mini&&f[k+6]&&type!=="guard") {
                const t=Math.atan2(b.y-a.y,b.x-a.x)
                const x=(a.x+b.x)*.5,y=(a.y+b.y)*.5,d=-f[k+6]
                c.translate(x,y)
                c.rotate(t+(d===1?Math.PI/2:-Math.PI/2))
                line(c,6,-5,12,0,color,2)
                line(c,12,0,6,5,color,2)
            }
        }
        if(kind===3) label=sensorPosition(f,v,id)
        c.restore()
        if(!mini&&label&&text) {
            const r=v.width<430?9:11
            const x=clamp(label.x,r+5,v.width-r-5)
            let y=label.y-r-8
            if(y<r+6) y=label.y+r+8
            y=clamp(y,r+4,v.height-r-4)
            if(type==="guard") stylePath(c,rect(x-r,y-r,2*r,2*r,3),"#511f1c",color,1.7)
            else ring(c,x,y,r,glow?color:"#132f35",color,1.6)
            c.fillStyle=glow&&type!=="guard"?"#133332":color
            c.font="bold "+(r+2)+"px ui-monospace,monospace"
            c.textAlign="center"
            c.textBaseline="middle"
            c.fillText(text,x,y+.5)
        }
    }
}
function drawExhaust(c,v,f) {
    for(let i=1;i<=f[5233];i++) {
        const k=relayAt(i),pulse=f[k]===3
        if(f[k]===1||!(pulse?f[k+11]>0&&f[1]-f[k+10]<16:f[k+9])) continue
        const b=bodyAt(f[k+2]),a=f[b+2],x=f[k+5],y=f[k+6]
        const base=px(v,f[b]+x*Math.cos(a)-y*Math.sin(a),f[b+1]+x*Math.sin(a)+y*Math.cos(a))
        const size=clamp(v.scale*.65,12,54)*(1+Math.cos(.8*f[1])*.16)
        c.save()
        c.translate(base.x,base.y)
        c.rotate(Math.atan2(f[k+8],-f[k+7]))
        const tail=pulse?size*(1+(f[1]-f[k+10])/10):size
        const p=new Path2D()
        p.moveTo(0,-size*.18)
        p.lineTo(tail*1.66,0)
        p.lineTo(0,size*.18)
        p.closePath()
        stylePath(c,p,gradient(c,0,0,tail*1.66,0,"#ffeab3","#fd9749","#ff684000"))
        line(c,0,0,tail*.94,0,"#fff9c7",size*.07)
        c.restore()
    }
}
function paintCabinet(canvas,built,f,card,mini=false) {
    const width=mini?246:canvas.clientWidth,height=mini?126:canvas.clientHeight
    if(width<1||height<1) return
    const c=brush(canvas,width,height,mini?1.5:undefined)
    if(!built.view||built.view.width!==width||built.view.height!==height) {
        built.view=camera(built.start,width,height,mini?.84:.77)
    }
    const v=built.view
    drawDisplay(c,v,mini)
    drawGates(c,v,f,card,false,mini)
    if(!mini) {
        for(let i=0;i<built.path.length;i++) {
            const row=built.path[i]
            for(let j=0;j<row.length;j+=8) {
                if(!row[j+6]) continue
                const p=px(v,row[j],row[j+1])
                ring(c,p.x,p.y,1+i*.11,"#f7d58d80")
            }
        }
        drawExhaust(c,v,f)
    }
    drawAssembly(c,f,v,built.rims,!mini,false)
    drawGates(c,v,f,card,true,mini)
}
function goalLabel(i) {
    const index=16+i*3,id=round[index],hold=round[index+1],amount=round[index+2]
    const s=sensorAt(id),kind=cabinetState[s]
    const name=kind===5?directions[cabinetState[s+2]]:sensorNames[kind]+" S"+id
    const target=hold?"Hold "+seconds(amount)+" s":"Trip"+(amount===1?"":" × "+amount)
    return {id,hold,amount,name,target}
}
function showStages() {
    const key=round[114]+"-"+round.subarray(120).join("/")
    if(game.stageKey===key) return
    game.stageKey=key
    const rows=[]
    for(let i=0;i<round[6];i++) {
        const {name,target}=goalLabel(i),passed=i<round[114]
        const label=passed?seconds(round[120+i])+" s":target
        rows.push(`<div class="${passed?"passed":i===round[114]?"current":""}"><b>${passed?"✓":i+1}</b><span>${name}</span><small>${label}</small></div>`)
    }
    const red=[]
    for(let i=1;i<=round[12];i++) if(round[39+i]) {
        const k=sensorAt(i)
        red.push(cabinetState[k]===5?directions[cabinetState[k+2]]:"S"+i)
    }
    if(red.length) rows.push(`<div class="guards"><b>!</b><span>Avoid ${red.join(" · ")}</span></div>`)
    $("stages").innerHTML=rows.join("")
}
function roundStatus() {
    const end=round[112]
    if(end===1) return game.record?"Personal best":"Cleared"
    if(end===2) return "Guard S"+round[116]+" tripped"
    if(end===3) return "Time ran out"
    if(end===4) return "Overloaded"
    if(end===7) return "Press limit"
    if(game.review) return game.play?"Replaying":"Review"
    if(!round[113]&&!game.play) return "Ready"
    return game.play?"Live":"Paused"
}
function updateDashboard() {
    const end=round[112],won=end===1,tick=round[113],review=game.review
    const status=roundStatus(),accent=won?"won":end?"lost":review?"watching":""
    $("meters").classList.toggle("urgent",!end&&round[1]-tick<=120)
    $("gameClock").textContent=seconds(round[1]-tick)+" s"
    $("gameCost").textContent=round[5]+" / "+round[2]
    $("gameBest").textContent=game.best?game.best.score+" pts":"—"
    $("gameTick").textContent=tick+" t"
    $("scrub").max=game.history.length
    $("scrub").value=tick
    $("scrub").disabled=!game.history.length
    $("gameBack").disabled=!tick
    $("gameStep").disabled=!!end
    $("saveRun").disabled=$("watchRun").disabled=!game.history.length
    $("watchBest").disabled=!game.best
    $("takeOver").hidden=!review||!!end
    const button=end?"Retry":game.play?"Pause":review?"Watch":tick?"Resume":"Start"
    if(button!==$("gamePlay").textContent) $("gamePlay").innerHTML=icon(game.play?"pause":"play")+"<span>"+button+"</span>"
    const announcement=end?status+(won?" · "+round[118]+" pts":""):review?status:game.play?"":status
    if($("announcer").textContent!==announcement) $("announcer").textContent=announcement
    $("announcer").className=accent
    $("gameStatus").textContent=status
    $("playSummary").className=accent
    const score=won?round[118]+" pts "+stars(round[117]):end?"Retry or rewind":review?"Recorded controls":"Goal "+(round[114]+1)+" / "+round[6]
    if($("achievement").dataset.label!==score) {
        $("achievement").innerHTML=score
        $("achievement").dataset.label=score
    }
    $("liveGoal").hidden=!!end
    if(!end) {
        const {amount,name,hold,target}=goalLabel(round[114])
        const progress=hold?seconds(round[115])+" / "+seconds(amount)+" s":amount>1?round[115]+" / "+amount:target
        $("liveGoal").querySelector("b").textContent=round[114]+1
        $("liveGoal").querySelector("span").textContent=name+" · "+progress
        $("liveGoal").style.setProperty("--progress",100*round[115]/amount+"%")
    }
    showStages()
    lightPad(gamePad,game.review?round[15]:heldMask(gamePad))
}
function drawRound() {
    game.dirty=false
    updateDashboard()
    paintCabinet($("screen"),game,cabinetState,round)
}
