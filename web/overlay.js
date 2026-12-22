function arrow(c,a,b,color,width=2) {
    const d=Math.hypot(b.x-a.x,b.y-a.y)
    if(d<1) return
    const ux=(b.x-a.x)/d,uy=(b.y-a.y)/d,r=clamp(d*.3,3,8)
    line(c,a.x,a.y,b.x,b.y,paper,width+1.5)
    line(c,a.x,a.y,b.x,b.y,color,width)
    for(const side of [-.5,.5]) line(c,b.x-r*(ux+side*uy),b.y-r*(uy-side*ux),b.x,b.y,color,width)
}
function drawMotion(c,f,v) {
    if(ui.layers.trails) {
        const part=selectedBody()
        const from=Math.max(0,ui.cursor-88)
        c.save()
        for(let id=1;id<=f[2];id++) {
            const b=bodyAt(id)
            if(!f[b+6]||(part&&id!==part)) continue
            for(let i=from;i<ui.cursor;i+=2) {
                const prev=ui.samples[i].frame
                const p=px(v,prev[b],prev[b+1])
                c.globalAlpha=.08+.67*(i-from)/(ui.cursor-from)
                ring(c,p.x,p.y,2.1,"#e45526")
            }
        }
        c.restore()
    }
    if(ui.layers.contacts) {
        for(let i=0;i<f[15];i++) {
            const k=2928+i*8,p=px(v,f[k+4],f[k+5])
            const length=clamp(15+f[k+6]*16,15,68)
            arrow(c,p,{x:p.x+length*f[k+2],y:p.y-length*f[k+3]},"#8d2963")
            ring(c,p.x,p.y,4,"#ca3b79",paper,1.3)
        }
    }
    if(ui.layers.velocity) for(let i=1;i<=f[2];i++) {
        const b=bodyAt(i)
        const p=px(v,f[b],f[b+1])
        const q=px(v,f[b]+f[b+3]*.28,f[b+1]+f[b+4]*.28)
        arrow(c,p,q,"#cf3b24",2.4)
    }
    if(ui.layers.forces) for(let i=1;i<=f[4];i++) {
        const k=linkAt(i), a=f[k+18],b=f[k+19]
        const d=Math.hypot(f[k+20],f[k+21])
        const scale=Math.min(.022,1.8/(d||1))
        arrow(c,px(v,a,b),px(v,a+f[k+20]*scale,b+f[k+21]*scale),"#713cc7")
    }
}
function highlight(c,f,v,sel,hover) {
    const shade=hover?"#0c8b7b":"#d44719"
    const size=hover?1.5:2
    const id=sel.id
    if(!id) return
    c.save()
    c.setLineDash(hover?[3,3]:[7,4])
    if(sel.kind==="part") {
        const k=partAt(id)
        const p=px(v,f[k+11],f[k+12])
        const w=f[k+2]*v.scale+5,h=f[k+3]*v.scale+5
        c.translate(p.x,p.y)
        c.rotate(-Math.atan2(f[k+14],f[k+13]))
        if(f[k+1]) ring(c,0,0,w+(ui.rims.get(id)?.pitch||0)*v.scale*.2,null,shade,size)
        else stylePath(c,rect(-w,-h,2*w,2*h,8),null,shade,size)
        if(!supplied(sel)&&!hover&&!state[1]&&!ui.run&&ui.tool==="select") {
            c.setLineDash([])
            line(c,0,-h,0,-h-24,shade,1.5)
            ring(c,0,-h-24,5.25,"#ff9755",ink,1.4)
            for(const sign of [-1,1]) {
                ring(c,sign*w,0,4.2,paper,shade,1.6)
                ring(c,0,sign*h,4.2,paper,shade,1.6)
            }
        }
    } else if(sel.kind==="link") {
        const k=linkAt(id),[a,b]=linkEnds(f,v,k)
        const r=f[k]===1?clamp(v.scale*(f[k+11]?.23:.145),3,f[k+11]?22:14)+5:10
        ring(c,b.x,b.y,r,null,shade,size)
        if(Math.hypot(a.x-b.x,a.y-b.y)>r*2) {
            ring(c,a.x,a.y,r,null,shade,size)
            line(c,a.x,a.y,b.x,b.y,shade,1.6)
        }
    }
    c.restore()
}
function flag(c,anchor,x,y,label,tint) {
    c.save()
    c.font="bold 11px ui-monospace,monospace"
    const w=c.measureText(label).width+29
    const left=clamp(x-w*.5,12,view.width-w-12)
    const dir=y<anchor.y?1:-1
    const corner=left+w*.5
    const from=y+dir*11
    line(c,corner,from,corner,from+dir*12,"#294741b0",1.3)
    line(c,corner,from+dir*12,anchor.x,anchor.y,"#294741b0",1.3)
    ring(c,anchor.x,anchor.y,2.8,paper,ink,1)
    stylePath(c,rect(left,y-11,w,22,4),"#faf7ed",ink,1.1)
    ring(c,left+11,y,3.5,tint)
    c.fillStyle=ink
    c.textAlign="left"
    c.textBaseline="middle"
    c.fillText(label,left+20,y+.5)
    c.restore()
    return left+w
}
function callouts(c,f,v) {
    if(!ui.layers.labels||v.width<370||v.height<305||v.scale<v.fit*.5||v.scale>v.fit*1.7) return
    const labels=[]
    const top=clamp(v.height*.5-2.03*v.scale,80,v.height*.4)
    const bottom=clamp(v.height*.5+2.03*v.scale,v.height*.6,v.height-74)
    for(let i=1;i<=f[4];i++) {
        const k=linkAt(i), [a,b]=linkEnds(f,v,k)
        if(f[k+11]>0) {
            labels.push({anchor:{x:b.x-.13*v.scale,y:b.y-.32*v.scale},x:b.x-.38*v.scale,y:top,text:"M"+i+"  "+numberLabel(f[k+25])+" rad/s",color:"#ec6331"})
        } else if(f[k]===6) {
            labels.push({anchor:{x:b.x,y:b.y+.42*v.scale},x:b.x+.3*v.scale,y:bottom,text:"GEAR  "+number(f[k+12])+"∶1",color:"#128976"})
        } else if(f[k]===5) {
            labels.push({anchor:{x:b.x,y:b.y-.33*v.scale},x:a.x-.5*v.scale,y:top,text:"X  "+numberLabel(f[k+18])+" m",color:"#437695"})
        } else if(f[k]===4&&v.width>620) {
            labels.push({anchor:{x:(a.x+b.x)*.5,y:(a.y+b.y)*.5+.15*v.scale},x:(a.x+b.x)*.5+.45*v.scale,y:bottom,text:"F  "+Math.hypot(f[k+20],f[k+21]).toFixed(1)+" N",color:"#bb7718"})
        }
    }
    let topEnd=0,bottomEnd=0
    for(const entry of labels.sort((a,b)=>a.x-b.x)) {
        const {x,y,anchor,text,color}=entry
        if(anchor.x<0||anchor.x>v.width||anchor.y<0||anchor.y>v.height||Math.abs(y-anchor.y)<36) continue
        if((y===top?topEnd:bottomEnd)>x-55) continue
        const end=flag(c,anchor,x,y,text,color)
        if(y===top) topEnd=end+8
        else bottomEnd=end+8
    }
}
function drawGesture(c) {
    const d=ui.drag
    if(!d) {
        if(ui.hover&&ui.tool!=="select"&&ui.tool!=="pan") {
            const p=px(view,ui.hover.x,ui.hover.y)
            ring(c,p.x,p.y,6,paper,"#e0572f",2)
            line(c,p.x-10,p.y,p.x+10,p.y,ink)
            line(c,p.x,p.y-10,p.x,p.y+10,ink)
        }
        return
    }
    if(d.type==="pan"||!d.end) return
    const a=px(view,d.start.x,d.start.y),b=px(view,d.end.x,d.end.y)
    c.save()
    c.setLineDash([6,3])
    const wash="#1e97802e",edge="#0a695c"
    if(d.type==="resize"||d.type==="rotate") {
        const k=partAt(ui.selection.id)
        const p=px(view,state[k+11],state[k+12])
        const w=d.width*view.scale*.5,h=d.height*view.scale*.5
        if(d.type==="rotate") {
            const id=state[k],i=bodyAt(id),origin=px(view,state[i],state[i+1])
            c.translate(origin.x,origin.y)
            c.rotate(-d.turn)
            c.translate(p.x-origin.x,p.y-origin.y)
        } else c.translate(p.x,p.y)
        c.rotate(-Math.atan2(state[k+14],state[k+13]))
        stylePath(c,state[k+1]?circle(0,0,w):rect(-w,-h,2*w,2*h,4),wash,edge,2)
        line(c,0,0,0,-h-24,edge,1.5)
    } else if(d.type==="zone") {
        stylePath(c,rect(Math.min(a.x,b.x),Math.min(a.y,b.y),Math.abs(a.x-b.x),Math.abs(a.y-b.y)),wash,edge,2)
    } else if(d.type==="disc") ring(c,a.x,a.y,Math.hypot(b.x-a.x,b.y-a.y),wash,edge,2)
    else if(d.type==="box"||d.type==="ground") {
        stylePath(c,rect(Math.min(a.x,b.x),Math.min(a.y,b.y),Math.abs(a.x-b.x),Math.abs(a.y-b.y),3),wash,edge,2)
    } else if(d.type==="move") {
        if(!d.moved) { c.restore(); return }
        const body=bodyAt(d.id)
        const delta=px(view,state[body]+d.end.x-d.start.x,state[body+1]+d.end.y-d.start.y)
        for(let i=1;i<=state[3];i++) {
            const k=partAt(i)
            if(state[k]!==d.id) continue
            c.save()
            const p=px(view,state[k+11],state[k+12])
            c.translate(p.x+b.x-a.x,p.y+b.y-a.y)
            c.rotate(-Math.atan2(state[k+14],state[k+13]))
            const w=state[k+2]*view.scale,h=state[k+3]*view.scale
            stylePath(c,state[k+1]?circle(0,0,w):rect(-w,-h,w*2,h*2,4),wash,edge,2)
            c.restore()
        }
        ring(c,delta.x,delta.y,3.5,edge)
    } else if(d.type==="pull") {
        const k=bodyAt(d.id),t=state[k+2]
        const p=px(view,state[k]+d.lx*Math.cos(t)-d.ly*Math.sin(t),state[k+1]+d.ly*Math.cos(t)+d.lx*Math.sin(t))
        line(c,p.x,p.y,b.x,b.y,"#d3521a",2.4)
        ring(c,p.x,p.y,4,paper,ink,1.5)
    } else if(d.type==="push"||d.type==="guide") arrow(c,a,b,edge)
    else {
        line(c,a.x,a.y,b.x,b.y,edge,2)
        ring(c,a.x,a.y,5,paper,edge,2)
    }
    c.restore()
    ring(c,b.x,b.y,4,paper,edge,1.8)
}
function drawBench() {
    const c=brush($("bench"))
    drawPaper(c,view)
    drawAssembly(c,state,view,ui.rims)
    drawMotion(c,state,view)
    callouts(c,state,view)
    if(ui.hover?.selection&&ui.tool==="select"&&!ui.drag) highlight(c,state,view,ui.hover.selection,true)
    if(ui.tab!=="job"&&!aiming()&&ui.tab!=="impacts") highlight(c,state,view,ui.selection,false)
    if(!ui.order) drawShot(c)
    drawGesture(c)
}
