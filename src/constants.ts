import type { NeuroIntent, WaveBand } from './types'

export const WAVE_FREQUENCIES_HZ: Record<WaveBand, number> = {
  beta: 16,
  theta: 6,
  delta: 2.5,
}

export const WAVE_RANGES_HZ: Record<WaveBand, { min: number; max: number }> = {
  beta: { min: 13, max: 30 },
  theta: { min: 4, max: 8 },
  delta: { min: 0.5, max: 4 },
}

export const DEFAULT_INTENT_PRESETS: Record<NeuroIntent, string> = {
  focus: 'focus-beta',
  relax: 'relax-theta',
  sleep: 'sleep-delta',
}

export const DEFAULT_MASTER_VOLUME = 0.65
export const DEFAULT_FADE_SECONDS = 0.8
export const MIN_AUDIBLE_FREQUENCY_HZ = 20
