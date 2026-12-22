function sensorPosition(f,v,i) {
    const k=sensorAt(i),kind=f[k]
    if(kind===3) {
        const [a,b]=linkEnds(f,v,linkAt(f[k+1]))
        return {x:(a.x+b.x)/2,y:(a.y+b.y)/2}
    }
    if(kind===4) return null
    if(kind===2) return px(v,(f[k+2]+f[k+4])/2,(f[k+3]+f[k+5])/2)
    return px(v,f[k+2],f[k+3])
}
function drawSensors(c,f,v,detail,front) {
    const chosen=detail?ui.selection:machineSelection()
    const wired=chosen.kind==="relay"?f[relayAt(chosen.id)+1]:0
    for(let i=1;i<=f[5232];i++) {
        const k=sensorAt(i),kind=f[k],high=!!f[k+7],fresh=f[k+10]&&f[1]-f[k+10]<14
        const focus=chosen.kind==="sensor"&&chosen.id===i||wired===i
        const a=px(v,f[k+2],f[k+3]),b=px(v,f[k+4],f[k+5])
        const width=f[k+4]*v.scale,height=f[k+5]*v.scale
        const guide=detail&&ui.order?guideColor(i):null
        const color=guide||(high?"#007762":fresh?"#d95d21":"#774a8c")
        if(kind===4) continue
        if(!front) {
            if(kind!==1) continue
            const zone=rect(a.x-width/2,a.y-height/2,width,height,3)
            stylePath(c,zone,guide?guide+(high?"38":"19"):high?"#58bc942e":"#ac90cc24")
            continue
        }
        let label=null
        c.save()
        if(kind===2) {
            const axis=Math.atan2(b.y-a.y,b.x-a.x)
            const radius=detail?5.3:2.5
            line(c,a.x,a.y,b.x,b.y,"#f8f2df",detail?4:2)
            if(!high&&!fresh) c.setLineDash([6,3])
            line(c,a.x,a.y,b.x,b.y,color,focus?3:detail?2:1.2)
            c.setLineDash([])
            if(high||fresh) ring(c,a.x,a.y,radius*2.7,"#ff975349")
            ring(c,a.x,a.y,radius,color,ink,1.3)
            ring(c,a.x,a.y,radius*.37,paper)
            stylePath(c,rect(b.x-radius,b.y-radius,radius*2,radius*2,1.4),color,ink,1.2)
            if(f[k+6]&&detail) {
                const mid=sensorPosition(f,v,i),dir=-f[k+6]
                arrow(c,mid,{x:mid.x-dir*Math.sin(axis)*21,y:mid.y+dir*Math.cos(axis)*21},color,1.9)
            }
            label=a.y<=b.y?a:b
        } else if(kind===1) {
            c.setLineDash([6,4])
            stylePath(c,rect(a.x-width/2,a.y-height/2,width,height,3),null,color,focus?2.8:1.6)
            c.setLineDash([])
            for(const x of [-1,1]) for(const y of [-1,1]) {
                const p=a.x+x*width/2,q=a.y+y*height/2
                line(c,p,q,p-x*Math.min(9,width*.45),q,color,2.6)
                line(c,p,q,p,q-y*Math.min(9,height*.45),color,2.6)
            }
            label={x:a.x,y:a.y-height/2}
        } else if(kind===3) label=sensorPosition(f,v,i)
        if(label&&detail&&(focus||guide||ui.layers.labels)) {
            const w=30,x=clamp(label.x-w/2,4,v.width-w-4)
            let y=label.y-34
            const limit=ui.order&&v.width<900&&Math.abs(label.x-v.width/2)<150?88:55
            if(y<limit) y=label.y+18
            stylePath(c,rect(x,y,w,19,4),focus||guide?color:paper,color,1.4)
            c.font="bold 11px ui-monospace,monospace"
            c.fillStyle=focus||guide?paper:color
            c.textAlign="center"
            c.textBaseline="middle"
            c.fillText("S"+i,x+w/2,y+10)
        }
        c.restore()
    }
    if(!front||!detail) return
    for(let i=1;i<=f[5233];i++) {
        const k=relayAt(i),target=f[k+2]
        const selected=chosen.kind==="relay"&&chosen.id===i
        const active=!!f[k+9]||f[k]===3&&f[k+11]>0&&f[1]-f[k+10]<12
        if(!selected&&!active) continue
        const origin=sensorPosition(f,v,f[k+1])
        let end
        if(f[k]===1) end=linkEnds(f,v,linkAt(target))[1]
        else {
            const b=bodyAt(target),t=f[b+2],x=f[k+5],y=f[k+6]
            end=px(v,f[b]+x*Math.cos(t)-y*Math.sin(t),f[b+1]+x*Math.sin(t)+y*Math.cos(t))
        }
        if(origin&&selected) {
            c.save()
            c.setLineDash([4,5])
            line(c,origin.x,origin.y,end.x,end.y,active?"#0c8465":"#774a8c",2)
            c.restore()
        }
        if(f[k]===1) {
            if(selected) ring(c,end.x,end.y,22,null,active?"#0c8465":"#774a8c",2)
        } else {
            const size=clamp(v.scale*.5,19,52)/(Math.hypot(f[k+7],f[k+8])||1)
            arrow(c,end,{x:end.x+f[k+7]*size,y:end.y-f[k+8]*size},active?"#ed5f1c":"#774a8c",3)
            ring(c,end.x,end.y,4,paper,ink,1.3)
        }
    }
}
