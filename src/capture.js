import {icon} from './icons.js'
import {voice} from './piano.js'
import {clamp} from './loop.js'

const $ = s=>document.querySelector(s)
const modal = $('#capture')
const action = $('#take')
const counter = $('.counter')
const status = $('#status')
const keyboard = $('#keyboard')
const input = $('#input')
const output = $('#output')
const monitor = $('#monitor')
const keys = 'awsedftgyhujkolp;'
const noteNames = ['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B']

function message(text='') {
  $('#capture-error').textContent = text
  $('#capture-error').hidden = !text
}

function showClock(t) {
  counter.textContent = Math.floor(t/60)+':'+(t%60).toFixed(1).padStart(4,'0')
}

function scope(history) {
  const ctx=monitor.getContext('2d')
  const {width:w, height:h} = monitor
  ctx.clearRect(0,0,w,h)
  ctx.fillStyle = '#d85424'
  history.forEach((v,i)=>{
    const height=clamp(Math.sqrt(v)*h*1.6,2,h)
    ctx.fillRect(i*6,(h-height)/2,4,height)
  })
}

function pianoKeys(down,up) {
  for (let i=0;i<25;i++) {
    const pitch = 60+i
    const key = document.createElement('button')
    const name=noteNames[i%12]+Math.floor(4+i/12)
    if (name.includes('♯')) key.className='black'
    key.setAttribute('aria-label',name)
    key.dataset.pitch=pitch
    key.textContent=keys[i]?.toUpperCase() ?? ''
    key.onpointerdown = e=>{
      e.preventDefault()
      key.setPointerCapture(e.pointerId)
      down('touch'+e.pointerId,pitch,100)
    }
    key.onlostpointercapture = e=>up('touch'+e.pointerId)
    key.onkeydown = e=>{
      if (e.key===' ' || e.key==='Enter') {
        e.preventDefault()
        if (!e.repeat) down('key'+pitch,pitch,100)
      }
    }
    key.onkeyup = ()=>up('key'+pitch)
    keyboard.append(key)
  }
  modal.addEventListener('keydown',e=>{
    if ($('#instrument').hidden || e.altKey || e.ctrlKey || e.metaKey || e.target.matches('select')) return
    const i=keys.indexOf(e.key.toLowerCase())
    if (i<0) return
    e.preventDefault()
    if (!e.repeat) down('type'+i,60+i,100)
  })
  modal.addEventListener('keyup',e=>up('type'+keys.indexOf(e.key.toLowerCase())))
}

export function capture(engine,add,refresh) {
  let session, timer, worklet, micCount=0, pianoCount=0
  let access, device
  const held = new Map()
  const keyFor = pitch => keyboard.querySelector(`[data-pitch="${pitch}"]`)
  function down(id,pitch,velocity) {
    if (!session?.piano || !engine.ctx) return
    up(id)
    const now=engine.now
    const stop=voice(engine.master,pitch,velocity,now)
    const entry={pitch, stop}
    if (session.armed) {
      if (session.origin === undefined) {
        session.origin=now
        status.textContent='Recording piano. Stop at the end of your loop.'
        modal.classList.add('recording')
      }
      entry.note={pitch,velocity,start:now-session.origin}
      session.notes.push(entry.note)
    }
    held.set(id,entry)
    keyFor(pitch)?.classList.add('active')
  }
  function up(id) {
    const entry=held.get(id)
    if (!entry) return
    entry.stop(engine.now)
    if (entry.note) entry.note.end=Math.max(entry.note.start+.018,engine.now-session.origin)
    held.delete(id)
    if (![...held.values()].some(e=>e.pitch===entry.pitch)) keyFor(entry.pitch)?.classList.remove('active')
  }
  function release() { for (const id of held.keys()) up(id) }

  pianoKeys(down,up)
  window.addEventListener('blur',release)

  function setInput(port) {
    if (device) device.onmidimessage=null
    release()
    device=port
    if (!port) return
    port.onmidimessage = e=>{
      const [code,pitch,velocity] = e.data
      const type = code & 0xf0
      const id = 'midi'+(code & 15)+'-'+pitch
      if (type===0x90 && velocity>0) down(id,pitch,velocity)
      if (type===0x80 || (type===0x90 && !velocity)) up(id)
      if (type===0xb0 && (pitch===123 || pitch===120)) release()
    }
  }

  function devices() {
    const selected = input.value
    const pending = session?.piano ? session.outputId : engine.output?.id
    const inputs=[...access.inputs.values()].filter(p=>p.state==='connected')
    const outputs=[...access.outputs.values()].filter(p=>p.state==='connected')
    input.replaceChildren(new Option('On-screen keys only',''), ...inputs.map(port=>new Option(port.name,port.id)))
    output.replaceChildren(new Option('Built-in piano',''), ...outputs.map(port=>new Option(port.name,port.id)))
    input.value=selected && access.inputs.has(selected) ? selected : ''
    if (engine.output && !outputs.includes(engine.output)) {
      if (engine.notes) engine.stop()
      engine.output=null
      refresh()
    }
    output.value=outputs.some(port=>port.id===pending) ? pending : ''
    if (session?.piano && !session.armed) $('#cancel').textContent='Done'
    if (session?.piano && device!==access.inputs.get(input.value)) setInput(access.inputs.get(input.value))
    $('#midi-info').textContent = inputs.length+outputs.length ?
      'External playback sends Tape A on channel 1 and Tape B on channel 2. Live entry uses the built-in piano.' :
      'No MIDI devices detected. Connect one or play the keys above.'
  }
  input.onchange=()=>setInput(access.inputs.get(input.value))
  output.onchange=()=>{ session.outputId=output.value }
  function applyOutput() {
    if (access) engine.output=access.outputs.get(output.value) ?? null
    refresh()
  }
  $('#connect').onclick = async () => {
    if (!navigator.requestMIDIAccess) {
      message('Web MIDI is unavailable here. Try a supported browser such as Chrome, or use the on-screen keys.')
      return
    }
    try {
      access=await navigator.requestMIDIAccess()
      $('#connect').hidden=true
      $('#devices').hidden=false
      access.onstatechange=devices
      devices()
      if (access.inputs.size) {
        input.selectedIndex=1
        input.onchange()
      }
      message()
    } catch { message('Could not access MIDI devices. Check site permissions or use the on-screen keys.') }
  }

  function cleanup() {
    clearInterval(timer)
    release()
    setInput(null)
    session?.stream?.getTracks().forEach(track=>track.stop())
    session?.source?.disconnect()
    if (session?.node) {
      session.node.port.onmessage=null
      session.node.disconnect()
    }
    session=null
    modal.classList.remove('recording')
  }

  function finish(item) {
    cleanup()
    modal.close()
    add(item)
  }

  function endPiano() {
    release()
    const duration=clamp(engine.now-session.origin,.08,60)
    const notes=session.notes.filter(n=>n.start<duration).map(n=>({...n,end:Math.min(duration,n.end)}))
    applyOutput()
    finish({name:'Piano take '+(++pianoCount), duration, notes})
  }

  function recordPiano() {
    release()
    session.armed=true
    $('#cancel').textContent='Cancel'
    status.textContent='Ready. Recording starts with your first note.'
    action.innerHTML=icon('stop')+'Stop & use'
    action.onclick=()=>{
      if (!session.notes.length) status.textContent='Play a note first or choose Cancel.'
      else endPiano()
    }
    timer=setInterval(()=>{
      if (session?.origin === undefined) return
      const t=engine.now-session.origin
      showClock(t)
      if (t>=60) endPiano()
    },50)
  }

  async function recordAudio(current) {
    if (!navigator.mediaDevices?.getUserMedia || !engine.ctx.audioWorklet) {
      throw new Error('Use HTTPS or localhost in a browser with microphone support.')
    }
    status.textContent='Waiting for the microphone…'
    const ctx = engine.ctx
    const stream=await navigator.mediaDevices.getUserMedia({audio:{
      echoCancellation:false,noiseSuppression:false,autoGainControl:false,channelCount:1
    }})
    if (session!==current) {
      stream.getTracks().forEach(track=>track.stop())
      return
    }
    current.stream=stream
    if (!worklet) {
      await ctx.audioWorklet.addModule(new URL('./recorder.js',import.meta.url))
      worklet=true
    }
    if (session!==current) return
    current.source=ctx.createMediaStreamSource(stream)
    const node=current.node=new AudioWorkletNode(ctx,'capture-pcm',{channelCount:1,channelCountMode:'explicit'})
    const history=Array(150).fill(0)
    const blocks=[]
    let frames=0
    node.port.onmessage = ({data})=>{
      if (current!==session) return
      if (!data) {
        if (frames<ctx.sampleRate*.08) {
          cleanup()
          action.disabled=true
          status.textContent='Recording ended.'
          message('No audio captured. Close and try again with a longer take.')
          return
        }
        const buffer=ctx.createBuffer(1,frames,ctx.sampleRate)
        let at=0
        for (const block of blocks) {
          buffer.copyToChannel(block,0,at)
          at+=block.length
        }
        finish({name:'Recording '+(++micCount),buffer,duration:buffer.duration})
        return
      }
      blocks.push(data)
      frames+=data.length
      showClock(frames/ctx.sampleRate)
      let peak=0
      for (const sample of data) peak=Math.max(peak,Math.abs(sample))
      history.push(peak)
      history.shift()
      scope(history)
      if (frames>ctx.sampleRate*.08) action.disabled=false
    }
    current.source.connect(node).connect(ctx.destination)
    const stop=()=>{
      action.disabled=true
      node.port.postMessage('stop')
    }
    stream.getAudioTracks()[0].onended=stop
    action.onclick=stop
    status.textContent='Recording. Play a short phrase, then stop.'
    modal.classList.add('recording')
  }

  async function open(piano) {
    engine.pause()
    refresh()
    const current=session={piano, notes:[], outputId:engine.output?.id}
    $('#cancel').textContent='Cancel'
    $('#instrument').hidden=!piano
    $('#microphone').hidden=piano
    $('#capture-title').textContent=piano?'Piano / MIDI':'Record audio'
    action.innerHTML=piano?'Start recording':icon('stop')+'Stop & use'
    status.textContent=piano?'Try a few notes, then start recording.':'Starting microphone…'
    action.disabled=true
    message()
    scope([])
    showClock(0)
    modal.showModal()
    try {
      await engine.ready()
      if (current!==session) return
      if (piano) {
        if (access) devices()
        action.disabled=false
        action.onclick=recordPiano
      } else await recordAudio(current)
    } catch (e) {
      if (current!==session) return
      cleanup()
      action.disabled=true
      status.textContent=''
      message(e.name==='NotAllowedError' ? 'Microphone access was denied. Allow it in your browser’s site settings and try again.' :
        e.name==='NotFoundError' ? 'No microphone found. Connect a microphone and try again.' :
          'Recording could not start. '+e.message)
    }
  }
  $('#record').onclick=()=>open(false)
  $('#piano').onclick=()=>open(true)
  $('#cancel').onclick=()=>{
    if (session?.piano && !session.armed) applyOutput()
    modal.close()
  }
  modal.addEventListener('close',cleanup)
  window.addEventListener('pagehide',()=>{ if (modal.open) {cleanup(); modal.close()} })
}
