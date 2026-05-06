import { MIN_AUDIBLE_FREQUENCY_HZ, WAVE_FREQUENCIES_HZ, WAVE_RANGES_HZ } from '../constants'
import type {
  AudioFilterOptions,
  BinauralFrequencyState,
  MusicSource,
  NeuroIntent,
  WaveBand,
} from '../types'

export function clamp(value: number, min: number, max: number): number {
  if (Number.isNaN(value)) {
    return min
  }

  return Math.min(max, Math.max(min, value))
}

export function normalizeGain(value = 1): number {
  return clamp(value, 0, 1)
}

export function resolveBeatFrequency(wave: WaveBand, beatFrequency?: number): number {
  const fallback = WAVE_FREQUENCIES_HZ[wave]

  if (beatFrequency === undefined) {
    return fallback
  }

  const range = WAVE_RANGES_HZ[wave]
  return clamp(beatFrequency, range.min, range.max)
}

export function resolveBinauralFrequencies(
  carrierFrequency: number,
  beatFrequency: number,
): { leftFrequency: number; rightFrequency: number } {
  const halfBeat = beatFrequency / 2
  const leftFrequency = Math.max(MIN_AUDIBLE_FREQUENCY_HZ, carrierFrequency - halfBeat)
  const rightFrequency = Math.max(MIN_AUDIBLE_FREQUENCY_HZ, carrierFrequency + halfBeat)

  return { leftFrequency, rightFrequency }
}

export function analyzeBinauralFrequencies(
  leftFrequency: number,
  rightFrequency: number,
): BinauralFrequencyState {
  const safeLeftFrequency = Math.max(MIN_AUDIBLE_FREQUENCY_HZ, leftFrequency)
  const safeRightFrequency = Math.max(MIN_AUDIBLE_FREQUENCY_HZ, rightFrequency)

  return {
    leftFrequency: safeLeftFrequency,
    rightFrequency: safeRightFrequency,
    carrierFrequency: (safeLeftFrequency + safeRightFrequency) / 2,
    beatFrequency: Math.abs(safeRightFrequency - safeLeftFrequency),
  }
}

export function resolveWaveBandFromBeatFrequency(beatFrequency: number): WaveBand {
  const safeBeatFrequency = Math.abs(beatFrequency)

  if (safeBeatFrequency <= WAVE_RANGES_HZ.delta.max) {
    return 'delta'
  }

  if (safeBeatFrequency <= WAVE_RANGES_HZ.theta.max) {
    return 'theta'
  }

  if (safeBeatFrequency >= WAVE_RANGES_HZ.beta.min) {
    return 'beta'
  }

  const distanceToTheta = safeBeatFrequency - WAVE_RANGES_HZ.theta.max
  const distanceToBeta = WAVE_RANGES_HZ.beta.min - safeBeatFrequency

  return distanceToTheta <= distanceToBeta ? 'theta' : 'beta'
}

export function resolveIntentFromBeatFrequency(beatFrequency: number): NeuroIntent {
  const wave = resolveWaveBandFromBeatFrequency(beatFrequency)

  if (wave === 'delta') {
    return 'sleep'
  }

  if (wave === 'theta') {
    return 'relax'
  }

  return 'focus'
}

export function configureFilter(
  filter: BiquadFilterNode,
  options?: AudioFilterOptions,
  when = 0,
  rampSeconds = 0,
): void {
  if (!options) {
    return
  }

  if (options.type) {
    filter.type = options.type
  }

  if (options.frequency !== undefined) {
    rampAudioParam(filter.frequency, Math.max(1, options.frequency), when, rampSeconds)
  }

  if (options.q !== undefined) {
    rampAudioParam(filter.Q, Math.max(0.0001, options.q), when, rampSeconds)
  }

  if (options.gain !== undefined) {
    rampAudioParam(filter.gain, options.gain, when, rampSeconds)
  }
}

export function rampAudioParam(
  param: AudioParam,
  targetValue: number,
  startTime: number,
  rampSeconds = 0.03,
): void {
  const currentValue = param.value
  const safeRampSeconds = Math.max(0, rampSeconds)

  param.cancelScheduledValues(startTime)
  param.setValueAtTime(currentValue, startTime)

  if (safeRampSeconds === 0) {
    param.setValueAtTime(targetValue, startTime)
    return
  }

  param.linearRampToValueAtTime(targetValue, startTime + safeRampSeconds)
}

export function rampAudioParamFromValue(
  param: AudioParam,
  startValue: number,
  targetValue: number,
  startTime: number,
  rampSeconds = 0.03,
): void {
  const safeRampSeconds = Math.max(0, rampSeconds)

  param.cancelScheduledValues(startTime)
  param.setValueAtTime(startValue, startTime)

  if (safeRampSeconds === 0) {
    param.setValueAtTime(targetValue, startTime)
    return
  }

  param.linearRampToValueAtTime(targetValue, startTime + safeRampSeconds)
}

export async function decodeAudioSource(
  context: AudioContext,
  source: MusicSource,
  fetchOptions?: RequestInit,
): Promise<AudioBuffer> {
  if (isAudioBuffer(source)) {
    return source
  }

  if (typeof source === 'string') {
    return decodeAudioFromUrl(context, source, fetchOptions)
  }

  const data = source instanceof ArrayBuffer ? source : await source.arrayBuffer()
  return context.decodeAudioData(data.slice(0))
}

function isAudioBuffer(source: MusicSource): source is AudioBuffer {
  return typeof AudioBuffer !== 'undefined' && source instanceof AudioBuffer
}

export async function decodeAudioFromUrl(
  context: AudioContext,
  url: string,
  fetchOptions?: RequestInit,
): Promise<AudioBuffer> {
  const response = await fetch(url, fetchOptions)

  if (!response.ok) {
    throw new Error(`Unable to load music source: ${response.status} ${response.statusText}`)
  }

  const data = await response.arrayBuffer()
  return context.decodeAudioData(data.slice(0))
}
