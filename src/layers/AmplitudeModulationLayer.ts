import { WAVE_FREQUENCIES_HZ } from '../constants'
import { AudioLayer } from '../core/AudioLayer'
import type { AmplitudeModulationLayerConfig, AudioFilterOptions } from '../types'
import { clamp, configureFilter, rampAudioParam } from '../utils/audio'

export class AmplitudeModulationLayer extends AudioLayer {
  private readonly config: Required<
    Pick<
      AmplitudeModulationLayerConfig,
      'carrierFrequency' | 'modulationFrequency' | 'depth' | 'waveform'
    >
  > &
    AmplitudeModulationLayerConfig
  private carrier?: OscillatorNode
  private modulator?: OscillatorNode
  private modulationDepth?: GainNode
  private amplitude?: GainNode
  private filter?: BiquadFilterNode

  constructor(context: AudioContext, config: AmplitudeModulationLayerConfig = {}) {
    super(context, { volume: config.volume ?? 0.04 })
    this.config = {
      ...config,
      carrierFrequency: config.carrierFrequency ?? 220,
      modulationFrequency: config.modulationFrequency ?? WAVE_FREQUENCIES_HZ.theta,
      depth: clamp(config.depth ?? 0.25, 0, 1),
      waveform: config.waveform ?? 'sine',
    }
  }

  start(when = this.context.currentTime, fadeInSeconds = 0.8): void {
    if (this.started) {
      return
    }

    this.carrier = this.context.createOscillator()
    this.modulator = this.context.createOscillator()
    this.modulationDepth = this.context.createGain()
    this.amplitude = this.context.createGain()
    this.filter = this.context.createBiquadFilter()

    this.carrier.type = this.config.waveform
    this.carrier.frequency.setValueAtTime(this.config.carrierFrequency, when)
    this.modulator.type = 'sine'
    this.modulator.frequency.setValueAtTime(this.config.modulationFrequency, when)
    this.modulationDepth.gain.setValueAtTime(this.config.depth / 2, when)
    this.amplitude.gain.setValueAtTime(1 - this.config.depth / 2, when)
    configureFilter(this.filter, this.config.filter, when)

    this.modulator.connect(this.modulationDepth)
    this.modulationDepth.connect(this.amplitude.gain)
    this.carrier.connect(this.amplitude)
    this.amplitude.connect(this.filter)
    this.filter.connect(this.output)

    this.fadeIn(when, fadeInSeconds)
    this.carrier.start(when)
    this.modulator.start(when)
    this.started = true
  }

  stop(when = this.context.currentTime, fadeOutSeconds = 0.8): void {
    if (!this.started) {
      return
    }

    const stopAt = this.fadeOut(when, fadeOutSeconds)
    this.carrier?.stop(stopAt)
    this.modulator?.stop(stopAt)
    this.started = false
  }

  setCarrierFrequency(frequency: number, rampSeconds = 0.08): void {
    this.config.carrierFrequency = Math.max(20, frequency)

    if (this.carrier) {
      rampAudioParam(
        this.carrier.frequency,
        this.config.carrierFrequency,
        this.context.currentTime,
        rampSeconds,
      )
    }
  }

  setModulationFrequency(frequency: number, rampSeconds = 0.08): void {
    this.config.modulationFrequency = Math.max(0.01, frequency)

    if (this.modulator) {
      rampAudioParam(
        this.modulator.frequency,
        this.config.modulationFrequency,
        this.context.currentTime,
        rampSeconds,
      )
    }
  }

  setDepth(depth: number, rampSeconds = 0.08): void {
    this.config.depth = clamp(depth, 0, 1)
    const now = this.context.currentTime

    if (this.modulationDepth) {
      rampAudioParam(this.modulationDepth.gain, this.config.depth / 2, now, rampSeconds)
    }

    if (this.amplitude) {
      rampAudioParam(this.amplitude.gain, 1 - this.config.depth / 2, now, rampSeconds)
    }
  }

  setFilter(options: AudioFilterOptions, rampSeconds = 0.05): void {
    this.config.filter = {
      ...this.config.filter,
      ...options,
    }

    if (this.filter) {
      configureFilter(this.filter, this.config.filter, this.context.currentTime, rampSeconds)
    }
  }
}
