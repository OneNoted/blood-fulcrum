import {strict as assert} from "node:assert"
import {readFileSync,readdirSync,mkdtempSync,writeFileSync,rmSync} from "node:fs"
import {e,bytes,floats,alloc,json,native} from "./engine.mjs"

const src=alloc(65536),reference=alloc(65536),count=e.automation_words(),n=e.order_words()
const ptr=alloc(count*8),score=alloc(n*8),reported=alloc(n*8),track=alloc(14403*4),why=alloc(12)
const copy=alloc(65536),recovered=alloc(count*8)
const state=floats(ptr,count),card=floats(score,n),judged=floats(reported,n)
const tape=new Uint32Array(e.memory.buffer,track,14403),err=new Uint32Array(e.memory.buffer,why,3)
function put(text,pointer=src) {
    const data=Buffer.from(text)
    bytes(pointer,data.length).set(data)
    return data.length
}
const read=path=>readFileSync(path,"utf8")
const pos=(f,id)=>f.slice(16+8*(id-1),18+8*(id-1))
function zone([body,x,y,w,h]) {
    const index=400+(body-1)*16
    assert.equal(state[index],body)
    const [dx,dy]=[state[index+11]-x,state[index+12]-y]
    const [rx,ry]=state.slice(index+2,index+4)
    if(state[index+1]) return Math.hypot(Math.max(0,Math.abs(dx)-w/2),Math.max(0,Math.abs(dy)-h/2))<=rx+1e-10
    const [a,b]=state.slice(index+13,index+15)
    for(const [u,v] of [[1,0],[0,1],[a,b],[-b,a]]) {
        const half=Math.abs(u*w/2)+Math.abs(v*h/2)+rx*Math.abs(a*u+b*v)+ry*Math.abs(a*v-b*u)
        if(Math.abs(dx*u+dy*v)>half+1e-10) return false
    }
    return true
}
function crossing([body,x,y,u,v,sign],old) {
    const [p,q]=pos(old,body),[a,b]=pos(state,body)
    const horizontal=y===v,dir=horizontal?sign:-sign
    assert(horizontal||x===u)
    const enter=horizontal?y-q:x-p,travel=horizontal?b-q:a-p
    if(enter*dir<=1e-10||travel*dir+1e-10<enter*dir) return false
    const where=horizontal?p+enter*(a-p)/travel:q+enter*(b-q)/travel
    return horizontal?where>=x-1e-10&&where<=u+1e-10:where>=y-1e-10&&where<=v+1e-10
}
function high([op,...values],old,keys) {
    const args=values.map(Number)
    if(op==="button") return !!(keys&(1<<(args[0]-1)))
    if(op==="beam") return crossing(args,old)
    assert.equal(op,"zone")
    return zone(args)
}
let checks=0,steps=0,batches=0,seeks=0,writes=0
function play(text,referenceText,trace=null) {
    const lines=text.trim().split("\n").map(row=>row.split(" "))
    const sensors=lines.filter(([k])=>["button","zone","beam"].includes(k))
    const goals=lines.filter(([k])=>["trip","hold"].includes(k))
    const avoid=lines.filter(([k])=>k==="avoid").map(([,id])=>Number(id))
    const [,deadline,budget,target,pace]=lines.find(([k])=>k==="arcade").slice(1).map(Number)
    const length=put(text),base=put(referenceText,reference)
    assert.equal(e.load_game(src,length,ptr,count,score,n,track,14403,why,3),0,err.join(","))
    const initial=state.slice(),empty=card.slice(),masks=[]
    for(const [k,at,level] of lines) {
        if(k==="play") masks.push(...Array(+level).fill(0))
        if(k==="keys") masks.fill(+level,Number(at)-1)
    }
    assert.deepEqual(Array.from(tape.slice(3,3+tape[0])),masks)
    const baseInstructions=referenceText.slice(0,card[8])
    for(const duration of new Set([0,1,Math.floor(masks.length/2),masks.length])) {
        const transitions=masks.slice(0,duration).flatMap((mask,i)=>mask!==(masks[i-1]??0)?["keys "+(i+1)+" "+mask]:[])
        const expected=baseInstructions+["play 1 "+duration,...transitions,""].join("\n")
        assert.equal(e.record_game(reference,base,track+12,duration,copy,65536,why,3),0)
        assert.equal(Buffer.from(bytes(copy,err[0])).toString(),expected)
        assert.equal(e.record_game(reference,base,track+12,duration,copy,err[0]-1,why,3),1)
        assert.equal(err[0],expected.length)
        writes++
    }
    let held=0,spent=0,stage=0,progress=0,status=0,blocked=0,stars=0,points=0
    const splits=Array(8).fill(0)
    for(let i=0;i<masks.length&&!status;i++) {
        const old=state.slice(),t=i+1,mask=masks[i]
        assert.equal(e.advance_game(ptr,count,score,n,mask,1),0)
        const cost=[1,2,4,8].filter(bit=>(bit&mask)&&!(bit&held)).length
        if(spent+cost>budget) {
            blocked=cost
            status=7
        } else {
            held=mask
            spent+=cost
            const active=sensors.map(row=>high(row,old,held))
            checks+=active.length
            active.forEach((value,k)=>assert.equal(state[5248+24*k+7],+value))
            blocked=avoid.find(id=>active[id-1])||0
            if(blocked) status=2
            else {
                const [rule,id,want]=goals[stage]
                if(rule==="hold") progress=active[id-1]?progress+1:0
                else progress+=Number(active[id-1])
                if(progress>=Number(want)) {
                    splits[stage++]=t
                    progress=0
                    if(stage===goals.length) {
                        status=1
                        stars=1+Number(spent<=target)+Number(t<=pace)
                        points=1000+Math.floor(500*(budget-spent)/budget)+Math.floor(500*(deadline-t)/deadline)
                    }
                }
                if(!status&&t===deadline) status=3
            }
        }
        assert.equal(state[1],t)
        assert.deepEqual([card[5],card[15],...card.slice(112,119)],[spent,held,status,t,stage,progress,blocked,stars,points])
        assert.deepEqual(Array.from(card.slice(120,128)),splits)
        if(trace) {
            const goal=goals[stage]
            assert.deepEqual(trace[t],[t,held,spent,stage,Number(goal?.[1]||0),progress,Number(goal?.[2]||0),blocked,status,stars,points])
        }
        steps++
    }
    const final=state.slice(),tally=card.slice()
    assert.equal(e.referee(reference,base,src,length,reported,n,why,3),0)
    assert.deepEqual(judged,tally)
    state.set(initial)
    card.set(empty)
    for(let i=0;i<masks.length;) {
        const start=i++
        while(i<masks.length&&masks[i]===masks[start]&&i<start+37) i++
        assert.equal(e.advance_game(ptr,count,score,n,masks[start],i-start),0)
        batches++
        assert.equal(e.seek_game(reference,base,track+12,i,recovered,count,reported,n,why,3),0)
        assert.deepEqual(judged,card)
        assert.deepEqual(floats(recovered,count),state)
        seeks++
    }
    assert.deepEqual(state,final)
    assert.deepEqual(card,tally)
    return [status,stars,card[113]]
}
const files=readdirSync("games").filter(file=>file.endsWith(".fga"))
const ticks={tram:219,press:216,twins:357,hopper:450,swing:441,dock:235,vault:344,balance:1148}
const folder=mkdtempSync("build/referee-")
try {
    for(const file of files) {
        const key=file.split(".")[0],path="games/"+file,keys="games/runs/"+key+".keys"
        const source=read(path),trial=source.replace(/play 1 0\s*$/,read(keys))
        const trace=native("arcade",path,keys,"--csv").trim().split("\n").slice(1).map(v=>v.split(",").map(Number))
        const won=play(trial,source,trace)
        assert.deepEqual(won,[1,3,ticks[key]])
        const entry=folder+"/"+file
        writeFileSync(entry,trial)
        const report=json("referee",path,entry,"--json")
        assert.equal(report.trial.tick,won[2])
        assert.equal(report.trial.score,card[118])
        const limit=+source.match(/^arcade 1 (\d+)/m)[1]
        const loss=play(source.replace("play 1 0","play 1 "+limit),source)
        assert([2,3].includes(loss[0]))
        const known=judged.slice()
        const bad=trial.replace(/^arcade 1 (\d+)/m,(_,s)=>"arcade 1 "+(+s+10))
        assert.equal(e.referee(reference,put(source,reference),src,put(bad),reported,n,why,3),2)
        assert.equal(err[2],14)
        assert.deepEqual(judged,known)
    }
} finally { rmSync(folder,{recursive:true}) }
const test=read("games/tram.fga")
const over=test.replace("play 1 0","play 1 20\n"+Array.from({length:20},(_,i)=>"keys "+(i+1)+" "+(i%2?0:3)).join("\n"))
assert.deepEqual(play(over,test),[7,0,11])
assert.equal(e.load_game(src,put(test),ptr,count,score,n,track,14403,why,3),0)
for(const [k,v] of [[0,1],[5,1],[14,15],[15,1],[112,99],[117,3],[120,2]]) {
    const old=card[k]
    card[k]=v
    const saved=state.slice()
    assert.equal(e.advance_game(ptr,count,score,n,1,1),3)
    assert.deepEqual(state,saved)
    card[k]=old
}
assert.equal(e.load_game(src,put(test),ptr,count,score,n,track,14402,why,3),1)
assert.equal(e.referee(reference,put(test,reference),src,put(test),score,127,why,3),1)
console.log(`${files.length} arcade entries earned three stars, idle controls lost every game. ${steps} scored ticks, ${checks} independent sensor decisions, ${batches} resumed batches, ${seeks} random access checks, ${writes} encoded takes and ${files.length} disputed entries verified.`)
