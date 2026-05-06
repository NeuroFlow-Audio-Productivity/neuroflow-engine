import { DEFAULT_FADE_SECONDS } from '../constants'
import type { AudioLayerOptions } from '../types'
import { normalizeGain, rampAudioParam } from '../utils/audio'

export abstract class AudioLayer {
  readonly context: AudioContext
  readonly output: GainNode
  protected started = false
  protected volume = 1

  constructor(context: AudioContext, options: AudioLayerOptions = {}) {
    this.context = context
    this.output = context.createGain()
    this.volume = normalizeGain(options.volume)
    this.output.gain.value = this.volume
  }

  get isStarted(): boolean {
    return this.started
  }

  async prepare(): Promise<void> {
    await Promise.resolve()
  }

  connect(destination: AudioNode): void {
    this.output.connect(destination)
  }

  disconnect(): void {
    this.output.disconnect()
  }

  setVolume(volume: number, rampSeconds = 0.03): void {
    this.volume = normalizeGain(volume)
    rampAudioParam(this.output.gain, this.volume, this.context.currentTime, rampSeconds)
  }

  protected fadeIn(when: number, fadeSeconds = DEFAULT_FADE_SECONDS): void {
    const targetVolume = this.volume
    this.output.gain.cancelScheduledValues(when)
    this.output.gain.setValueAtTime(0, when)
    this.output.gain.linearRampToValueAtTime(targetVolume, when + Math.max(0, fadeSeconds))
  }

  protected fadeOut(when: number, fadeSeconds = DEFAULT_FADE_SECONDS): number {
    const stopAt = when + Math.max(0, fadeSeconds)
    rampAudioParam(this.output.gain, 0, when, fadeSeconds)
    return stopAt
  }

  abstract start(when?: number, fadeInSeconds?: number): void

  abstract stop(when?: number, fadeOutSeconds?: number): void

  dispose(): void {
    if (this.started) {
      this.stop(this.context.currentTime, 0)
    }

    this.disconnect()
  }
}
