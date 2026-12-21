// The processor deliberately emits silence. A live microphone never feeds back
// through the speakers. Send mono PCM to the page in small batches.
class Recorder extends AudioWorkletProcessor {
  constructor() {
    super()
    this.block = new Float32Array(2048)
    this.used = 0
    this.remaining = 60 * sampleRate
    this.port.onmessage = () => this.finish()
  }

  finish() {
    if (this.used) this.port.postMessage(this.block.slice(0,this.used))
    this.port.postMessage(null)
    this.done = true
  }

  process(inputs) {
    if (this.done) return false
    const input = inputs[0][0]
    if (input) for (const sample of input) {
      this.block[this.used++] = sample
      if (this.used === this.block.length) {
        this.port.postMessage(this.block)
        this.used = 0
      }
      if (--this.remaining === 0) {
        this.finish()
        return false
      }
    }
    return true
  }
}
registerProcessor('capture-pcm',Recorder)
