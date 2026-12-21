import {clamp, mod, TapeClock, eventsBetween, clipNotes} from './loop.js'
import {voice} from './piano.js'

function splice(ctx, take, start, end) {
  const original = take.buffer
  const rate = original.sampleRate
  const offset = Math.round(start*rate)
  const length = Math.round(end*rate)-offset
  const cut = ctx.createBuffer(original.numberOfChannels,length,rate)
  const edge = Math.min(Math.floor(length/4), Math.floor(rate*.004))
  let peak = 0
  for (let ch=0; ch<cut.numberOfChannels; ch++) {
    const data = cut.getChannelData(ch)
    data.set(original.getChannelData(ch).subarray(offset,offset+length))
    for (let i=0; i<edge; i++) {
      data[i] *= i/edge
      data[length-1-i] *= i/edge
    }
    for (const sample of data) peak = Math.max(peak,Math.abs(sample))
  }
  // Bring soft microphone takes up without boosting near silence indefinitely.
  if (peak) {
    const scale = Math.min(20,.84/peak)
    for (let ch=0; ch<cut.numberOfChannels; ch++) {
      const data = cut.getChannelData(ch)
      for (let i=0;i<length;i++) data[i] *= scale
    }
  }
  return cut
}

export class Engine {
  clock = new TapeClock()
  muted = [false,false]
  volume = .75
  output = null
  length = 2.4
  get playing() { return this.clock.anchor !== null }
  get now() { return this.ctx?.currentTime ?? 0 }
  get times() { return this.clock.times(this.now) }

  async ready() {
    if (!this.ctx) {
      this.ctx = new AudioContext()
      this.master = this.ctx.createGain()
      this.master.gain.value = this.volume
      this.master.connect(this.ctx.destination)
      this.channels = [0,1].map(i => {
        const gain = this.ctx.createGain()
        gain.gain.value = this.muted[i] ? 0 : .49
        const pan = this.ctx.createStereoPanner()
        pan.pan.value = i ? .38 : -.38
        const meter = this.ctx.createAnalyser()
        meter.fftSize = 1024
        gain.connect(meter).connect(pan).connect(this.master)
        return {gain, meter, data:new Float32Array(meter.fftSize)}
      })
    }
    await this.ctx.resume()
  }

  level() {
    if (!this.playing) return [0,0]
    return this.channels.map((channel, i) => {
      if (this.output && this.notes) return this.muted[i] ? 0 : channel.velocity * Math.exp(-10*Math.max(0, this.now-channel.hit))
      channel.meter.getFloatTimeDomainData(channel.data)
      let peak = 0
      for (const sample of channel.data) peak = Math.max(peak, Math.abs(sample))
      return Math.min(1,peak*2)
    })
  }

  setVolume(value) {
    this.volume = value
    this.master?.gain.setTargetAtTime(value,this.now,.008)
  }

  mute(i) {
    this.muted[i] = !this.muted[i]
    this.channels?.[i].gain.gain.setTargetAtTime(this.muted[i] ? 0 : .49,this.now,.006)
    if (this.output && this.playing && this.notes) this.reschedule()
    return this.muted[i]
  }

  speed(value) {
    const now = this.now
    this.clock.speed(value,now)
    if (this.playing && !this.notes) this.channels[1].source.playbackRate.setValueAtTime(value,now)
  }

  select(take, start, end) {
    this.stop()
    this.take = take
    this.start = start
    this.end = end
    this.length = end-start
    this.notes = take.notes && clipNotes(take.notes, start, end)
    this.cut = null
  }

  play() {
    if (this.playing || !this.take) return
    const ctx = this.ctx
    if (!this.notes) {
      this.cut ??= splice(ctx,this.take,this.start,this.end)
      this.length = this.cut.duration
    }
    const when = this.now+.025
    this.clock.play(when)
    this.channels.forEach((channel,i) => {
      const bus = channel.bus = ctx.createGain()
      bus.gain.setValueAtTime(0,when)
      bus.gain.linearRampToValueAtTime(1,when+.004)
      bus.connect(channel.gain)
      const position = mod(this.clock.position[i],this.length)
      if (this.notes) {
        channel.until = this.clock.position[i]
        channel.hit = channel.velocity = 0
        for (const note of this.notes) {
          if (note.start < position && note.end > position) {
            this.note(i,note,when,note.end-position)
          }
        }
      } else {
        const source = channel.source = ctx.createBufferSource()
        source.buffer = this.cut
        source.loop = true
        source.playbackRate.value = i ? this.clock.rate : 1
        source.connect(bus)
        source.start(when,position)
      }
    })
    if (this.notes) {
      this.schedule()
      this.timer = setInterval(()=>this.schedule(),20)
    }
  }

  note(i, note, when, duration) {
    const channel = this.channels[i]
    const end = when+duration/(i ? this.clock.rate : 1)
    if (this.output) {
      if (this.muted[i] || !this.volume) return
      // Send each deck on a separate MIDI channel so note-offs don't cross.
      const stamp = performance.now() + (when-this.now)*1000
      const velocity = clamp(Math.round(note.velocity*this.volume),1,127)
      this.output.send([0x90+i,note.pitch,velocity],stamp)
      this.output.send([0x80+i,note.pitch,0],stamp+(end-when)*1000)
      channel.hit = when
      channel.velocity = velocity/127
    } else {
      voice(channel.bus,note.pitch,note.velocity,when)(end)
    }
  }

  schedule() {
    const now = this.now
    const ahead = this.clock.times(now+.09)
    this.clock.times(now).forEach((current,i) => {
      const channel = this.channels[i]
      const rate = i ? this.clock.rate : 1
      const from = Math.max(channel.until, current-.02*rate)
      const window = eventsBetween(this.notes,this.length,from,ahead[i])
      for (const {time,note} of window) {
        const at = Math.max(this.clock.anchor,now) + Math.max(0,(time-current)/rate)
        this.note(i,note,at,note.end-note.start)
      }
      channel.until = ahead[i]
    })
  }

  pause() {
    if (!this.playing) return
    const now = this.now
    this.clock.pause(now)
    clearInterval(this.timer)
    if (this.notes && this.output && this.output.state !== 'disconnected') {
      this.output.clear()
      for (let i=0;i<2;i++) {
        for (const pitch of new Set(this.notes.map(n=>n.pitch))) this.output.send([0x80+i,pitch,0])
      }
    }
    for (const channel of this.channels) {
      const bus = channel.bus
      bus.gain.cancelScheduledValues(now)
      bus.gain.setTargetAtTime(0,now,.003)
      channel.source?.stop(now+.018)
      channel.source = null
      setTimeout(()=>bus.disconnect(),50)
    }
  }

  reschedule() {
    this.pause()
    this.play()
  }

  stop() {
    this.pause()
    this.clock.rewind()
  }
}
