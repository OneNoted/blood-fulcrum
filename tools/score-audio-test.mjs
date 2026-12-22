import {strict as assert} from "node:assert"
import {readFileSync,readdirSync,mkdtempSync,writeFileSync,rmSync} from "node:fs"
import {join} from "node:path"
import {e,bytes,alloc,floats,native} from "./engine.mjs"

const width=e.automation_words(),cards=e.order_words(),events=e.acoustic_words(),voices=e.mixer_words()
const input=alloc(65536),tape=alloc(14403*4),why=alloc(12)
const stage=alloc(width*8),score=alloc(cards*8),dry=alloc(width*8),mark=alloc(cards*8)
const microphone=alloc(events*8),rack=alloc(voices*8),signal=alloc(400*8),output=alloc(800)
const keys=new Uint32Array(e.memory.buffer,tape,14403)
const frame=floats(stage,width),trial=floats(score,cards),quiet=floats(dry,width),reference=floats(mark,cards)
const sounds=floats(microphone,events),mix=floats(rack,voices)
const temp=mkdtempSync("build/score-waves-")
const read=path=>readFileSync(path,"utf8")
const pathNames=dir=>readdirSync(dir).filter(name=>name.endsWith(dir==="games"?".fga":".fjo"))
let steps=0,notes=0,frames=0,finished=0
function block() {
    assert.equal(e.mix_audio(rack,voices,microphone,events,signal,400),0)
    assert.equal(e.audio_pcm(signal,400,output,800),0)
    return Buffer.from(bytes(output,800))
}
function run(file,source,solved) {
    const game=file.endsWith(".fga")
    const data=Buffer.from(source)
    bytes(input,data.length).set(data)
    if(game) assert.equal(e.load_game(input,data.length,stage,width,score,cards,tape,14403,why,3),0)
    else assert.equal(e.load_order(input,data.length,stage,width,score,cards,why,3),0)
    quiet.set(frame)
    reference.set(trial)
    mix.fill(0)
    const clips=[]
    while(!trial[112]) {
        const mask=keys[3+frame[1]]
        if(game) {
            assert.equal(e.listen_game(stage,width,score,cards,mask,microphone,events),0)
            assert.equal(e.advance_game(dry,width,mark,cards,mask,1),0)
        } else {
            assert.equal(e.listen_order(stage,width,score,cards,microphone,events),0)
            assert.equal(e.advance_order(dry,width,mark,cards,1),0)
        }
        assert.deepEqual(frame,quiet)
        assert.deepEqual(trial,reference)
        const found=[]
        for(let i=0;i<sounds[0];i++) if(sounds[1+8*i]===7) {
            assert.equal(sounds[4+8*i],1)
            found.push(sounds[5+8*i])
        }
        const target=trial[112]===1?[523.25,659.25,783.99]:trial[112]?[146.83,155.56]:
            trial.subarray(120).includes(frame[1])?[392]:[]
        assert.deepEqual(found,target)
        notes+=found.length
        steps++
        assert(frame[1]<=trial[1])
        if(game) clips.push(block())
    }
    assert.equal(trial[112]===1,solved,file)
    if(game) assert.equal(e.listen_game(stage,width,score,cards,0,microphone,events),0)
    else assert.equal(e.listen_order(stage,width,score,cards,microphone,events),0)
    assert.equal(sounds[0],0)
    finished++
    if(!game) return
    for(let i=0;i<48;i++) clips.push(block())
    const filePath=join(temp,finished+".fga"),wav=join(temp,finished+".wav")
    writeFileSync(filePath,source)
    native("score-wav",filePath,wav)
    const audio=readFileSync(wav)
    const expected=Buffer.concat(clips)
    assert.equal(audio.readUInt32LE(40),expected.length)
    assert.equal(audio.subarray(44).compare(expected),0,file)
    assert(audio.subarray(-48*800,-47*800).some(v=>v!==0))
    frames+=expected.length/4
}
try {
    for(const file of pathNames("orders")) {
        const source=read("orders/"+file)
        run(file,source,false)
        run(file,source+read("orders/answers/"+file.replace(".fjo",".txt")),true)
    }
    for(const file of pathNames("games")) {
        const source=read("games/"+file)
        const timeout=Number(source.match(/^arcade 1 (\d+)/m)[1])
        run(file,source.replace("play 1 0","play 1 "+timeout),false)
        run(file,source.replace("play 1 0\n",read("games/runs/"+file.replace(".fga",".keys"))),true)
    }
    const winner=read("games/tram.fga").replace("play 1 0\n",read("games/runs/tram.keys"))
    const guarded=join(temp,"preserve.wav")
    writeFileSync(guarded,winner)
    assert.throws(()=>native("score-wav","games/tram.fga",guarded,"games/runs/tram.keys"))
    assert.equal(read(guarded),winner)
    assert.throws(()=>native("score-wav","games/tram.fga",join(temp,"empty.wav")))
} finally { rmSync(temp,{recursive:true}) }
console.log(`${finished} judged outcomes, ${notes} score notes, ${steps} identical poses and ${frames} native and WebAssembly stereo frames checked.`)
