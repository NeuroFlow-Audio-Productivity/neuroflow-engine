import type { EnginePreset } from '../types'

export const DEFAULT_PRESETS: EnginePreset[] = [
  {
    id: 'focus-beta',
    name: 'Focus Beta',
    intent: 'focus',
    wave: 'beta',
    description: 'Bright binaural session tuned for sustained attention.',
    durationMinutes: 45,
    masterVolume: 0.8,
    mixer: {
      highpassFrequency: 35,
      lowpassFrequency: 12_000,
    },
    layers: {
      binaural: {
        enabled: true,
        carrierFrequency: 220,
        beatFrequency: 16,
        wave: 'beta',
        waveform: 'sine',
        volume: 0.12,
        filter: {
          type: 'lowpass',
          frequency: 2_400,
          q: 0.6,
        },
      },
      noise: {
        enabled: true,
        color: 'pink',
        volume: 0.08,
        filter: {
          type: 'bandpass',
          frequency: 1_200,
          q: 0.8,
        },
      },
      amplitudeModulation: {
        enabled: true,
        carrierFrequency: 440,
        modulationFrequency: 16,
        depth: 0.35,
        waveform: 'sine',
        volume: 0.02,
        filter: {
          type: 'lowpass',
          frequency: 3_000,
        },
      },
    },
  },
  {
    id: 'relax-theta',
    name: 'Relax Theta',
    intent: 'relax',
    wave: 'theta',
    description: 'Warm theta session for unwinding without becoming too sleepy.',
    durationMinutes: 30,
    masterVolume: 0.8,
    mixer: {
      highpassFrequency: 25,
      lowpassFrequency: 8_500,
    },
    layers: {
      binaural: {
        enabled: true,
        carrierFrequency: 180,
        beatFrequency: 6,
        wave: 'theta',
        waveform: 'sine',
        volume: 0.1,
        filter: {
          type: 'lowpass',
          frequency: 1_800,
          q: 0.5,
        },
      },
      noise: {
        enabled: true,
        color: 'pink',
        volume: 0.1,
        filter: {
          type: 'lowpass',
          frequency: 3_500,
        },
      },
      amplitudeModulation: {
        enabled: true,
        carrierFrequency: 256,
        modulationFrequency: 6,
        depth: 0.25,
        waveform: 'sine',
        volume: 0.018,
      },
    },
  },
  {
    id: 'sleep-delta',
    name: 'Sleep Delta',
    intent: 'sleep',
    wave: 'delta',
    description: 'Low delta bed for sleep onset and longer overnight playback.',
    durationMinutes: 90,
    masterVolume: 0.75,
    mixer: {
      highpassFrequency: 20,
      lowpassFrequency: 4_500,
    },
    layers: {
      binaural: {
        enabled: true,
        carrierFrequency: 110,
        beatFrequency: 2.5,
        wave: 'delta',
        waveform: 'sine',
        volume: 0.08,
        filter: {
          type: 'lowpass',
          frequency: 1_200,
          q: 0.4,
        },
      },
      noise: {
        enabled: true,
        color: 'brown',
        volume: 0.12,
        filter: {
          type: 'lowpass',
          frequency: 2_000,
        },
      },
      amplitudeModulation: {
        enabled: true,
        carrierFrequency: 128,
        modulationFrequency: 2.5,
        depth: 0.2,
        waveform: 'sine',
        volume: 0.015,
      },
    },
  },
]
