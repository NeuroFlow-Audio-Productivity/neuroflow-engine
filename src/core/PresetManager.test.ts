import { describe, expect, it } from 'vitest'

import { PresetManager } from './PresetManager'

describe('PresetManager', () => {
  it('resolves intents to default presets', () => {
    const manager = new PresetManager()

    expect(manager.resolve('focus').id).toBe('focus-beta')
    expect(manager.resolve('relax').id).toBe('relax-theta')
    expect(manager.resolve('sleep').id).toBe('sleep-delta')
  })

  it('returns cloned preset data', () => {
    const manager = new PresetManager()
    const preset = manager.resolve('focus')

    preset.name = 'Changed'

    expect(manager.resolve('focus').name).toBe('Focus Beta')
  })

  it('allows custom preset registration', () => {
    const manager = new PresetManager()

    manager.register({
      id: 'custom-focus',
      name: 'Custom Focus',
      intent: 'focus',
      wave: 'beta',
      layers: {
        binaural: {
          enabled: true,
          beatFrequency: 18,
        },
      },
    })

    expect(manager.resolve('custom-focus').layers.binaural?.beatFrequency).toBe(18)
  })
})
