import { DEFAULT_FADE_SECONDS, DEFAULT_MASTER_VOLUME } from '../constants'
import { Mixer } from '../core/Mixer'
import { AmplitudeModulationLayer } from '../layers/AmplitudeModulationLayer'
import { BinauralBeatLayer } from '../layers/BinauralBeatLayer'
import { MusicLayer } from '../layers/MusicLayer'
import { NoiseLayer } from '../layers/NoiseLayer'
import type { AudioLayer } from '../core/AudioLayer'
import type { EnginePreset, OfflineRenderOptions, WavEncodeOptions } from '../types'
import { clamp, decodeAudioSource } from '../utils/audio'

export async function renderPresetToAudioBuffer(
  preset: EnginePreset,
  options: OfflineRenderOptions,
): Promise<AudioBuffer> {
  const durationSeconds = Math.max(1, options.durationSeconds)
  const sampleRate = options.sampleRate ?? 44_100
  const context = new OfflineAudioContext({
    numberOfChannels: 2,
    length: Math.ceil(durationSeconds * sampleRate),
    sampleRate,
  })
  const audioContext = context as unknown as AudioContext
  const mixer = new Mixer(
    audioContext,
    options.masterVolume ?? preset.masterVolume ?? DEFAULT_MASTER_VOLUME,
  )
  const layers = await createOfflineLayers(audioContext, preset, options)
  const fadeInSeconds = options.fadeInSeconds ?? DEFAULT_FADE_SECONDS
  const fadeOutSeconds = options.fadeOutSeconds ?? DEFAULT_FADE_SECONDS
  const stopAt = Math.max(0, durationSeconds - fadeOutSeconds)

  mixer.setFilters(preset.mixer)
  mixer.connect()

  for (const layer of layers) {
    await layer.prepare()
    layer.connect(mixer.input)
    layer.start(0, fadeInSeconds)
    scheduleOfflineFadeOut(layer, stopAt, fadeOutSeconds)
  }

  return context.startRendering()
}

export async function renderPresetToWavBlob(
  preset: EnginePreset,
  options: OfflineRenderOptions,
): Promise<Blob> {
  return audioBufferToWavBlob(await renderPresetToAudioBuffer(preset, options))
}

export function audioBufferToWavBlob(buffer: AudioBuffer, options: WavEncodeOptions = {}): Blob {
  return options.float32 ? encodeFloat32Wav(buffer) : encodePcm16Wav(buffer)
}

async function createOfflineLayers(
  context: AudioContext,
  preset: EnginePreset,
  options: OfflineRenderOptions,
): Promise<AudioLayer[]> {
  const layers: AudioLayer[] = []

  if (preset.layers.binaural && preset.layers.binaural.enabled !== false) {
    layers.push(
      new BinauralBeatLayer(context, {
        ...preset.layers.binaural,
        ...options.binauralFrequencies,
        volume: options.binauralVolume ?? preset.layers.binaural.volume,
      }),
    )
  }

  if (preset.layers.noise?.enabled) {
    layers.push(
      new NoiseLayer(context, {
        ...preset.layers.noise,
        volume: options.noiseVolume ?? preset.layers.noise.volume,
        worklet: false,
      }),
    )
  }

  if (preset.layers.amplitudeModulation?.enabled) {
    layers.push(
      new AmplitudeModulationLayer(context, {
        ...preset.layers.amplitudeModulation,
        volume: options.amplitudeModulationVolume ?? preset.layers.amplitudeModulation.volume,
      }),
    )
  }

  const musicBuffer = await resolveMusicBuffer(context, preset, options)

  if (musicBuffer) {
    layers.push(
      new MusicLayer(context, {
        ...preset.layers.music,
        buffer: musicBuffer,
        loop: options.musicLoop ?? preset.layers.music?.loop ?? true,
        volume: options.musicVolume ?? preset.layers.music?.volume ?? 0.18,
      }),
    )
  }

  return layers
}

async function resolveMusicBuffer(
  context: AudioContext,
  preset: EnginePreset,
  options: OfflineRenderOptions,
): Promise<AudioBuffer | undefined> {
  if (options.musicBuffer) {
    return options.musicBuffer
  }

  if (options.musicSource) {
    return decodeAudioSource(context, options.musicSource, options.fetchOptions)
  }

  if (options.musicUrl) {
    return decodeAudioSource(context, options.musicUrl, options.fetchOptions)
  }

  return preset.layers.music?.buffer
}

function scheduleOfflineFadeOut(layer: AudioLayer, startAt: number, fadeOutSeconds: number): void {
  if (fadeOutSeconds <= 0) {
    layer.output.gain.setValueAtTime(0, startAt)
    return
  }

  layer.output.gain.cancelScheduledValues(startAt)
  layer.output.gain.setValueAtTime(layer.output.gain.value, startAt)
  layer.output.gain.linearRampToValueAtTime(0, startAt + fadeOutSeconds)
}

function encodePcm16Wav(buffer: AudioBuffer): Blob {
  const channelCount = Math.max(1, Math.min(2, buffer.numberOfChannels))
  const bytesPerSample = 2
  const blockAlign = channelCount * bytesPerSample
  const byteRate = buffer.sampleRate * blockAlign
  const dataBytes = buffer.length * blockAlign
  const arrayBuffer = new ArrayBuffer(44 + dataBytes)
  const view = new DataView(arrayBuffer)

  writeWavHeader(view, {
    audioFormat: 1,
    channelCount,
    sampleRate: buffer.sampleRate,
    byteRate,
    blockAlign,
    bitsPerSample: 16,
    dataBytes,
  })

  let offset = 44
  const channels = getChannels(buffer, channelCount)

  for (let sampleIndex = 0; sampleIndex < buffer.length; sampleIndex += 1) {
    for (let channelIndex = 0; channelIndex < channelCount; channelIndex += 1) {
      const sample = clamp(channels[channelIndex][sampleIndex] ?? 0, -1, 1)
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true)
      offset += bytesPerSample
    }
  }

  return new Blob([arrayBuffer], { type: 'audio/wav' })
}

function encodeFloat32Wav(buffer: AudioBuffer): Blob {
  const channelCount = Math.max(1, Math.min(2, buffer.numberOfChannels))
  const bytesPerSample = 4
  const blockAlign = channelCount * bytesPerSample
  const byteRate = buffer.sampleRate * blockAlign
  const dataBytes = buffer.length * blockAlign
  const arrayBuffer = new ArrayBuffer(44 + dataBytes)
  const view = new DataView(arrayBuffer)

  writeWavHeader(view, {
    audioFormat: 3,
    channelCount,
    sampleRate: buffer.sampleRate,
    byteRate,
    blockAlign,
    bitsPerSample: 32,
    dataBytes,
  })

  let offset = 44
  const channels = getChannels(buffer, channelCount)

  for (let sampleIndex = 0; sampleIndex < buffer.length; sampleIndex += 1) {
    for (let channelIndex = 0; channelIndex < channelCount; channelIndex += 1) {
      view.setFloat32(offset, clamp(channels[channelIndex][sampleIndex] ?? 0, -1, 1), true)
      offset += bytesPerSample
    }
  }

  return new Blob([arrayBuffer], { type: 'audio/wav' })
}

interface WavHeader {
  audioFormat: 1 | 3
  channelCount: number
  sampleRate: number
  byteRate: number
  blockAlign: number
  bitsPerSample: 16 | 32
  dataBytes: number
}

function writeWavHeader(view: DataView, header: WavHeader): void {
  writeAscii(view, 0, 'RIFF')
  view.setUint32(4, 36 + header.dataBytes, true)
  writeAscii(view, 8, 'WAVE')
  writeAscii(view, 12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, header.audioFormat, true)
  view.setUint16(22, header.channelCount, true)
  view.setUint32(24, header.sampleRate, true)
  view.setUint32(28, header.byteRate, true)
  view.setUint16(32, header.blockAlign, true)
  view.setUint16(34, header.bitsPerSample, true)
  writeAscii(view, 36, 'data')
  view.setUint32(40, header.dataBytes, true)
}

function writeAscii(view: DataView, offset: number, value: string): void {
  for (let index = 0; index < value.length; index += 1) {
    view.setUint8(offset + index, value.charCodeAt(index))
  }
}

function getChannels(buffer: AudioBuffer, channelCount: number): Float32Array[] {
  const firstChannel = buffer.getChannelData(0)

  if (channelCount === 1) {
    return [firstChannel]
  }

  return [firstChannel, buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : firstChannel]
}
