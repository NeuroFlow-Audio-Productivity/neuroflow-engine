import { WAVE_FREQUENCIES_HZ } from '../constants'
import { AudioLayer } from '../core/AudioLayer'
import type {
  AudioFilterOptions,
  BinauralBeatLayerConfig,
  BinauralFrequencyState,
  WaveBand,
} from '../types'
import {
  analyzeBinauralFrequencies,
  configureFilter,
  resolveBeatFrequency,
  resolveBinauralFrequencies,
  rampAudioParam,
} from '../utils/audio'

export class BinauralBeatLayer extends AudioLayer {
  private readonly config: Required<
    Pick<BinauralBeatLayerConfig, 'carrierFrequency' | 'wave' | 'waveform'>
  > &
    BinauralBeatLayerConfig
  private leftOscillator?: OscillatorNode
  private rightOscillator?: OscillatorNode
  private leftGain?: GainNode
  private rightGain?: GainNode
  private merger?: ChannelMergerNode
  private filter?: BiquadFilterNode

  constructor(context: AudioContext, config: BinauralBeatLayerConfig = {}) {
    super(context, { volume: config.volume ?? 0.25 })
    this.config = {
      ...config,
      carrierFrequency: config.carrierFrequency ?? 180,
      wave: config.wave ?? 'theta',
      waveform: config.waveform ?? 'sine',
    }
  }

  get beatFrequency(): number {
    return this.getFrequencies().beatFrequency
  }

  getFrequencies(): BinauralFrequencyState {
    if (this.config.leftFrequency !== undefined && this.config.rightFrequency !== undefined) {
      return analyzeBinauralFrequencies(this.config.leftFrequency, this.config.rightFrequency)
    }

    const beatFrequency = resolveBeatFrequency(
      this.config.wave,
      this.config.beatFrequency ?? WAVE_FREQUENCIES_HZ[this.config.wave],
    )
    const frequencies = resolveBinauralFrequencies(this.config.carrierFrequency, beatFrequency)

    return analyzeBinauralFrequencies(frequencies.leftFrequency, frequencies.rightFrequency)
  }

  start(when = this.context.currentTime, fadeInSeconds = 0.8): void {
    if (this.started) {
      return
    }

    const { leftFrequency, rightFrequency } = this.getFrequencies()

    this.leftOscillator = this.context.createOscillator()
    this.rightOscillator = this.context.createOscillator()
    this.leftGain = this.context.createGain()
    this.rightGain = this.context.createGain()
    this.merger = this.context.createChannelMerger(2)
    this.filter = this.context.createBiquadFilter()

    this.leftOscillator.type = this.config.waveform
    this.rightOscillator.type = this.config.waveform
    this.leftOscillator.frequency.setValueAtTime(leftFrequency, when)
    this.rightOscillator.frequency.setValueAtTime(rightFrequency, when)
    this.leftGain.gain.setValueAtTime(0.5, when)
    this.rightGain.gain.setValueAtTime(0.5, when)
    this.merger.channelInterpretation = 'discrete'
    configureFilter(this.filter, this.config.filter, when)

    this.leftOscillator.connect(this.leftGain)
    this.rightOscillator.connect(this.rightGain)
    this.leftGain.connect(this.merger, 0, 0)
    this.rightGain.connect(this.merger, 0, 1)
    this.merger.connect(this.filter)
    this.filter.connect(this.output)

    this.fadeIn(when, fadeInSeconds)
    this.leftOscillator.start(when)
    this.rightOscillator.start(when)
    this.started = true
  }

  stop(when = this.context.currentTime, fadeOutSeconds = 0.8): void {
    if (!this.started) {
      return
    }

    const stopAt = this.fadeOut(when, fadeOutSeconds)
    this.leftOscillator?.stop(stopAt)
    this.rightOscillator?.stop(stopAt)
    this.started = false
  }

  setCarrierFrequency(frequency: number, rampSeconds = 0.08): void {
    const beatFrequency = this.getFrequencies().beatFrequency
    const next = resolveBinauralFrequencies(Math.max(20, frequency), beatFrequency)
    this.setFrequencies(next.leftFrequency, next.rightFrequency, rampSeconds)
  }

  setBeatFrequency(beatFrequency: number, rampSeconds = 0.08): void {
    const carrierFrequency = this.getFrequencies().carrierFrequency
    const next = resolveBinauralFrequencies(
      carrierFrequency,
      resolveBeatFrequency(this.config.wave, beatFrequency),
    )
    this.setFrequencies(next.leftFrequency, next.rightFrequency, rampSeconds)
  }

  setWave(wave: WaveBand, beatFrequency = WAVE_FREQUENCIES_HZ[wave], rampSeconds = 0.08): void {
    this.config.wave = wave
    const next = resolveBinauralFrequencies(
      this.getFrequencies().carrierFrequency,
      resolveBeatFrequency(wave, beatFrequency),
    )
    this.setFrequencies(next.leftFrequency, next.rightFrequency, rampSeconds)
  }

  setFrequencies(leftFrequency: number, rightFrequency: number, rampSeconds = 0.08): void {
    const frequencies = analyzeBinauralFrequencies(leftFrequency, rightFrequency)

    this.config.leftFrequency = frequencies.leftFrequency
    this.config.rightFrequency = frequencies.rightFrequency
    this.config.carrierFrequency = frequencies.carrierFrequency
    this.config.beatFrequency = frequencies.beatFrequency
    this.updateOscillatorFrequencies(rampSeconds)
  }

  setLeftFrequency(frequency: number, rampSeconds = 0.08): void {
    this.setFrequencies(frequency, this.getFrequencies().rightFrequency, rampSeconds)
  }

  setRightFrequency(frequency: number, rampSeconds = 0.08): void {
    this.setFrequencies(this.getFrequencies().leftFrequency, frequency, rampSeconds)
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

  setEarGain(side: 'left' | 'right', gain: number, rampSeconds = 0.03): void {
    const targetGain = Math.min(1, Math.max(0, gain))
    const earGain = side === 'left' ? this.leftGain : this.rightGain

    if (earGain) {
      rampAudioParam(earGain.gain, targetGain, this.context.currentTime, rampSeconds)
    }
  }

  private updateOscillatorFrequencies(rampSeconds: number): void {
    if (!this.leftOscillator || !this.rightOscillator) {
      return
    }

    const { leftFrequency, rightFrequency } = this.getFrequencies()
    const now = this.context.currentTime

    rampAudioParam(this.leftOscillator.frequency, leftFrequency, now, rampSeconds)
    rampAudioParam(this.rightOscillator.frequency, rightFrequency, now, rampSeconds)
  }
}
