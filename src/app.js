import {icon} from './icons.js'
import {mountMachines} from './machines.js'
import {Engine} from './engine.js'
import {editor} from './editor.js'
import {demo, loadPiano, pattern} from './piano.js'
import {capture} from './capture.js'

const $ = s=>document.querySelector(s)
const draw = mountMachines()
const engine = new Engine()
const slider = $('#speed')
const play = $('#play')
const source = $('#source')
const loops = []
let frame
const view = editor(engine,refresh)

function animate() {
  const times = engine.times
  draw(times,engine.level(),engine.playing)
  view.animate(times)
  if (engine.playing) frame=requestAnimationFrame(animate)
}

function refresh() {
  cancelAnimationFrame(frame)
  $('#route').hidden = !(engine.notes && engine.output)
  $('#route-name').textContent = engine.output?.name || 'MIDI output'
  play.innerHTML = engine.playing ? icon('pause')+'Pause' : icon('play')+'Play'
  animate()
}

function error(text='') {
  $('#error').hidden = !text
  $('#error').textContent = text
}

function choose(item) {
  engine.stop()
  source.value = String(loops.indexOf(item))
  $('#source-name').textContent = item.name
  view.load(item)
  play.disabled = false
  error()
}

function add(item) {
  const index = loops.push(item)-1
  source.add(new Option(item.name,index))
  choose(item)
}
source.onchange = () => choose(loops[source.value])

async function toggle() {
  if (play.disabled) return
  if (engine.playing) engine.pause()
  else {
    try {
      await engine.ready()
      engine.play()
      error()
    } catch { error('Could not start playback. Check the audio output and try again.') }
  }
  refresh()
}

play.onclick = toggle
$('#sync').onclick = () => {
  const playing = engine.playing
  engine.stop()
  if (playing) engine.play()
  refresh()
}
slider.oninput = () => {
  const value = Number(slider.value)/1000
  engine.speed(value)
  slider.style.setProperty('--p', (Number(slider.value)-950)+'%')
  $('#rate').textContent = value.toFixed(3)+'×'
  slider.setAttribute('aria-valuetext', $('#rate').textContent)
  $('#slower').disabled = slider.value===slider.min
  $('#faster').disabled = slider.value===slider.max
}
$('#slower').onclick = () => { slider.stepDown(); slider.oninput() }
$('#faster').onclick = () => { slider.stepUp(); slider.oninput() }
$('#rate').onclick = slider.ondblclick = () => { slider.value=1000; slider.oninput() }
slider.oninput()

document.querySelectorAll('.mute').forEach((el,i) => {
  el.onclick = () => {
    const muted = engine.mute(i)
    el.innerHTML = icon(muted ? 'muted':'sound')
    el.setAttribute('aria-pressed',String(muted))
    el.title = (muted ? 'Unmute':'Mute')+' Tape '+(i?'B':'A')
  }
})
$('#volume').oninput = e => {
  engine.setVolume(e.target.value/100)
  e.target.style.setProperty('--p',e.target.value+'%')
}

const expand = $('#expand')
if (!document.fullscreenEnabled) {
  expand.hidden = true
  $('.tools .divider').hidden = true
}
expand.onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch { error('Fullscreen is unavailable in this window.') }
}
document.onfullscreenchange = () => {
  expand.innerHTML = icon(document.fullscreenElement?'shrink':'expand')
  expand.title = document.fullscreenElement?'Exit fullscreen':'Enter fullscreen'
  expand.setAttribute('aria-label',expand.title)
}

$('#help').onclick = () => $('#guide').showModal()
document.querySelectorAll('.close').forEach(btn=>btn.onclick = ()=>btn.closest('dialog').close())
document.addEventListener('keydown', e => {
  if (e.altKey || e.ctrlKey || e.metaKey || e.repeat || $('dialog[open]') ||
      e.target.matches('input:not([type=range]),select')) return
  if (e.code==='Space' && !(e.target.matches('button:focus-visible') && e.target!==play)) {
    e.preventDefault()
    toggle()
  } else if (e.code==='KeyR') $('#sync').click()
})
window.addEventListener('pagehide',()=>{engine.stop(); refresh()})
document.addEventListener('visibilitychange',()=>{
  if (document.hidden && engine.playing && engine.notes) {
    engine.pause()
    refresh()
  }
})

$('#open').onclick = ()=>$('#file').click()
$('#file').onchange = async e => {
  const file = e.target.files[0]
  if (!file) return
  e.target.value=''
  if (file.size>40*1024*1024) return error('Choose an audio file smaller than 40 MB.')
  $('#open').disabled=true
  try {
    const ctx = new OfflineAudioContext(1,1,44100)
    const buffer=await ctx.decodeAudioData(await file.arrayBuffer())
    if (buffer.duration>120 || buffer.duration<.08) return error('Choose a clip between 0.08 seconds and two minutes long.')
    add({buffer,name:file.name,duration:buffer.duration})
  } catch { error('Could not read that audio file. Try a WAV or MP3 clip.') }
  finally { $('#open').disabled=false }
}

capture(engine,add,refresh)
$('#route').onclick = () => {
  engine.pause()
  engine.output=null
  refresh()
}

async function examples() {
  await loadPiano()
  const first = pattern('Piano pattern',[62,69,76,66,73,69,64,76,69,73,66,69],.2)
  const patterns = await Promise.all([
    demo(first),
    {...first, name:'Piano pattern (MIDI)'},
    demo(pattern('Broken chords',[[48,60],67,72,76,79,72,[53,62],69,74,77,81,69],.27)),
    demo(pattern('Five notes',[60,67,65,74,69],.16))
  ])
  patterns.forEach(item=>source.add(new Option(item.name,loops.push(item)-1)))
  if (!engine.take) choose(patterns[0])
}
examples().catch(()=>error('Could not load the piano examples. You can still record or import your own audio.'))
