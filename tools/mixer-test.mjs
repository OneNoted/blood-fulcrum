import { strict as assert } from "node:assert"
import {readFileSync,mkdtempSync,rmSync} from "node:fs"
import {join} from "node:path"
import {e,alloc,bytes,floats,native} from "./engine.mjs"
import {build,ptr,extended} from "./instruments.mjs"

const width=e.acoustic_words(),words=e.mixer_words(),rate=e.audio_rate()
assert.deepEqual([words,width,rate],[340,2369,24000])
const output=alloc(8*width),air=alloc(8*290),mixer=alloc(8*words),copy=alloc(8*words)
const pcm=alloc(800),raw=alloc(8*400)
const cues=floats(output,width),state=floats(mixer,words),other=floats(copy,words),samples=floats(raw,400)
const path=mkdtempSync("build/mixer-")
let frames=0,worst=0
function mix(pointer=mixer) {
    assert.equal(e.mix_audio(pointer,words,output,width,raw,400),0)
    assert.equal(e.audio_pcm(raw,400,pcm,800),0)
    return Buffer.from(bytes(pcm,800))
}
function sound(name,plan,steps,keys="") {
    build(plan)
    const masks=new Array(steps).fill(0)
    if(keys) {
        const [header,...transitions]=readFileSync(keys,"utf8").trim().split("\n")
        const stop=Number(header.split(" ")[2])
        for(const row of transitions) {
            const [,when,mask]=row.split(" ").map(Number)
            masks.fill(mask,when-1,stop)
        }
    }
    const filename=join(path,"take-"+steps+".wav")
    const report=native("wav",name,steps,filename,...keys?[keys]:[])
    assert.match(report,new RegExp((steps*200)+" stereo frames at 24000 Hz"))
    const wave=readFileSync(filename)
    assert.equal(wave.length,44+steps*800)
    assert.equal(wave.toString("ascii",0,4),"RIFF")
    assert.equal(wave.readUInt32LE(4),wave.length-8)
    assert.equal(wave.toString("ascii",8,16),"WAVEfmt ")
    assert.equal(wave.readUInt32LE(16),16)
    assert.equal(wave.readUInt16LE(20),1)
    assert.equal(wave.readUInt16LE(22),2)
    assert.equal(wave.readUInt32LE(24),rate)
    assert.equal(wave.readUInt32LE(28),rate*4)
    assert.equal(wave.readUInt16LE(32),4)
    assert.equal(wave.readUInt16LE(34),16)
    assert.equal(wave.toString("ascii",36,40),"data")
    assert.equal(wave.readUInt32LE(40),steps*800)
    assert.equal(e.audio_header(steps,pcm,44),0)
    assert.deepEqual(wave.subarray(0,44),Buffer.from(bytes(pcm,44)))
    state.fill(0)
    const left=[],right=[]
    for(let i=0;i<steps;i++) {
        if(keys) assert.equal(e.press_buttons(ptr,extended,masks[i]),0)
        assert.equal(e.listen_tick(ptr,extended,0,0,0,0,0,air,290,output,width),0)
        other.set(state)
        const block=mix()
        if(i%11===1) {
            assert.deepEqual(mix(copy),block)
            assert.deepEqual(other,state)
        }
        for(let j=0;j<400;j++) {
            const actual=wave.readInt16LE(44+800*i+2*j)
            worst=Math.max(worst,Math.abs(actual-block.readInt16LE(2*j)))
            assert(Math.abs(actual)<32767)
            const channel=j%2?right:left
            channel.push(actual/32767)
        }
        frames+=200
    }
    assert.equal(state[1],steps)
    assert(worst<=1,"PCM differed by "+worst+" steps")
    return [left,right]
}
const rms=x=>Math.sqrt(x.reduce((s,v)=>s+v*v,0)/x.length)
function amplitude(x,hz) {
    let a=0,b=0
    for(let i=0;i<x.length;i++) {
        const theta=2*Math.PI*hz*i/rate
        a+=x[i]*Math.cos(theta)
        b+=x[i]*Math.sin(theta)
    }
    return 2*Math.hypot(a,b)/x.length
}
try {
    const [silent]=sound("throw","fulcrum 1 1",15)
    assert.equal(rms(silent),0)
    const [shaft,right]=sound("drive","fulcrum 1 12",360)
    assert.deepEqual(shaft,right)
    const steady=shaft.slice(-rate)
    const band=[]
    for(let hz=80;hz<=330;hz++) band.push([amplitude(steady,hz),hz])
    band.sort((a,b)=>b[0]-a[0])
    assert.equal(band[0][1],144)
    assert.equal(band[1][1],288)
    assert(rms(steady)>.02&&rms(steady)<.2)
    const [echo]=sound("@examples/echo.fcm",readFileSync("examples/echo.fcm","utf8"),18)
    assert.equal(echo.findIndex(x=>x!==0),30)
    assert(rms(echo)>.02)
    const [a,b]=sound("@examples/cart.fcm",readFileSync("examples/cart.fcm","utf8"),240,"examples/cart.keys")
    assert(rms(a.slice(200,4600))>rms(b.slice(200,4600)))
    assert(rms(a.slice(30800,36000))<rms(b.slice(30800,36000)))
    assert(rms(a.slice(22000,23600))<.2*rms(a.slice(6000,10000)))
    const [bounces]=sound("bounce","fulcrum 1 3",225)
    const expected=Math.ceil(Math.sqrt(6/9.81)*120)
    assert.equal(bounces.findIndex(x=>x!==0),expected*200)
    assert.equal(e.audio_header(14401,pcm,44),2)
    assert.equal(e.audio_pcm(raw,399,pcm,800),2)
    const previous=state.slice(),saved=samples.slice()
    for(const [k,v] of [[0,297],[1,8],[4,-1],[5,NaN],[6,1.1],[7,Infinity]]) {
        cues.set([1,1,1,2,.25,440,.5,.5,0])
        cues[k]=v
        assert.equal(e.mix_audio(mixer,words,output,width,raw,400),2)
        assert.deepEqual(previous,state)
        assert.deepEqual(saved,samples)
    }
    cues[0]=0
    for(const [k,v] of [[0,2],[1,NaN],[3,25],[10,2],[15,0],[16,2],[17,-1]]) {
        state[k]=v
        const bad=state.slice()
        assert.equal(e.mix_audio(mixer,words,output,width,raw,400),3)
        assert.deepEqual(bad,state)
        assert.deepEqual(saved,samples)
        state.set(previous)
    }
    assert.equal(e.mix_audio(mixer,words,output,width,raw,399),1)
    assert.equal(e.mix_audio(mixer,words-1,output,width,raw,400),1)
    assert.equal(e.mix_audio(mixer,words,output,width-1,raw,400),1)
    console.log(`${frames} stereo frames from five WAV files, maximum PCM difference ${worst}, shaft peaks ${band[0][1]} and ${band[1][1]} Hz. Verified pan, silence, flight timing, ringdown, restored noise and invalid buffers.`)
} finally { rmSync(path,{recursive:true}) }
