import { AudioLayer } from '../core/AudioLayer'
import type { AudioFilterOptions, NoiseColor, NoiseLayerConfig } from '../types'
import { configureFilter, rampAudioParam, rampAudioParamFromValue } from '../utils/audio'
import { getNoiseWorkletName, registerNoiseWorklet } from '../worklets/noiseWorklet'

export class NoiseLayer extends AudioLayer {
  private readonly config: Required<Pick<NoiseLayerConfig, 'color' | 'worklet'>> & NoiseLayerConfig
  private source?: AudioBufferSourceNode
  private worklet?: AudioWorkletNode
  private filter?: BiquadFilterNode
  private workletReady = false
  private cleanupTimer?: ReturnType<typeof globalThis.setTimeout>

  constructor(context: AudioContext, config: NoiseLayerConfig = {}) {
    super(context, { volume: config.volume ?? 0.15 })
    this.config = {
      ...config,
      color: config.color ?? 'pink',
      worklet: config.worklet ?? true,
    }
  }

  async prepare(): Promise<void> {
    if (!this.config.worklet) {
      return
    }

    try {
      await registerNoiseWorklet(this.context)
      this.workletReady = true
    } catch {
      this.workletReady = false
    }
  }

  start(when = this.context.currentTime, fadeInSeconds = 0.8): void {
    if (this.started) {
      return
    }

    if (this.cleanupTimer) {
      globalThis.clearTimeout(this.cleanupTimer)
      this.cleanupTimer = undefined
    }

    this.filter = this.context.createBiquadFilter()
    configureFilter(this.filter, this.config.filter, when)

    if (this.workletReady) {
      this.worklet = new AudioWorkletNode(this.context, getNoiseWorkletName(), {
        numberOfInputs: 0,
        numberOfOutputs: 1,
        outputChannelCount: [2],
        parameterData: {
          volume: 1,
        },
      })
      this.worklet.port.postMessage({ type: 'set-color', color: this.config.color })
      this.worklet.connect(this.filter)
    } else {
      this.startBufferSource(when)
    }

    this.filter.connect(this.output)
    this.fadeIn(when, fadeInSeconds)
    this.started = true
  }

  stop(when = this.context.currentTime, fadeOutSeconds = 0.8): void {
    if (!this.started) {
      return
    }

    const stopAt = this.fadeOut(when, fadeOutSeconds)
    this.stopBufferSource(stopAt)

    if (this.worklet) {
      const worklet = this.worklet
      const filter = this.filter
      globalThis.setTimeout(
        () => {
          worklet.disconnect()
          filter?.disconnect()
        },
        Math.max(0, fadeOutSeconds) * 1_000,
      )
    }

    this.started = false
  }

  setColor(color: NoiseColor): void {
    this.config.color = color

    if (this.worklet) {
      this.worklet.port.postMessage({ type: 'set-color', color })
      return
    }

    if (!this.started || !this.filter) {
      return
    }

    const now = this.context.currentTime
    const switchAt = now + 0.08

    rampAudioParam(this.output.gain, 0, now, 0.08)
    this.stopBufferSource(switchAt)
    this.startBufferSource(switchAt)
    rampAudioParamFromValue(this.output.gain, 0, this.volume, switchAt, 0.08)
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

  private startBufferSource(when: number): void {
    if (!this.filter) {
      return
    }

    this.source = this.context.createBufferSource()
    this.source.buffer = createNoiseBuffer(this.context, this.config.color)
    this.source.loop = true
    this.source.connect(this.filter)
    this.source.start(when)
  }

  private stopBufferSource(when: number): void {
    if (!this.source) {
      return
    }

    const source = this.source

    try {
      source.stop(when)
    } catch {
      source.disconnect()
    }

    this.cleanupTimer = globalThis.setTimeout(
      () => {
        source.disconnect()
      },
      Math.max(0, when - this.context.currentTime) * 1_000,
    )
    this.source = undefined
  }
}

function createNoiseBuffer(context: AudioContext, color: NoiseColor): AudioBuffer {
  const seconds = 2
  const buffer = context.createBuffer(2, context.sampleRate * seconds, context.sampleRate)

  for (let channelIndex = 0; channelIndex < buffer.numberOfChannels; channelIndex += 1) {
    const channel = buffer.getChannelData(channelIndex)
    fillNoise(channel, color)
  }

  return buffer
}

function fillNoise(channel: Float32Array, color: NoiseColor): void {
  let pink0 = 0
  let pink1 = 0
  let pink2 = 0
  let pink3 = 0
  let pink4 = 0
  let pink5 = 0
  let pink6 = 0
  let brown = 0

  for (let sampleIndex = 0; sampleIndex < channel.length; sampleIndex += 1) {
    const white = Math.random() * 2 - 1

    if (color === 'white') {
      channel[sampleIndex] = white * 0.4
      continue
    }

    if (color === 'brown') {
      brown = (brown + 0.02 * white) / 1.02
      channel[sampleIndex] = brown * 1.4
      continue
    }

    pink0 = 0.99886 * pink0 + white * 0.0555179
    pink1 = 0.99332 * pink1 + white * 0.0750759
    pink2 = 0.969 * pink2 + white * 0.153852
    pink3 = 0.8665 * pink3 + white * 0.3104856
    pink4 = 0.55 * pink4 + white * 0.5329522
    pink5 = -0.7616 * pink5 - white * 0.016898
    channel[sampleIndex] =
      (pink0 + pink1 + pink2 + pink3 + pink4 + pink5 + pink6 + white * 0.5362) * 0.05
    pink6 = white * 0.115926
  }
}
