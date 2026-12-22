const machineAudio=new Map(),tableAudio=new Map()
const sampler={
    context:null,gain:null,live:false,readyAt:0,volume:.6,
    queue:[],playing:new Set(),clip:null,preview:null,generation:0,
}
const resetMix=new Float64Array(mixerSize)
const hz=e.audio_rate(),blockFrames=hz/120,blockBytes=4*blockFrames
function soundPosition(tick) {
    const input=$("audioSeek")
    input.value=tick
    const time=sampler.clip?seconds(+input.value)+" s":""
    input.setAttribute("aria-valuetext",time)
    $("audioTime").textContent=time
}
function stopAudio() {
    sampler.queue=[]
    sampler.readyAt=0
    for(const node of sampler.playing) {
        try { node.stop() } catch {}
        node.disconnect()
    }
    sampler.playing.clear()
    sampler.preview=null
    $("audition").innerHTML=icon("play")+"Preview"
}
function clearTrack(track) {
    stopAudio()
    track.clear()
}
function renderBlock() {
    if(e.mix_audio(mixerPtr,mixerSize,pickupPtr,pickupSize,channelPtr,400)||
       e.audio_pcm(channelPtr,400,pcmPtr,blockBytes)) throw Error("The audio signal was out of range.")
    return pcm.slice()
}
function captureSound(track,tick,terminal) {
    if(track.has(tick)) {
        for(const when of track.keys()) if(when>=tick) track.delete(when)
    }
    const previous=track.get(tick-1)
    if(!previous&&track.size) track.clear()
    mixer.set(previous?.memo||resetMix)
    const data=renderBlock()
    track.set(tick,{data,memo:mixer.slice()})
    track.delete(tick-961)
    if(!sampler.live||!sampler.context) return
    sampler.queue.push(data)
    if(terminal) {
        cues[0]=0
        for(let i=0;i<48;i++) sampler.queue.push(renderBlock())
    }
}
function bufferFor(data) {
    const samples=new Int16Array(data.buffer,data.byteOffset,data.byteLength/2)
    const length=samples.length/2,buffer=sampler.context.createBuffer(2,length,hz)
    const left=buffer.getChannelData(0),right=buffer.getChannelData(1)
    for(let i=0;i<length;i++) {
        left[i]=samples[2*i]/32768
        right[i]=samples[2*i+1]/32768
    }
    return buffer
}
function scheduleSound(data,at,speed) {
    const source=sampler.context.createBufferSource()
    source.buffer=bufferFor(data)
    source.playbackRate.value=speed
    source.connect(sampler.gain)
    source.onended=()=>{
        sampler.playing.delete(source)
        source.disconnect()
        if(sampler.preview===source) {
            sampler.preview=null
            soundPosition(0)
            $("audition").innerHTML=icon("play")+"Preview"
        }
    }
    sampler.playing.add(source)
    source.start(at)
    return source
}
function flushAudio(speed) {
    if(!sampler.queue.length) return
    const frames=sampler.queue.length
    const bytes=new Uint8Array(frames*blockBytes)
    sampler.queue.forEach((block,i)=>bytes.set(block,i*blockBytes))
    sampler.queue=[]
    const now=sampler.context.currentTime
    if(sampler.readyAt>now+.28) return
    const start=Math.max(now+.026,sampler.readyAt)
    scheduleSound(bytes,start,speed)
    sampler.readyAt=start+frames/120/speed
}
function syncSound() {
    const mark=icon(sampler.live?"sound":"quiet")
    for(const id of ["speaker","gameAudio"]) {
        $(id).innerHTML=mark
        $(id).classList.toggle("audible",sampler.live)
    }
    $("monitor").setAttribute("aria-pressed",sampler.live)
    $("monitor").innerHTML=mark+(sampler.live?"Live sound on":"Live sound off")
    $("volume").value=Math.round(sampler.volume*100)
    $("level").textContent=$("volume").value+"%"
}
async function allowAudio() {
    try {
        if(!sampler.context) {
            sampler.context=new AudioContext()
            sampler.gain=sampler.context.createGain()
            sampler.gain.gain.value=sampler.volume
            sampler.gain.connect(sampler.context.destination)
        }
        await sampler.context.resume()
        return true
    } catch {
        $("soundError").textContent="Audio playback is unavailable. You can still save a WAV."
        return false
    }
}
function headerFor(ticks) {
    if(e.audio_header(ticks,pcmPtr,44)) throw Error("Recording too long.")
    return pcm.slice(0,44)
}
function benchClip() {
    const end=state[1]
    const first=Math.max(1,end-959,machineAudio.keys().next().value||1)
    const n=end-first+1
    if(n<=0) return
    const tail=ui.order&&card[112]?48:0
    const file=new Uint8Array(44+(n+tail)*blockBytes)
    file.set(headerFor(n+tail))
    for(let i=0;i<n;i++) {
        const sample=machineAudio.get(first+i)
        if(!sample) return
        file.set(sample.data,44+i*blockBytes)
    }
    if(tail) {
        mixer.set(machineAudio.get(end).memo)
        cues[0]=0
        for(let i=0;i<tail;i++) file.set(renderBlock(),44+(n+i)*blockBytes)
    }
    return {file,name:ui.name,first,last:end,ticks:n+tail}
}
async function arcadeClip(token) {
    const {start,initial,history,entry}=game
    if(!history.length) return
    const max=Math.min(14400,history.length+48)
    const file=new Uint8Array(44+max*blockBytes)
    replayFrame.set(start)
    replayCard.set(initial)
    mixer.fill(0)
    let blocks=0
    while(blocks<history.length&&!replayCard[112]) {
        if(e.listen_game(replayPtr,count,replayScore,cardSize,history[blocks],pickupPtr,pickupSize)) {
            throw Error("The recording stopped at tick "+blocks+".")
        }
        file.set(renderBlock(),44+blocks*blockBytes)
        blocks++
        if(blocks%240===0&&blocks<history.length) {
            $("audioSummary").textContent="Rendering "+blocks+" / "+history.length
            await new Promise(resolve=>setTimeout(resolve,0))
            if(token!==sampler.generation||!$("soundDesk").open) return
        }
    }
    const last=blocks
    cues[0]=0
    for(let i=0;i<48&&blocks<max;i++) {
        file.set(renderBlock(),44+blocks*blockBytes)
        blocks++
    }
    file.set(headerFor(blocks))
    return {file:file.subarray(0,44+blocks*blockBytes),name:entry.title,first:1,last,ticks:blocks}
}
function plotSound() {
    if(!$("soundDesk").open) return
    const canvas=$("waveform"),w=canvas.clientWidth,h=canvas.clientHeight
    const c=brush(canvas),clip=sampler.clip
    const samples=clip?new Int16Array(clip.file.buffer,44,clip.ticks*2*blockFrames):null
    c.fillStyle="#132f31"
    c.fillRect(0,0,w,h)
    for(let x=28;x<w;x+=24) line(c,x,0,x,h,"#9ccab719")
    for(let ch=0;ch<2;ch++) {
        const cy=h*(.25+.5*ch),color=ch?"#ffcd84":"#7ee2c1"
        line(c,28,cy,w,cy,"#74958b",1)
        c.fillStyle=color
        c.textBaseline="middle"
        c.font="bold 12px monospace"
        c.fillText(ch?"R":"L",10,cy)
        if(!samples) continue
        const n=samples.length/2,stride=n/Math.max(1,w-28)
        for(let x=28;x<w;x++) {
            const start=Math.floor((x-28)*stride),stop=Math.min(n,Math.max(start+1,Math.floor((x-27)*stride)))
            let lo=0,hi=0
            for(let i=start;i<stop;i++) {
                const value=samples[i*2+ch]
                lo=Math.min(lo,value)
                hi=Math.max(hi,value)
            }
            const height=a=>Math.min(h*.22,Math.abs(a)/32768*h*.44)
            line(c,x,cy-height(hi),x,cy+height(lo),color)
        }
    }
}
async function openSound(arcade) {
    const active=arcade&&game.play
    if(arcade) playRun(false)
    stopAudio()
    const token=++sampler.generation
    sampler.clip=null
    $("audioSeek").disabled=true
    soundPosition(0)
    $("soundTitle").textContent=arcade?"Game sound":"Machine sound"
    $("trackTitle").textContent=arcade?game.entry.title:ui.name
    $("soundError").textContent=""
    $("audioSummary").textContent="Preparing audio"
    $("audioDetails").textContent=arcade?"The complete run with goal notes and a short decay after the final tick.":
        ui.order?"Up to eight seconds of the trial with a short decay after the result.":
        "Up to eight seconds ending at the selected tick, including live pulls and pushes. Rewind to shorten the recording."
    $("audition").disabled=$("saveAudio").disabled=true
    openDialog("soundDesk")
    const close=$("soundDesk").onclose
    $("soundDesk").onclose=()=>{
        sampler.generation++
        stopAudio()
        close()
        if(active&&$("arcade").open) playRun(true)
    }
    plotSound()
    try {
        const clip=arcade?await arcadeClip(token):benchClip()
        if(token!==sampler.generation) return
        sampler.clip=clip
        if(clip) {
            $("audioSeek").max=clip.ticks-1
            $("audioSeek").disabled=clip.ticks<2
            soundPosition(0)
        }
        $("audioSummary").textContent=clip?`${seconds(clip.ticks)} s  ·  Ticks ${clip.first}–${clip.last}`:"Run the machine to capture audio."
        $("audition").disabled=$("saveAudio").disabled=!clip
        plotSound()
    } catch(error) {
        $("soundError").textContent=error.message
        $("audioSummary").textContent="No recording"
    }
}
function bindAudio() {
    syncSound()
    $("speaker").onclick=()=>openSound(false)
    $("gameAudio").onclick=()=>openSound(true)
    $("monitor").onclick=async()=>{
        if(sampler.live) {
            sampler.live=false
            stopAudio()
        } else sampler.live=await allowAudio()
        syncSound()
    }
    $("volume").oninput=event=>{
        sampler.volume=event.target.value/100
        if(sampler.gain) sampler.gain.gain.setTargetAtTime(sampler.volume,sampler.context.currentTime,.01)
        syncSound()
    }
    $("audioSeek").oninput=event=>{
        if(sampler.preview) stopAudio()
        soundPosition(event.target.value)
    }
    $("audition").onclick=async()=>{
        if(sampler.preview) return stopAudio()
        const clip=sampler.clip
        if(!clip||!await allowAudio()||!$("soundDesk").open||clip!==sampler.clip) return
        if(sampler.preview) return
        const first=+$("audioSeek").value,start=sampler.context.currentTime
        const node=scheduleSound(clip.file.subarray(44+first*blockBytes),start,1)
        sampler.preview=node
        const follow=()=>{
            if(sampler.preview!==node) return
            soundPosition(first+Math.floor((sampler.context.currentTime-start)*120))
            requestAnimationFrame(follow)
        }
        requestAnimationFrame(follow)
        $("audition").innerHTML=icon("pause")+"Stop"
    }
    $("saveAudio").onclick=()=>{
        const clip=sampler.clip
        if(clip) download(clip.file,safeName(clip.name)+".wav","audio/wav")
    }
    new ResizeObserver(plotSound).observe($("waveform"))
}
