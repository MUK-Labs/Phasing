import {clamp, mod, offset, bounds} from './loop.js'

const $ = s=>document.querySelector(s)
const timeline = $('#timeline')
const wave = $('#wave')
const ruler = $('#ruler')
const handles = [...document.querySelectorAll('.handle')]
const fields = [$('#start'), $('#end')]
const heads = document.querySelectorAll('.head')
const length = $('#length')
const shift = $('#offset')
const seconds = v => v.toFixed(3)

function scale(width, duration) {
  const ideal = duration / Math.floor(width / 74 || 1)
  const base = 10 ** Math.floor(Math.log10(ideal))
  const step = [1,2,2.5,5,10].find(n => n*base >= ideal) * base
  const digits = step < .1 ? 3 : step < .5 ? 2 : 1
  const labels = []
  for (let t=0; t<duration-step*.7; t+=step) labels.push(t)
  labels.push(duration)
  ruler.replaceChildren(...labels.map(t => {
    const el = document.createElement('span')
    el.textContent = t.toFixed(digits)+'s'
    el.style.left = (100*t/duration)+'%'
    return el
  }))
  return step
}

function peaks(buffer, bars) {
  const levels = []
  let max = 0
  for (let i=0; i<bars; i++) {
    let v = 0
    for (let c=0; c<buffer.numberOfChannels; c++) {
      const data = buffer.getChannelData(c)
      const end = Math.floor((i+1)*data.length/bars)
      for (let j=Math.floor(i*data.length/bars); j<end; j++) v = Math.max(v, Math.abs(data[j]))
    }
    levels.push(v)
    max = Math.max(max, v)
  }
  return levels.map(v => max ? (v/max)**.72 : 0)
}

function render(take, start, end, cache) {
  const w = wave.clientWidth, h = wave.clientHeight
  const ctx=wave.getContext('2d')
  const ratio = window.devicePixelRatio || 1
  const x = t=>w*t/take.duration
  if (cache.width !== w || cache.height !== h || cache.ratio !== ratio) {
    wave.width = Math.round(w*ratio)
    wave.height = Math.round(h*ratio)
    ctx.scale(ratio,ratio)
    Object.assign(cache,{width:w,height:h,ratio,step:scale(w,take.duration)})
    if (take.buffer) cache.peaks = peaks(take.buffer,Math.floor(w/3.5))
    else {
      const p = take.notes.map(n=>n.pitch)
      cache.min = Math.min(...p)
      cache.range = Math.max(...p)-cache.min
    }
  }
  ctx.fillStyle = '#ecece8'
  ctx.fillRect(0,0,w,h)
  ctx.fillStyle = '#fbe6d8'
  ctx.fillRect(x(start),0,x(end-start),h)
  ctx.fillStyle = '#42332318'
  for (let t=0;t<take.duration;t+=cache.step) ctx.fillRect(Math.floor(x(t)),0,1,h)
  for (let t=0;t<take.duration;t+=cache.step/5) ctx.fillRect(Math.floor(x(t)),h-5,1,5)
  ctx.fillRect(0,h/2,w,1)
  if (take.buffer) {
    const bar = w/cache.peaks.length
    cache.peaks.forEach((v,i)=>{
      const left = bar*i+.5
      const size = Math.max(2, (h-13)*v)
      ctx.fillStyle = left<x(start) || left>x(end) ? '#adada6' : '#343430'
      ctx.fillRect(left,(h-size)/2,bar-.95,size)
    })
  } else {
    const unit = Math.min(12,(h-20)/(cache.range+1))
    take.notes.forEach(n => {
      const y = h/2 + (cache.range/2+cache.min-n.pitch)*unit
      ctx.fillStyle = n.end<=start || n.start>=end ? '#adada6' : '#343430'
      ctx.fillRect(x(n.start), y-unit*.38, Math.max(2,x(n.end-n.start)-1),Math.max(3,unit*.8))
    })
  }
}

export function editor(engine, refresh) {
  let take, start, end, cache, drag
  const draw = () => { if (take) render(take,start,end,cache) }
  new ResizeObserver(draw).observe(timeline)

  function set(a,b,commit=true) {
    start=a
    end=b
    const times = [start,end]
    handles.forEach((el,i) => {
      el.style.left = (times[i]/take.duration*100)+'%'
      const gap = Math.min(.08,take.duration)
      const min = i ? a+gap : 0, max = i ? take.duration : b-gap
      el.setAttribute('aria-valuenow',seconds(times[i]))
      el.setAttribute('aria-valuemin',seconds(min))
      el.setAttribute('aria-valuemax',seconds(max))
      el.setAttribute('aria-valuetext',seconds(times[i])+' seconds')
      fields[i].value = seconds(times[i])
      fields[i].min = seconds(min)
      fields[i].max = seconds(max)
    })
    length.textContent = seconds(end-start)+' s'
    draw()
    if (commit) {
      const playing = engine.playing
      engine.select(take,start,end)
      if (playing) engine.play()
      refresh()
    }
  }

  function adjust(edge, t, commit=true) {
    const v = Math.round(t*1000)/1000
    const bound = v >= Number(seconds(take.duration)) ? take.duration : v
    const [a,b] = bounds(take,edge==='start'?bound:start,edge==='end'?bound:end,edge)
    set(a,b,commit)
  }
  function time(e) {
    const box = timeline.getBoundingClientRect()
    return clamp((e.clientX-box.left)/box.width,0,1)*take.duration
  }
  timeline.addEventListener('pointerdown', e => {
    if (!take || e.button !== 0 || drag) return
    const t=time(e)
    let edge=e.target.closest('.handle')?.dataset.edge
    if (!edge && Math.min(Math.abs(t-start),Math.abs(t-end)) < take.duration*10/timeline.clientWidth) {
      edge = Math.abs(t-start)<Math.abs(t-end) ? 'start':'end'
    }
    drag = {id:e.pointerId,edge,time:t,x:e.clientX,a:start,b:end}
    timeline.setPointerCapture(e.pointerId)
  })
  timeline.addEventListener('pointermove', e => {
    if (drag?.id !== e.pointerId) return
    const t=time(e)
    if (drag.edge) adjust(drag.edge,t,false)
    else if (Math.abs(e.clientX-drag.x)>3 && Math.abs(t-drag.time)>=.08) {
      set(Math.min(t,drag.time),Math.max(t,drag.time),false)
    }
  })
  timeline.addEventListener('lostpointercapture', e=>{
    if (drag?.id !== e.pointerId) return
    if (start!==drag.a || end!==drag.b) set(start,end)
    drag=null
  })
  handles.forEach((el,i)=>{
    const edge = el.dataset.edge
    el.addEventListener('keydown', e=>{
      if (!take) return
      const dir = {ArrowLeft:-1,ArrowRight:1,ArrowDown:-1,ArrowUp:1}[e.key]
      if (!dir && !['Home','End'].includes(e.key)) return
      e.preventDefault()
      const v = dir ? (i?end:start)+dir*(e.shiftKey ? .01 : .001) : e.key==='Home'?0:take.duration
      adjust(edge,v)
    })
    const input=fields[i]
    input.addEventListener('change',()=>{
      if (take) adjust(edge,Number.isFinite(input.valueAsNumber)?input.valueAsNumber:(i?end:start))
    })
    input.addEventListener('keydown',e=>{ if (e.key==='Enter') input.blur() })
  })
  $('#all').onclick=()=>{ if (take) set(0,take.duration) }
  return {
    load(item) {
      cache={}
      take=item
      set(0,take.duration)
    },
    animate(times) {
      if (!take) return
      heads.forEach((head,i)=>{
        head.hidden = !engine.playing && !times[i]
        head.style.left = (engine.start+mod(times[i],engine.length))/take.duration*100+'%'
      })
      const ms = Math.round(1000*offset(times,engine.length))
      const value = (ms>0?'+':'')+ms+' ms'
      if (shift.textContent!==value) shift.textContent=value
    }
  }
}
