export type NeuroIntent = 'focus' | 'relax' | 'sleep'

export type WaveBand = 'beta' | 'theta' | 'delta'

export type NoiseColor = 'white' | 'pink' | 'brown'

export type OscillatorWaveform = OscillatorType

export interface AudioLayerOptions {
  volume?: number
}

export interface AudioFilterOptions {
  type?: BiquadFilterType
  frequency?: number
  q?: number
  gain?: number
}

export interface BinauralBeatLayerConfig extends AudioLayerOptions {
  enabled?: boolean
  leftFrequency?: number
  rightFrequency?: number
  carrierFrequency?: number
  beatFrequency?: number
  wave?: WaveBand
  waveform?: OscillatorWaveform
  filter?: AudioFilterOptions
}

export interface BinauralFrequencyInput {
  leftFrequency: number
  rightFrequency: number
}

export interface BinauralFrequencyState extends BinauralFrequencyInput {
  carrierFrequency: number
  beatFrequency: number
}

export interface NoiseLayerConfig extends AudioLayerOptions {
  enabled?: boolean
  color?: NoiseColor
  filter?: AudioFilterOptions
  worklet?: boolean
}

export interface MusicLayerConfig extends AudioLayerOptions {
  enabled?: boolean
  buffer?: AudioBuffer
  loop?: boolean
  playbackRate?: number
  filter?: AudioFilterOptions
}

export type MusicSource = AudioBuffer | ArrayBuffer | Blob | string

export type EngineMeterId = 'generated' | 'music' | 'master'

export interface AmplitudeModulationLayerConfig extends AudioLayerOptions {
  enabled?: boolean
  carrierFrequency?: number
  modulationFrequency?: number
  depth?: number
  waveform?: OscillatorWaveform
  filter?: AudioFilterOptions
}

export interface MixerFilterConfig {
  highpassFrequency?: number
  lowpassFrequency?: number
}

export interface EnginePreset {
  id: string
  name: string
  intent: NeuroIntent
  wave: WaveBand
  description?: string
  durationMinutes?: number
  masterVolume?: number
  mixer?: MixerFilterConfig
  layers: {
    binaural?: BinauralBeatLayerConfig
    noise?: NoiseLayerConfig
    music?: MusicLayerConfig
    amplitudeModulation?: AmplitudeModulationLayerConfig
  }
}

export type PresetInput = NeuroIntent | string | EnginePreset

export interface EngineStartOptions {
  fadeInSeconds?: number
  binauralFrequencies?: BinauralFrequencyInput
  binauralVolume?: number
  noiseVolume?: number
  amplitudeModulationVolume?: number
  musicBuffer?: AudioBuffer
  musicSource?: MusicSource
  musicUrl?: string
  musicVolume?: number
  musicLoop?: boolean
  fetchOptions?: RequestInit
}

export interface OfflineRenderOptions extends EngineStartOptions {
  durationSeconds: number
  fadeOutSeconds?: number
  masterVolume?: number
  sampleRate?: number
}

export interface WavEncodeOptions {
  float32?: boolean
}

export interface AudioEngineOptions {
  context?: AudioContext
  autoConnectDestination?: boolean
  masterVolume?: number
}

export type LayerId = 'binaural' | 'noise' | 'music' | 'amplitudeModulation'
