import { DEFAULT_MASTER_VOLUME } from '../constants'
import type { MixerFilterConfig } from '../types'
import { clamp, rampAudioParam } from '../utils/audio'

export class Mixer {
  readonly context: AudioContext
  readonly input: GainNode
  readonly highpass: BiquadFilterNode
  readonly lowpass: BiquadFilterNode
  readonly master: GainNode
  private connectedDestination?: AudioNode

  constructor(context: AudioContext, masterVolume = DEFAULT_MASTER_VOLUME) {
    this.context = context
    this.input = context.createGain()
    this.highpass = context.createBiquadFilter()
    this.lowpass = context.createBiquadFilter()
    this.master = context.createGain()

    this.highpass.type = 'highpass'
    this.highpass.frequency.value = 20
    this.lowpass.type = 'lowpass'
    this.lowpass.frequency.value = 18_000
    this.master.gain.value = clamp(masterVolume, 0, 1)

    this.input.connect(this.highpass)
    this.highpass.connect(this.lowpass)
    this.lowpass.connect(this.master)
  }

  connect(destination: AudioNode = this.context.destination): void {
    if (this.connectedDestination) {
      this.disconnect()
    }

    this.master.connect(destination)
    this.connectedDestination = destination
  }

  disconnect(): void {
    this.master.disconnect()
    this.connectedDestination = undefined
  }

  setMasterVolume(volume: number, rampSeconds = 0.05): void {
    rampAudioParam(this.master.gain, clamp(volume, 0, 1), this.context.currentTime, rampSeconds)
  }

  setFilters(config: MixerFilterConfig = {}): void {
    this.highpass.frequency.value = config.highpassFrequency ?? 20
    this.lowpass.frequency.value = config.lowpassFrequency ?? 18_000
  }
}
