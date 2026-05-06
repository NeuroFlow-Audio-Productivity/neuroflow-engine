import { AudioLayer } from '../core/AudioLayer'
import type { AudioFilterOptions, MusicLayerConfig, MusicSource } from '../types'
import {
  configureFilter,
  decodeAudioFromUrl,
  decodeAudioSource,
  rampAudioParam,
} from '../utils/audio'

export class MusicLayer extends AudioLayer {
  private readonly config: Required<Pick<MusicLayerConfig, 'loop' | 'playbackRate'>> &
    MusicLayerConfig
  private source?: AudioBufferSourceNode
  private readonly filter: BiquadFilterNode
  private pauseOffset = 0
  private startedAt = 0
  private stopTimer?: ReturnType<typeof globalThis.setTimeout>

  constructor(context: AudioContext, config: MusicLayerConfig = {}) {
    super(context, { volume: config.volume ?? 0.25 })
    this.config = {
      ...config,
      loop: config.loop ?? true,
      playbackRate: config.playbackRate ?? 1,
    }
    this.filter = context.createBiquadFilter()
    configureFilter(this.filter, this.config.filter, context.currentTime)
    this.filter.connect(this.output)
  }

  static async fromUrl(
    context: AudioContext,
    url: string,
    config: Omit<MusicLayerConfig, 'buffer'> = {},
    fetchOptions?: RequestInit,
  ): Promise<MusicLayer> {
    const buffer = await decodeAudioFromUrl(context, url, fetchOptions)
    return new MusicLayer(context, { ...config, buffer })
  }

  get buffer(): AudioBuffer | undefined {
    return this.config.buffer
  }

  get loop(): boolean {
    return this.config.loop
  }

  async load(source: MusicSource, fetchOptions?: RequestInit): Promise<AudioBuffer> {
    const buffer = await decodeAudioSource(this.context, source, fetchOptions)

    if (this.started) {
      this.stop(0)
    }

    this.config.buffer = buffer
    this.pauseOffset = 0
    return buffer
  }

  async loadFile(file: Blob): Promise<AudioBuffer> {
    return this.load(file)
  }

  start(when = this.context.currentTime, fadeInSeconds = 1.2): void {
    if (this.started) {
      return
    }

    if (!this.config.buffer) {
      throw new Error('MusicLayer requires a loaded AudioBuffer before start()')
    }

    const offset = normalizeOffset(this.pauseOffset, this.config.buffer.duration, this.config.loop)
    this.source = this.createSource(when)
    this.source.start(when, offset)
    this.startedAt = when - offset / this.config.playbackRate
    this.fadeIn(when, fadeInSeconds)
    this.started = true
  }

  stop(when = this.context.currentTime, fadeOutSeconds = 1.2): void {
    if (!this.started) {
      return
    }

    const stopAt = this.fadeOut(when, fadeOutSeconds)
    this.pauseOffset = 0
    this.stopSource(stopAt)
    this.started = false
  }

  pause(when = this.context.currentTime, fadeOutSeconds = 0.4): void {
    if (!this.started) {
      return
    }

    this.pauseOffset = this.getPlaybackOffset(when)
    const stopAt = this.fadeOut(when, fadeOutSeconds)
    this.stopSource(stopAt)
    this.started = false
  }

  setLoop(loop: boolean): void {
    this.config.loop = loop

    if (this.source) {
      this.source.loop = loop
    }
  }

  setPlaybackRate(playbackRate: number, rampSeconds = 0.08): void {
    const safePlaybackRate = Math.max(0.01, playbackRate)

    if (!this.started) {
      this.config.playbackRate = safePlaybackRate
      return
    }

    this.pauseOffset = this.getPlaybackOffset(this.context.currentTime)
    this.startedAt = this.context.currentTime - this.pauseOffset / safePlaybackRate
    this.config.playbackRate = safePlaybackRate

    if (this.source) {
      rampAudioParam(
        this.source.playbackRate,
        safePlaybackRate,
        this.context.currentTime,
        rampSeconds,
      )
    }
  }

  setFilter(options: AudioFilterOptions, rampSeconds = 0.05): void {
    this.config.filter = {
      ...this.config.filter,
      ...options,
    }
    configureFilter(this.filter, this.config.filter, this.context.currentTime, rampSeconds)
  }

  private createSource(when: number): AudioBufferSourceNode {
    const source = this.context.createBufferSource()

    source.buffer = this.config.buffer ?? null
    source.loop = this.config.loop
    source.playbackRate.setValueAtTime(this.config.playbackRate, when)
    source.connect(this.filter)
    source.addEventListener('ended', () => {
      if (this.source !== source) {
        return
      }

      source.disconnect()
      this.source = undefined

      if (this.started && !this.config.loop) {
        this.started = false
        this.pauseOffset = 0
      }
    })

    return source
  }

  private stopSource(when: number): void {
    if (!this.source) {
      return
    }

    if (this.stopTimer) {
      globalThis.clearTimeout(this.stopTimer)
      this.stopTimer = undefined
    }

    const source = this.source
    this.source = undefined

    try {
      source.stop(when)
    } catch {
      source.disconnect()
      return
    }

    this.stopTimer = globalThis.setTimeout(
      () => {
        source.disconnect()
      },
      Math.max(0, when - this.context.currentTime) * 1_000,
    )
  }

  private getPlaybackOffset(when: number): number {
    if (!this.config.buffer) {
      return 0
    }

    const elapsed = Math.max(0, when - this.startedAt) * this.config.playbackRate
    return normalizeOffset(elapsed, this.config.buffer.duration, this.config.loop)
  }
}

function normalizeOffset(offset: number, duration: number, loop: boolean): number {
  if (duration <= 0) {
    return 0
  }

  if (loop) {
    return offset % duration
  }

  return Math.min(offset, duration)
}
