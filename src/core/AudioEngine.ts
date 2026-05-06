import { DEFAULT_FADE_SECONDS, DEFAULT_MASTER_VOLUME } from '../constants'
import { AmplitudeModulationLayer } from '../layers/AmplitudeModulationLayer'
import { BinauralBeatLayer } from '../layers/BinauralBeatLayer'
import { MusicLayer } from '../layers/MusicLayer'
import { NoiseLayer } from '../layers/NoiseLayer'
import { renderPresetToAudioBuffer, renderPresetToWavBlob } from '../render/offlineRenderer'
import type {
  AudioEngineOptions,
  BinauralFrequencyState,
  EngineMeterId,
  EnginePreset,
  EngineStartOptions,
  LayerId,
  MusicSource,
  OfflineRenderOptions,
  PresetInput,
} from '../types'
import { decodeAudioFromUrl, decodeAudioSource, normalizeGain } from '../utils/audio'
import { AudioLayer } from './AudioLayer'
import { Mixer } from './Mixer'
import { PresetManager } from './PresetManager'

export type AudioEngineState = 'idle' | 'starting' | 'playing' | 'paused' | 'stopped'

export class AudioEngine {
  readonly context: AudioContext
  readonly mixer: Mixer
  readonly presets: PresetManager
  private readonly layers = new Map<LayerId, AudioLayer>()
  private readonly autoConnectDestination: boolean
  private initialized = false
  private stateValue: AudioEngineState = 'idle'
  private presetValue?: EnginePreset
  private backgroundMusicBuffer?: AudioBuffer
  private binauralVolume?: number
  private noiseVolume?: number
  private amplitudeModulationVolume?: number
  private backgroundMusicVolume = 0.55
  private backgroundMusicLoop = true
  private readonly meters = new Map<
    EngineMeterId,
    { analyser: AnalyserNode; buffer: Float32Array<ArrayBuffer> }
  >()

  constructor(options: AudioEngineOptions = {}) {
    this.context = options.context ?? createAudioContext()
    this.autoConnectDestination = options.autoConnectDestination ?? true
    this.mixer = new Mixer(this.context, options.masterVolume ?? DEFAULT_MASTER_VOLUME)
    this.presets = new PresetManager()
  }

  get state(): AudioEngineState {
    return this.stateValue
  }

  get currentPreset(): EnginePreset | undefined {
    return this.presetValue
  }

  async init(): Promise<void> {
    if (this.initialized) {
      return
    }

    if (this.autoConnectDestination) {
      this.mixer.connect()
    }

    this.ensureMeters()

    this.initialized = true
  }

  async start(
    input: PresetInput = 'focus',
    options: EngineStartOptions = {},
  ): Promise<EnginePreset> {
    await this.init()
    await this.resumeContext()
    this.stop(0)

    const preset = this.presets.resolve(input)
    this.stateValue = 'starting'
    this.presetValue = preset
    this.mixer.setFilters(preset.mixer)
    this.mixer.setMasterVolume(preset.masterVolume ?? DEFAULT_MASTER_VOLUME, 0.02)

    const layers = await this.createLayers(preset, options)
    const startAt = this.context.currentTime + 0.03

    for (const [id, layer] of layers) {
      await layer.prepare()
      layer.connect(this.mixer.input)
      this.connectLayerMeter(id, layer)
      layer.start(startAt, options.fadeInSeconds ?? DEFAULT_FADE_SECONDS)
      this.layers.set(id, layer)
    }

    this.stateValue = 'playing'
    return preset
  }

  stop(fadeOutSeconds = DEFAULT_FADE_SECONDS): void {
    if (this.layers.size === 0) {
      this.stateValue = 'stopped'
      return
    }

    const when = this.context.currentTime

    for (const layer of this.layers.values()) {
      layer.stop(when, fadeOutSeconds)
    }

    this.layers.clear()
    this.stateValue = 'stopped'
  }

  async pause(): Promise<void> {
    if (this.context.state === 'running') {
      await this.context.suspend()
    }

    this.stateValue = 'paused'
  }

  async resume(): Promise<void> {
    await this.resumeContext()
    this.stateValue = this.layers.size > 0 ? 'playing' : 'idle'
  }

  connect(destination: AudioNode): void {
    this.mixer.connect(destination)
  }

  disconnect(): void {
    this.mixer.disconnect()
  }

  setMasterVolume(volume: number, rampSeconds = 0.05): void {
    this.mixer.setMasterVolume(volume, rampSeconds)
  }

  setLayerVolume(layerId: LayerId, volume: number, rampSeconds = 0.05): void {
    const layer = this.layers.get(layerId)

    if (!layer) {
      throw new Error(`Layer is not active: ${layerId}`)
    }

    layer.setVolume(volume, rampSeconds)
  }

  setBinauralVolume(volume: number, rampSeconds = 0.05): void {
    this.binauralVolume = normalizeGain(volume)
    this.getBinauralLayer()?.setVolume(this.binauralVolume, rampSeconds)
  }

  setNoiseVolume(volume: number, rampSeconds = 0.05): void {
    this.noiseVolume = normalizeGain(volume)
    this.getLayerIfActive('noise')?.setVolume(this.noiseVolume, rampSeconds)
  }

  setAmplitudeModulationVolume(volume: number, rampSeconds = 0.05): void {
    this.amplitudeModulationVolume = normalizeGain(volume)
    this.getLayerIfActive('amplitudeModulation')?.setVolume(
      this.amplitudeModulationVolume,
      rampSeconds,
    )
  }

  getActiveLayers(): LayerId[] {
    return [...this.layers.keys()]
  }

  getMeterLevel(meterId: EngineMeterId): number {
    const meter = this.meters.get(meterId)

    if (!meter) {
      return 0
    }

    meter.analyser.getFloatTimeDomainData(meter.buffer)

    let sum = 0

    for (const sample of meter.buffer) {
      sum += sample * sample
    }

    return Math.sqrt(sum / meter.buffer.length)
  }

  getMeterLevels(): Record<EngineMeterId, number> {
    return {
      generated: this.getMeterLevel('generated'),
      music: this.getMeterLevel('music'),
      master: this.getMeterLevel('master'),
    }
  }

  getBinauralFrequencies(): BinauralFrequencyState | undefined {
    return this.getBinauralLayer()?.getFrequencies()
  }

  setBinauralFrequencies(
    leftFrequency: number,
    rightFrequency: number,
    rampSeconds = 0.08,
  ): BinauralFrequencyState {
    const layer = this.getRequiredBinauralLayer()
    layer.setFrequencies(leftFrequency, rightFrequency, rampSeconds)
    return layer.getFrequencies()
  }

  setLeftEarFrequency(frequency: number, rampSeconds = 0.08): BinauralFrequencyState {
    const layer = this.getRequiredBinauralLayer()
    layer.setLeftFrequency(frequency, rampSeconds)
    return layer.getFrequencies()
  }

  setRightEarFrequency(frequency: number, rampSeconds = 0.08): BinauralFrequencyState {
    const layer = this.getRequiredBinauralLayer()
    layer.setRightFrequency(frequency, rampSeconds)
    return layer.getFrequencies()
  }

  async loadMusicFromUrl(url: string, fetchOptions?: RequestInit): Promise<AudioBuffer> {
    return decodeAudioFromUrl(this.context, url, fetchOptions)
  }

  async loadBackgroundMusic(source: MusicSource, fetchOptions?: RequestInit): Promise<AudioBuffer> {
    await this.init()
    const buffer = await decodeAudioSource(this.context, source, fetchOptions)
    this.backgroundMusicBuffer = buffer

    if (this.stateValue === 'playing') {
      this.replaceMusicLayer(buffer, 0.8)
    }

    return buffer
  }

  getBackgroundMusicBuffer(): AudioBuffer | undefined {
    return this.backgroundMusicBuffer
  }

  clearBackgroundMusic(fadeOutSeconds = 0.8): void {
    this.backgroundMusicBuffer = undefined
    const musicLayer = this.getMusicLayer()

    if (musicLayer) {
      musicLayer.stop(this.context.currentTime, fadeOutSeconds)
      this.layers.delete('music')
    }
  }

  setMusicVolume(volume: number, rampSeconds = 0.05): void {
    this.backgroundMusicVolume = normalizeGain(volume)
    this.getMusicLayer()?.setVolume(this.backgroundMusicVolume, rampSeconds)
  }

  setMusicLoop(loop: boolean): void {
    this.backgroundMusicLoop = loop
    this.getMusicLayer()?.setLoop(loop)
  }

  getMusicLayer(): MusicLayer | undefined {
    const layer = this.layers.get('music')
    return layer instanceof MusicLayer ? layer : undefined
  }

  async renderToAudioBuffer(
    options: OfflineRenderOptions,
    input: PresetInput = this.presetValue ?? 'focus',
  ): Promise<AudioBuffer> {
    const preset = this.presets.resolve(input)

    return renderPresetToAudioBuffer(preset, {
      ...options,
      binauralVolume: options.binauralVolume ?? this.binauralVolume,
      noiseVolume: options.noiseVolume ?? this.noiseVolume,
      amplitudeModulationVolume:
        options.amplitudeModulationVolume ?? this.amplitudeModulationVolume,
      musicBuffer: options.musicBuffer ?? this.backgroundMusicBuffer,
      musicVolume: options.musicVolume ?? this.backgroundMusicVolume,
      musicLoop: options.musicLoop ?? this.backgroundMusicLoop,
    })
  }

  async renderToWavBlob(
    options: OfflineRenderOptions,
    input: PresetInput = this.presetValue ?? 'focus',
  ): Promise<Blob> {
    const preset = this.presets.resolve(input)

    return renderPresetToWavBlob(preset, {
      ...options,
      binauralVolume: options.binauralVolume ?? this.binauralVolume,
      noiseVolume: options.noiseVolume ?? this.noiseVolume,
      amplitudeModulationVolume:
        options.amplitudeModulationVolume ?? this.amplitudeModulationVolume,
      musicBuffer: options.musicBuffer ?? this.backgroundMusicBuffer,
      musicVolume: options.musicVolume ?? this.backgroundMusicVolume,
      musicLoop: options.musicLoop ?? this.backgroundMusicLoop,
    })
  }

  async dispose(closeContext = false): Promise<void> {
    this.stop(0)
    this.disconnect()

    if (closeContext && this.context.state !== 'closed') {
      await this.context.close()
    }

    this.stateValue = 'idle'
  }

  private async createLayers(
    preset: EnginePreset,
    options: EngineStartOptions,
  ): Promise<Map<LayerId, AudioLayer>> {
    const layers = new Map<LayerId, AudioLayer>()

    if (preset.layers.binaural && preset.layers.binaural.enabled !== false) {
      layers.set(
        'binaural',
        new BinauralBeatLayer(this.context, {
          ...preset.layers.binaural,
          ...options.binauralFrequencies,
          volume: options.binauralVolume ?? this.binauralVolume ?? preset.layers.binaural.volume,
        }),
      )
    }

    if (preset.layers.noise?.enabled) {
      layers.set(
        'noise',
        new NoiseLayer(this.context, {
          ...preset.layers.noise,
          volume: options.noiseVolume ?? this.noiseVolume ?? preset.layers.noise.volume,
        }),
      )
    }

    if (preset.layers.amplitudeModulation?.enabled) {
      layers.set(
        'amplitudeModulation',
        new AmplitudeModulationLayer(this.context, {
          ...preset.layers.amplitudeModulation,
          volume:
            options.amplitudeModulationVolume ??
            this.amplitudeModulationVolume ??
            preset.layers.amplitudeModulation.volume,
        }),
      )
    }

    const optionMusicBuffer = options.musicSource
      ? await decodeAudioSource(this.context, options.musicSource, options.fetchOptions)
      : undefined
    const musicConfig = {
      ...preset.layers.music,
      buffer:
        options.musicBuffer ??
        optionMusicBuffer ??
        preset.layers.music?.buffer ??
        this.backgroundMusicBuffer,
      loop: options.musicLoop ?? preset.layers.music?.loop ?? this.backgroundMusicLoop,
      volume: options.musicVolume ?? preset.layers.music?.volume ?? this.backgroundMusicVolume,
    }

    if (options.musicUrl) {
      const musicLayer = await MusicLayer.fromUrl(
        this.context,
        options.musicUrl,
        musicConfig,
        options.fetchOptions,
      )
      layers.set('music', musicLayer)
    } else if (musicConfig.buffer) {
      layers.set('music', new MusicLayer(this.context, musicConfig))
    }

    return layers
  }

  private replaceMusicLayer(buffer: AudioBuffer, fadeInSeconds: number): void {
    const currentMusicLayer = this.getMusicLayer()

    if (currentMusicLayer) {
      currentMusicLayer.stop(this.context.currentTime, fadeInSeconds)
      this.layers.delete('music')
    }

    const musicLayer = new MusicLayer(this.context, {
      buffer,
      loop: this.backgroundMusicLoop,
      volume: this.backgroundMusicVolume,
    })
    musicLayer.connect(this.mixer.input)
    musicLayer.start(this.context.currentTime + 0.03, fadeInSeconds)
    this.layers.set('music', musicLayer)
  }

  private getBinauralLayer(): BinauralBeatLayer | undefined {
    const layer = this.layers.get('binaural')
    return layer instanceof BinauralBeatLayer ? layer : undefined
  }

  private getLayerIfActive(layerId: LayerId): AudioLayer | undefined {
    return this.layers.get(layerId)
  }

  private ensureMeters(): void {
    if (this.meters.size > 0) {
      return
    }

    const meterIds: EngineMeterId[] = ['generated', 'music', 'master']

    for (const meterId of meterIds) {
      const analyser = this.context.createAnalyser()
      analyser.fftSize = 1024
      analyser.smoothingTimeConstant = 0.35
      this.meters.set(meterId, {
        analyser,
        buffer: new Float32Array(analyser.fftSize) as Float32Array<ArrayBuffer>,
      })
    }

    const masterMeter = this.meters.get('master')

    if (masterMeter) {
      this.mixer.master.connect(masterMeter.analyser)
    }
  }

  private connectLayerMeter(layerId: LayerId, layer: AudioLayer): void {
    const meterId: EngineMeterId = layerId === 'music' ? 'music' : 'generated'
    const meter = this.meters.get(meterId)

    if (meter) {
      layer.output.connect(meter.analyser)
    }
  }

  private getRequiredBinauralLayer(): BinauralBeatLayer {
    const layer = this.getBinauralLayer()

    if (!layer) {
      throw new Error('Binaural layer is not active')
    }

    return layer
  }

  private async resumeContext(): Promise<void> {
    if (this.context.state === 'suspended') {
      await this.context.resume()
    }
  }
}

type AudioContextConstructor = new () => AudioContext

function createAudioContext(): AudioContext {
  const browserAudio = globalThis as typeof globalThis & {
    webkitAudioContext?: AudioContextConstructor
  }
  const AudioContextClass = browserAudio.AudioContext ?? browserAudio.webkitAudioContext

  if (!AudioContextClass) {
    throw new Error('AudioContext is not available in this environment')
  }

  return new AudioContextClass()
}
