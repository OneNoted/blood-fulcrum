import { strict as assert } from "node:assert"
import { readFileSync, readdirSync, writeFileSync, mkdtempSync, rmSync } from "node:fs"
import { join } from "node:path"
import { json, near } from "./engine.mjs"
import { build, step, state } from "./instruments.mjs"

const files=readdirSync("orders").filter(name=>name.endsWith(".fjo"))
const unitCost={box:2,drive:4,gear:3,kick:4,jet:4,relay:3,spring:3,rod:3}
const read=path=>readFileSync(path,"utf8")
const machine=source=>source.split(/^order /m)[0]
const rows=text=>text.trim().split("\n").map(line=>line.split(/\s+/))
const body=id=>16+8*(id-1)
const centre=id=>[state[body(id)],state[body(id)+1]]
const cost=parts=>parts?rows(parts).reduce((total,[op])=>total+unitCost[op],0):0

function overlap([id,x,y,w,h]) {
    const [u,v]=centre(id)
    const edgeX=Math.abs(u-x)-w/2,edgeY=Math.abs(v-y)-h/2
    const k=400+16*(id-1)
    assert.equal(state[k],id)
    if(state[k+1]) return Math.hypot(Math.max(edgeX,0),Math.max(edgeY,0))<=state[k+2]+1e-10
    near(state[k+14],0,"tracked car is horizontal")
    return edgeX<=state[k+2]+1e-10&&edgeY<=state[k+3]+1e-10
}

function crossed([id,x,y,u,v,sign],before) {
    const [a,b]=before[id-1],[c,d]=centre(id)
    const vertical=x===u
    assert(vertical||y===v)
    const dir=sign*(vertical?-1:1)
    const distance=vertical?x-a:y-b,delta=vertical?c-a:d-b
    if(distance*dir<=1e-10||(distance-delta)*dir>1e-10) return false
    const location=vertical?b+distance*(d-b)/delta:a+distance*(c-a)/delta
    return vertical?location>=y&&location<=v:location>=x&&location<=u
}

function high([op,...params],before,was,t) {
    const a=params.map(Number)
    if(op==="zone") return overlap(a)
    if(op==="beam") return crossed(a,before)
    if(op==="timer") return t>=a[0]&&(t-a[0])%a[1]<a[2]
    assert.equal(op,"limit")
    const k=1680+(a[0]-1)*26+20
    const load=Math.hypot(state[k],state[k+1])
    return was?load>a[2]:load>=a[1]
}

let measured=0
function oracle(source,parts,report) {
    build(machine(source)+parts)
    const lines=rows(source),clauses=lines.filter(([k])=>["trip","hold"].includes(k))
    const guards=lines.filter(([k])=>k==="avoid").map(([,id])=>Number(id))
    const sensors=lines.filter(([k])=>["zone","beam","limit","timer"].includes(k))
    const [,deadline,budget,target,pace]=lines.find(([k])=>k==="order").slice(1).map(Number)
    assert.equal(report.cost,cost(parts))
    assert.equal(report.deadline,deadline)
    assert.equal(report.budget,budget)
    let current=sensors.map(()=>false),progress=0,phase=0,outcome=3,blocked=0
    const splits=[]
    for(let t=1;t<=deadline;t++) {
        const previous=current,before=Array.from({length:state[2]},(_,i)=>centre(i+1))
        step()
        current=sensors.map((row,i)=>high(row,before,previous[i],t))
        measured+=sensors.length
        blocked=guards.find(id=>current[id-1])||0
        if(blocked) { outcome=2; break }
        const [op,n,amount]=clauses[phase],k=Number(n)-1
        if(op==="hold") progress=current[k]?progress+1:0
        else if(current[k]&&!previous[k]) progress++
        if(progress===Number(amount)) {
            splits.push(t)
            phase++
            progress=0
            if(phase===clauses.length) { outcome=1; break }
        }
    }
    const trial=report.trial
    assert.deepEqual(trial.splits.slice(0,phase),splits)
    assert.deepEqual([trial.outcome,trial.blocked,trial.stage,trial.progress,trial.tick],[outcome,blocked,phase,progress,state[1]])
    const won=outcome===1
    assert.equal(trial.stars,won?1+Number(report.cost<=target)+Number(state[1]<=pace):0)
    assert.equal(trial.score,won?1000+Math.floor((budget-report.cost)*500/budget)+Math.floor((deadline-state[1])*500/deadline):0)
}

for(const file of files) {
    const path="orders/"+file,answer="orders/answers/"+file.replace(".fjo",".txt")
    const source=read(path)
    const plain=json("judge",path,"--json"),won=json("judge",path,answer,"--json")
    assert.equal(plain.trial.stars,0,file)
    assert.equal(won.trial.stars,3,file)
    oracle(source,"",plain)
    oracle(source,read(answer),won)
    if(file==="parcel.fjo") {
        const firstTouch=120*(3+1.5-.5-.5)/3
        assert.equal(won.trial.tick,firstTouch+119)
    }
    if(file==="dispatch.fjo") assert.deepEqual(won.trial.splits.slice(0,4),[90,180,270,360])
}

const scratch=mkdtempSync("build/order-check-"),path=join(scratch,"turn.fjo")
const impulses=[0,1.5,3,3.8,4,4.2,5,6,7.75,9.25,12]
try {
    for(const kick of impulses) {
        const source=read("orders/switchback.fjo")
        const answer="kick 1 1 1 0 0 0 -"+kick+" 0\n"
        writeFileSync(path,source+answer)
        const result=json("judge",path,"--json")
        const {tick,outcome}=result.trial
        const reach=kick>3?80+Math.ceil(480/(kick-3)-1e-9):Infinity
        const stop=kick<3?80+Math.ceil(168/(3-kick)-1e-9):Infinity
        assert.equal(tick,Math.min(480,reach,stop))
        assert.equal(outcome,reach<=480?1:stop<=480?2:3)
        oracle(source,answer,result)
    }
} finally {
    rmSync(scratch,{recursive:true})
}
console.log(files.length+" three-star deliveries and as many losses, "+measured+" independent sensor decisions, "+impulses.length+" analytical kick timings verified.")
