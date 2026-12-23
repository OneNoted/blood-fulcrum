const ink="#193331", paper="#faf7ec", steel="#94a7a5"
const palettes={
    orange:["#ef663c","#ff9657","#b73925","#64271d"],
    green:["#168f88","#52c6af","#0b625f","#114743"],
    yellow:["#e5ac38","#ffdb76","#bc771f","#684822"],
    blue:["#417999","#79b3cf","#245878","#193950"],
    grey:["#9faeaa","#d4dcd2","#6f8581","#344f4b"],
}
function brush(canvas, w=canvas.clientWidth, h=canvas.clientHeight, dpr=Math.min(2,window.devicePixelRatio||1)) {
    if(canvas.width!==Math.round(w*dpr)) canvas.width=Math.round(w*dpr)
    if(canvas.height!==Math.round(h*dpr)) canvas.height=Math.round(h*dpr)
    const c=canvas.getContext("2d")
    c.setTransform(dpr,0,0,dpr,0,0)
    c.clearRect(0,0,w,h)
    c.lineJoin="round"
    c.lineCap="round"
    return c
}
function line(c,x,y,u,v,color,width=1) {
    c.beginPath()
    c.moveTo(x,y)
    c.lineTo(u,v)
    c.strokeStyle=color
    c.lineWidth=width
    c.stroke()
}
function stylePath(c,p,fill,stroke,width=1) {
    if(fill) { c.fillStyle=fill; c.fill(p) }
    if(stroke&&width>0) { c.strokeStyle=stroke; c.lineWidth=width; c.stroke(p) }
}
function rect(x,y,w,h,r=0) {
    const p=new Path2D()
    p.roundRect(x,y,w,h,r)
    return p
}
function circle(x,y,r) {
    const p=new Path2D()
    p.arc(x,y,Math.max(0,r),0,TAU)
    return p
}
function ring(c,x,y,r,fill,stroke,width) {
    stylePath(c,circle(x,y,r),fill,stroke,width)
}
function gradient(c,x1,y1,x2,y2,...colors) {
    const g=c.createLinearGradient(x1,y1,x2,y2)
    colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v))
    return g
}
function px(v,x,y) {
    return {x:v.width/2+(x-v.x)*v.scale,y:v.height/2+(v.y-y)*v.scale}
}
function worldPoint(x,y) {
    return {x:(x-view.width/2)/view.scale+view.x,y:(view.height/2-y)/view.scale+view.y}
}
function camera(f,w,h,padding=.83) {
    const b=fitBox(f)
    const cx=(b.left+b.right)/2,cy=(b.bottom+b.top)/2
    const scale=Math.max(.01,Math.min(200,w*padding/Math.max(4,b.right-b.left),h*padding/Math.max(3.8,b.top-b.bottom)))
    return {x:cx,y:cy,width:w,height:h,scale,fit:scale}
}
function fitView() {
    Object.assign(view,camera(state,view.width,view.height,.82))
    if(ui.source.trim()==="fulcrum 1 1") Object.assign(view,{x:-1,y:2,scale:Math.min(view.width/10,view.height/9)})
    view.fit=view.scale
    ui.dirty=true
}
function zoomBy(factor,x=view.width/2,y=view.height/2) {
    const p=worldPoint(x,y)
    view.scale=clamp(view.scale*factor,Math.max(.15,view.fit/8),Math.min(800,view.fit*20))
    const q=worldPoint(x,y)
    view.x+=p.x-q.x
    view.y+=p.y-q.y
    ui.dirty=true
}
function gridPitch(s) {
    let a=1
    while(a*s<65) a*=2
    while(a*s>175) a/=2
    return a
}
function drawPaper(c,v) {
    const spacing=gridPitch(v.scale)
    const legend=spacing*v.scale>v.width*.33?spacing/2:spacing
    $("scale").textContent=number(legend)+" m"
    $("scale").style.width=Math.round(legend*v.scale)+"px"
    $("zoomlevel").textContent=Math.round(100*v.scale/v.fit)+"%"
    drawGrid(c,v,ui.layers.grid)
}
function drawGrid(c,v,lines=true) {
    const w=v.width,h=v.height
    c.fillStyle="#edece2"
    c.fillRect(0,0,w,h)
    if(!lines) return
    const o=px(v,0,0)
    const d=gridPitch(v.scale)*v.scale/5
    c.lineCap="butt"
    for(let i=Math.ceil(-o.x/d);i<(w-o.x)/d;i++) {
        const x=Math.round(o.x+i*d)+.5
        line(c,x,0,x,h,!i?"#b6c4b8":i%5?"#3048440b":"#30484418")
    }
    for(let i=Math.ceil(-o.y/d);i<(h-o.y)/d;i++) {
        const y=Math.round(o.y+i*d)+.5
        line(c,0,y,w,y,!i?"#b6c4b8":i%5?"#3048440b":"#30484418")
    }
    c.lineCap="round"
    for(let x=o.x%(5*d);x<w;x+=5*d) for(let y=o.y%(5*d);y<h;y+=5*d) {
        ring(c,x,y,1,"#495e5630")
    }
}
function bolt(c,x,y,r,slot=true) {
    if(r<=.1) return
    ring(c,x,y+r*.12,r*1.04,"#162f2c88")
    ring(c,x,y,r,"#b8c5bb",ink,clamp(r*.2,.7,2))
    if(r<2.8) return
    ring(c,x,y,r*.76,"#f7ecd1")
    if(slot) line(c,x-r*.45,y+r*.27,x+r*.45,y-r*.27,ink,Math.max(.9,r*.21))
    else ring(c,x,y,r*.34,ink)
}
function atPose(c,p,angle,depth,palette,contour,face,stroke) {
    c.save()
    c.translate(p.x,p.y+depth)
    c.rotate(-angle)
    c.shadowBlur=depth*1.55
    c.shadowColor="#1f382f4a"
    c.shadowOffsetY=depth*.65
    stylePath(c,contour,palette[3],ink,stroke)
    c.restore()
    c.save()
    c.translate(p.x,p.y)
    c.rotate(-angle)
    stylePath(c,contour,face,ink,stroke)
}
function wheel(c,s,p,ang,r,cut,palette,stroke) {
    const shape=cut?new Path2D():circle(0,0,r)
    if(cut) shape.addPath(cut.shape,new DOMMatrix([s,0,0,s,0,0]))
    const depth=clamp(r*.095,1.2,6)
    const inner=cut?r-cut.pitch*s*.31:r*.89
    const [main,light,dark,deep]=palette
    const paint=gradient(c,0,-r,0,r,light,main,main,dark)
    atPose(c,p,ang,depth,palette,shape,paint,stroke)
    const a=inner
    if(r>5) {
        ring(c,0,0,inner,null,deep,stroke*.75)
        ring(c,0,0,inner*.94,null,light,stroke*.7)
    }
    if(r>13) {
        ring(c,0,0,a*.835,dark,deep,stroke*.8)
        ring(c,0,0,a*.78,main,light,stroke*.6)
        const n=r>76?8:6
        if(r>25) {
            for(let i=0;i<n;i++) {
                c.save()
                c.rotate((i+.5)*TAU/n)
                const port=rect(-.117*a,-.708*a,.234*a,.325*a,.112*a)
                c.translate(0,a*.015)
                stylePath(c,port,light)
                c.translate(0,-a*.015)
                stylePath(c,port,deep,ink,stroke*.75)
                stylePath(c,rect(-.092*a,-.665*a,.184*a,.259*a,.091*a),palette===palettes.orange?"#834027":"#175556")
                c.rotate(TAU/(2*n))
                bolt(c,0,-a*.607,Math.max(1.5,.034*a))
                c.restore()
            }
        }
        ring(c,0,0,a*.315,light,deep,stroke)
        ring(c,0,0,a*.27,main,deep,stroke*.7)
    }
    if(r>40) {
        c.save()
        const n=cut?cut.teeth*2:32
        for(let i=0;i<n;i++) {
            c.rotate(TAU/n)
            line(c,0,-a*.85,0,-a*(i%4?.881:.91),deep,1)
        }
        c.restore()
    }
    line(c,a*.815,0,a*.98,0,paper,clamp(a*.045,1,6))
    bolt(c,0,0,Math.max(1.5,a*.145),false)
    c.restore()
}
function drawFixed(c,w,h,stroke) {
    const t=Math.min(w,h)
    c.save()
    if(h>w) { c.rotate(Math.PI/2); [w,h]=[h,w] }
    c.clip(rect(-w/2,-h/2,w,h,t*.12))
    if(t>6) {
        const gap=clamp(t*.63,6,14)
        for(let x=-w/2-t;x<w/2;x+=gap) {
            line(c,x,h/2,x+h,-h/2,"#243e39aa",gap*.28)
        }
        stylePath(c,rect(-w/2,-h/2,w,h*.2),steel)
        line(c,-w/2,-h/2+h*.19,w/2,-h/2+h*.19,ink,.8)
        line(c,-w/2,-h/2+1,w/2,-h/2+1,paper,1.25)
        for(const side of [-1,1]) {
            stylePath(c,rect(side*w/2-(side===1?h*.92:0),-h/2,t*.92,h),steel,ink,stroke*.75)
            bolt(c,side*(w/2-h*.45),0,t*.176)
        }
    }
    c.restore()
}
function beam(c,p,ang,w,h,palette,stroke,fixed) {
    const t=Math.min(w,h)
    const [main,light,dark,deep]=palette
    const corner=fixed?Math.min(3,t*.13):Math.min(t*.43,9)
    const outline=rect(-w/2,-h/2,w,h,corner)
    const face=gradient(c,0,-h/2,0,h/2,light,main,main,dark)
    atPose(c,p,ang,clamp(t*.16,.7,5),palette,outline,face,stroke)
    if(fixed) {
        drawFixed(c,w,h,stroke)
        c.restore()
        return
    }
    if(t>6) {
        if(w<h/1.6) { c.rotate(Math.PI/2); [w,h]=[h,w] }
        const margin=clamp(t*.11,1.8,5)
        stylePath(c,rect(-w/2+margin,-h/2+margin,w-2*margin,h-2*margin,Math.max(corner-margin,1)),null,light,stroke*.7)
        if(w>h*2.7&&h>8) {
            const len=w-3.1*h
            if(len>5) {
                stylePath(c,rect(-len*.5,-h*.137,len,h*.30,h*.158),dark,deep,stroke*.64)
                line(c,-len*.44,h*.12,len*.44,h*.12,light,.8)
            }
            for(const sign of [-1,1]) bolt(c,sign*(w*.5-.51*h),0,.19*h,false)
        } else if(t>14) {
            const pad=clamp(t*.14,3,14)
            for(const side of [-1,1]) for(const dir of [-1,1]) {
                bolt(c,side*(w*.5-pad),dir*(h*.5-pad),clamp(t*.048,1.5,5))
            }
            if(t>27) {
                const wide=t*.19
                for(const side of [-1,1]) {
                    const x=side*w*.313-wide/2
                    stylePath(c,rect(x,-h*.24,wide,h*.48,wide*.22),deep)
                    for(let i=0;i<5;i++) {
                        const y=(i-2)*h*.086
                        line(c,x+wide*.2,y,x+wide*.8,y,light,Math.max(1,h*.027))
                    }
                }
            }
        }
    }
    c.restore()
}
function partColor(f,i) {
    const k=partAt(i),id=f[k]
    if(!f[k+8]) return palettes.grey
    for(let l=1;l<=f[4];l++) {
        const j=linkAt(l)
        if(f[j+11]&&f[j+2]===id) return palettes.orange
    }
    return [palettes.blue,palettes.green,palettes.yellow,palettes.blue,palettes.orange,palettes.green][(id-1)%6]
}
function linkEnds(f,v,j) {
    return [px(v,f[j+16],f[j+17]),px(v,f[j+18],f[j+19])]
}
function drawJointLine(c,v,type,a,b,natural,stroke) {
    const len=Math.hypot(b.x-a.x,b.y-a.y)
    if(len<.1) return
    c.save()
    c.translate(a.x,a.y)
    c.rotate(Math.atan2(b.y-a.y,b.x-a.x))
    const r=clamp(v.scale*.072,2,7)
    if(type===2) {
        stylePath(c,rect(-r,-r,len+2*r,2*r,r),"#e2af45",ink,stroke)
        line(c,0,-r*.55,len,-r*.55,"#ffe3a1",stroke*.6)
    } else if(type===3) {
        const slack=Math.max(0,natural*natural*v.scale*v.scale-len*len)
        const droop=Math.sqrt(slack)*.76*Math.cos(Math.atan2(b.y-a.y,b.x-a.x))
        const path=new Path2D()
        path.moveTo(0,0)
        path.quadraticCurveTo(len*.5,droop,len,0)
        stylePath(c,path,null,ink,r*.85)
        c.setLineDash([2,4])
        stylePath(c,path,null,"#d69d3e",r*.47)
    } else if(type===4) {
        const coil=new Path2D()
        const count=clamp(Math.round(natural*4),5,16)
        const shoulder=len*.12
        const rise=clamp(v.scale*.15,2,17)
        coil.moveTo(0,0)
        coil.lineTo(shoulder,0)
        for(let i=0;i<count*2;i++) {
            const x=shoulder+(len-2*shoulder)*(i+.5)/(2*count)
            coil.lineTo(x,rise*(i%2?-1:1))
        }
        coil.lineTo(len-shoulder,0)
        coil.lineTo(len,0)
        stylePath(c,coil,null,ink,stroke+2.6)
        stylePath(c,coil,null,"#829995",stroke+1)
        stylePath(c,coil,null,"#f8f6dd",.9)
    } else {
        c.setLineDash([5,4])
        line(c,0,0,len,0,ink,stroke)
    }
    c.restore()
}
function pinHead(c,p,size,driven,angle) {
    c.save()
    c.translate(p.x,p.y)
    ring(c,0,size*.09,size*1.12,"#15262460")
    ring(c,0,0,size,driven?"#f78842":"#d4d5ba",ink,clamp(size*.12,1,2))
    if(driven&&size>=7) {
        ring(c,0,0,size*.755,ink,"#ffe1a3",1)
        c.scale(size/18,size/18)
        c.translate(-12,-12)
        stylePath(c,new Path2D(glyphs.motor),"#ffcc65","#ffdfa5",1.3)
    } else {
        c.rotate(-angle)
        bolt(c,0,0,size*.635)
    }
    c.restore()
}
function drawAssembly(c,f,v,rims,detail=true,showSensors=true) {
    const s=v.scale,stroke=clamp(s*.025,detail?1.1:.7,2.4)
    if(showSensors&&f[5232]) drawSensors(c,f,v,detail,false)
    for(let i=1;i<=f[4];i++) {
        const j=linkAt(i)
        if(f[j]!==5) continue
        const [a,b]=linkEnds(f,v,j)
        const t=f[j+1]?f[bodyAt(f[j+1])+2]:0
        const angle=t+Math.atan2(f[j+15],f[j+14])
        const dx=s*Math.cos(angle)*1.14, dy=-s*Math.sin(angle)*1.14
        c.save()
        c.setLineDash([5,5])
        line(c,a.x-dx,a.y-dy,a.x+dx,a.y+dy,"#19333177",1)
        line(c,b.x-dx,b.y-dy,b.x+dx,b.y+dy,"#19333177",1)
        c.restore()
    }
    for(let i=1;i<=f[3];i++) {
        const k=partAt(i),h=f[k+3]*s,w=f[k+2]*s
        const p=px(v,f[k+11],f[k+12]), a=Math.atan2(f[k+14],f[k+13])
        if(p.x+w+h<0||p.y+w+h<0||p.x-w-h>v.width||p.y-w-h>v.height) continue
        const color=partColor(f,i)
        if(f[k+1]) wheel(c,s,p,a,w,rims.get(i),color,stroke)
        else beam(c,p,a,w*2,h*2,color,stroke,!f[k+8])
    }
    for(let i=1;i<=f[4];i++) {
        const k=linkAt(i), type=f[k]
        if(type===1||type===5) continue
        if(type===6&&rims.has(partFor(f,f[k+1]))&&rims.has(partFor(f,f[k+2]))) continue
        const [a,b]=linkEnds(f,v,k)
        drawJointLine(c,v,type,a,b,f[k+7],stroke)
        if(type!==6) for(const p of [a,b]) bolt(c,p.x,p.y,clamp(.087*s,2,8),false)
    }
    for(let i=1;i<=f[4];i++) {
        const k=linkAt(i)
        if(f[k]!==1) continue
        const p=px(v,f[k+18],f[k+19])
        const motor=f[k+11]>0
        const a=f[k+2]?f[bodyAt(f[k+2])+2]:0
        pinHead(c,p,clamp((motor?.23:.145)*s,3,motor?22:14),motor,a)
    }
    if(showSensors&&f[5232]) drawSensors(c,f,v,detail,true)
}
function partFor(f,id) {
    for(let i=1;i<=f[3];i++) if(f[partAt(i)]===id) return i
    return 0
}
