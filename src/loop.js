export const clamp = (value, min, max) => Math.max(min, Math.min(value, max))
export const mod = (value, period) => ((value % period) + period) % period
export const offset = (times, length) => mod(times[1]-times[0]+length/2, length)-length/2

// Unwrapped times let us change B's rate without jumping or losing a lap.
export class TapeClock {
  rate = 1.01
  anchor = null
  position = [0,0]

  times(now) {
    const elapsed = this.anchor === null ? 0 : Math.max(0, now-this.anchor)
    return [this.position[0]+elapsed, this.position[1]+elapsed*this.rate]
  }
  play(when) { this.anchor = when }
  speed(rate, now) {
    if (this.anchor !== null) {
      this.position = this.times(now)
      this.anchor = Math.max(now, this.anchor)
    }
    this.rate = rate
  }
  pause(now) {
    this.position = this.times(now)
    this.anchor = null
  }
  rewind() {
    this.position = [0,0]
    this.anchor = null
  }
}

export function clipNotes(notes, start, end) {
  return notes.filter(n => n.start < end && n.end > start).map(n => ({
    ...n, start: Math.max(n.start, start)-start, end: Math.min(n.end, end)-start
  }))
}

// Events at the right boundary belong to the next scheduler window.
export function eventsBetween(notes, length, from, to) {
  const events = []
  for (let lap = Math.floor(from / length); lap * length < to; lap++) {
    for (const note of notes) {
      const time = lap*length + note.start
      if (time >= from && time < to) events.push({time, note})
    }
  }
  return events
}

export function bounds(take, start, end, edge) {
  const limit = take.duration
  const gap = Math.min(.08, limit)
  return edge === 'start'
    ? [clamp(start, 0, end-gap), end]
    : [start, clamp(end, start+gap, limit)]
}
