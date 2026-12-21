const samples = new Map()
const keys = ['C','Ds','Fs','A']

export async function loadPiano() {
  const decoder = new OfflineAudioContext(1, 1, 44100)
  await Promise.all(Array.from({length:13}, async (_,i) => {
    const pitch = 45+i*3
    const name = keys[pitch%12/3] + (Math.floor(pitch/12)-1)
    try {
      const res = await fetch(new URL(`../assets/piano/${name}.mp3`, import.meta.url))
      if (res.ok) samples.set(pitch, await decoder.decodeAudioData(await res.arrayBuffer()))
    } catch { /* Missing notes use a neighboring sample or an oscillator. */ }
  }))
}

export function voice(bus, pitch, velocity, when) {
  const ctx = bus.context
  const gain = ctx.createGain()
  const src = samples.size ? ctx.createBufferSource() : ctx.createOscillator()
  if (samples.size) {
    const nearest = [...samples.keys()].reduce((a,b) =>
      Math.abs(pitch-a) < Math.abs(pitch-b) ? a : b)
    src.buffer = samples.get(nearest)
    src.playbackRate.value = 2 ** ((pitch-nearest)/12)
  } else {
    src.frequency.value = 440 * 2 ** ((pitch-69)/12)
  }
  const level = velocity/127 * (samples.size ? 1.25 : .21)
  gain.gain.setValueAtTime(0, when)
  gain.gain.linearRampToValueAtTime(level, when+.003)
  src.connect(gain).connect(bus)
  src.start(when)
  return (end) => {
    end = Math.max(end,when+.005)
    gain.gain.setTargetAtTime(0, end, .035)
    src.stop(end+.19)
  }
}

export function pattern(name, pitches, step) {
  const notes = pitches.flatMap((v,i) => [v].flat().map(pitch=>({
    pitch, start: i*step, end: (i+.72)*step,
    velocity: i%4===0 ? 112 : i%3===0 ? 94 : 80
  })))
  return {name, notes, duration:Math.round(pitches.length*step*44100)/44100}
}

export async function demo({name, notes, duration}) {
  const frames = Math.round(duration*44100)
  // Play a warm-up lap so the final release rings across the splice.
  const ctx = new OfflineAudioContext(1, frames*2, 44100)
  for (let lap=0; lap<2; lap++) {
    for (const n of notes) {
      voice(ctx.destination, n.pitch, n.velocity, lap*duration+n.start)(lap*duration+n.end)
    }
  }
  const render = await ctx.startRendering()
  const buffer = ctx.createBuffer(1,frames,44100)
  buffer.copyToChannel(render.getChannelData(0).subarray(frames),0)
  return {name, buffer, duration:buffer.duration}
}
