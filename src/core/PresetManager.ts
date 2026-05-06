import { DEFAULT_INTENT_PRESETS } from '../constants'
import { DEFAULT_PRESETS } from '../presets/defaultPresets'
import type { EnginePreset, NeuroIntent, PresetInput } from '../types'

export class PresetManager {
  private readonly presets = new Map<string, EnginePreset>()

  constructor(presets: EnginePreset[] = DEFAULT_PRESETS) {
    for (const preset of presets) {
      this.register(preset)
    }
  }

  list(): EnginePreset[] {
    return [...this.presets.values()].map((preset) => clonePreset(preset))
  }

  get(id: string): EnginePreset | undefined {
    const preset = this.presets.get(id)
    return preset ? clonePreset(preset) : undefined
  }

  register(preset: EnginePreset): void {
    this.presets.set(preset.id, clonePreset(preset))
  }

  remove(id: string): boolean {
    return this.presets.delete(id)
  }

  resolve(input: PresetInput): EnginePreset {
    if (typeof input === 'object') {
      return clonePreset(input)
    }

    const id = this.isIntent(input) ? DEFAULT_INTENT_PRESETS[input] : input
    const preset = this.presets.get(id)

    if (!preset) {
      throw new Error(`Unknown preset: ${input}`)
    }

    return clonePreset(preset)
  }

  private isIntent(value: string): value is NeuroIntent {
    return value === 'focus' || value === 'relax' || value === 'sleep'
  }
}

function clonePreset(preset: EnginePreset): EnginePreset {
  return {
    ...preset,
    mixer: preset.mixer ? { ...preset.mixer } : undefined,
    layers: {
      binaural: preset.layers.binaural
        ? {
            ...preset.layers.binaural,
            filter: preset.layers.binaural.filter
              ? { ...preset.layers.binaural.filter }
              : undefined,
          }
        : undefined,
      noise: preset.layers.noise
        ? {
            ...preset.layers.noise,
            filter: preset.layers.noise.filter ? { ...preset.layers.noise.filter } : undefined,
          }
        : undefined,
      music: preset.layers.music
        ? {
            ...preset.layers.music,
            filter: preset.layers.music.filter ? { ...preset.layers.music.filter } : undefined,
          }
        : undefined,
      amplitudeModulation: preset.layers.amplitudeModulation
        ? {
            ...preset.layers.amplitudeModulation,
            filter: preset.layers.amplitudeModulation.filter
              ? { ...preset.layers.amplitudeModulation.filter }
              : undefined,
          }
        : undefined,
    },
  }
}
