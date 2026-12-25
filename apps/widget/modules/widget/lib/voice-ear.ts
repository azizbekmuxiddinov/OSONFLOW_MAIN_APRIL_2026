import type { VoiceSound } from "@workspace/ui/lib/voice-orb"

const SILENCE: VoiceSound = { level: 0, tone: 0, air: 0 }
/** Below this it is the room, not a voice. */
const ROOM = 0.008
const LOWEST = 75
const HIGHEST = 420

/**
 * Listens to one side of a call and says how it sounds right now: how loud,
 * whether the voice is rising or falling, and how breathy. Loudness and pitch
 * are measured against that speaker, so a quiet voice and a deep one move the
 * ball as much as any other.
 */
export class VoiceEar {
  private analyser: AnalyserNode | null = null
  private context: AudioContext | null = null
  private wave = new Float32Array(2048)
  private loudest = 0.05
  private usual = 0
  private tone = 0
  private read = 0
  private last = SILENCE

  /** Hears a stream: the microphone, or a voice arriving over a call. */
  listenTo(stream: MediaStream) {
    this.stop()
    try {
      const context = new AudioContext()
      this.context = context
      // Made after a few awaits, a context can start paused.
      void context.resume().catch(() => {})
      this.join(context.createMediaStreamSource(stream))
    } catch {
      // The ball stays calm; the call itself does not depend on this.
    }
  }

  /** Hears sound that is already being played by an audio context. */
  join(node: AudioNode) {
    if (this.analyser?.context !== node.context) {
      this.analyser = node.context.createAnalyser()
      // About a twentieth of a second, whatever the rate.
      this.wave = new Float32Array(
        node.context.sampleRate > 30_000 ? 2048 : 1024
      )
      this.analyser.fftSize = this.wave.length
    }
    node.connect(this.analyser)
  }

  stop() {
    this.analyser = null
    void this.context?.close().catch(() => {})
    this.context = null
    this.loudest = 0.05
    this.usual = 0
    this.tone = 0
    this.last = SILENCE
  }

  now(): VoiceSound {
    const { analyser, wave } = this
    if (!analyser) return SILENCE
    // Asked more than once a frame, it answers the same.
    const time = performance.now()
    if (time - this.read < 6) return this.last
    this.read = time
    analyser.getFloatTimeDomainData(wave)

    let power = 0
    let edges = 0
    for (let i = 1; i < wave.length; i++) {
      const value = wave[i]!
      const step = value - wave[i - 1]!
      power += value * value
      edges += step * step
    }
    const volume = Math.sqrt(power / wave.length)
    if (volume < ROOM) {
      this.tone *= 0.9
      return (this.last = { level: 0, tone: this.tone, air: 0 })
    }
    this.loudest = Math.max(volume, this.loudest * 0.9985, 0.03)

    const pitch = this.pitch(analyser.context.sampleRate, power)
    if (pitch) {
      this.usual = this.usual
        ? this.usual + (pitch - this.usual) * 0.012
        : pitch
      // Half an octave is as far as a sentence usually bends.
      const bend = Math.log2(pitch / this.usual) * 2
      const next = Math.max(-1, Math.min(1, bend))
      this.tone += (next - this.tone) * 0.3
    }

    return (this.last = {
      level: Math.min(1, ((volume - ROOM) / this.loudest) ** 0.8),
      tone: this.tone,
      // An s changes direction far more often than an a.
      air: Math.min(1, Math.max(0, Math.sqrt(edges / power) - 0.12) * 2.2),
    })
  }

  /** The note of the voice in hertz, or 0 for a sound without one. */
  private pitch(rate: number, power: number) {
    const { wave } = this
    const skip = Math.max(1, Math.round(rate / 12_000))
    const steps = Math.floor(wave.length / skip)
    const first = Math.floor(rate / skip / HIGHEST)
    const last = Math.min(steps >> 1, Math.ceil(rate / skip / LOWEST))
    const span = steps - last
    const whole = (power / wave.length) * span
    let best = 0
    let found = 0
    for (let lag = first; lag <= last; lag++) {
      let match = 0
      for (let i = 0; i < span; i++)
        match += wave[i * skip]! * wave[(i + lag) * skip]!
      // A longer lag has to be clearly better, or it is an octave too low.
      if (match > best * 1.08) {
        best = match
        found = lag
      }
    }
    return best > whole * 0.45 ? rate / skip / found : 0
  }
}
