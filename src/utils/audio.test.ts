import { describe, expect, it } from 'vitest'

import {
  analyzeBinauralFrequencies,
  decodeAudioSource,
  rampAudioParamFromValue,
  resolveBeatFrequency,
  resolveBinauralFrequencies,
  resolveIntentFromBeatFrequency,
  resolveWaveBandFromBeatFrequency,
} from './audio'

describe('audio utilities', () => {
  it('keeps beat frequencies inside the selected brainwave range', () => {
    expect(resolveBeatFrequency('beta', 99)).toBe(30)
    expect(resolveBeatFrequency('theta', 1)).toBe(4)
    expect(resolveBeatFrequency('delta')).toBe(2.5)
  })

  it('splits binaural carrier frequencies evenly between ears', () => {
    expect(resolveBinauralFrequencies(200, 10)).toEqual({
      leftFrequency: 195,
      rightFrequency: 205,
    })
  })

  it('reports the beat and carrier from explicit ear frequencies', () => {
    expect(analyzeBinauralFrequencies(212, 228)).toEqual({
      leftFrequency: 212,
      rightFrequency: 228,
      carrierFrequency: 220,
      beatFrequency: 16,
    })
  })

  it('maps generated beat frequency to supported waves and intents', () => {
    expect(resolveWaveBandFromBeatFrequency(2.5)).toBe('delta')
    expect(resolveIntentFromBeatFrequency(2.5)).toBe('sleep')
    expect(resolveWaveBandFromBeatFrequency(6)).toBe('theta')
    expect(resolveIntentFromBeatFrequency(6)).toBe('relax')
    expect(resolveWaveBandFromBeatFrequency(16)).toBe('beta')
    expect(resolveIntentFromBeatFrequency(16)).toBe('focus')
    expect(resolveIntentFromBeatFrequency(10)).toBe('relax')
    expect(resolveIntentFromBeatFrequency(12)).toBe('focus')
  })

  it('ramps from an explicit scheduled value', () => {
    const calls: string[] = []
    const param = {
      cancelScheduledValues: (time: number) => calls.push(`cancel:${time}`),
      setValueAtTime: (value: number, time: number) => calls.push(`set:${value}:${time}`),
      linearRampToValueAtTime: (value: number, time: number) => calls.push(`ramp:${value}:${time}`),
    } as unknown as AudioParam

    rampAudioParamFromValue(param, 0, 0.5, 10, 0.2)

    expect(calls).toEqual(['cancel:10', 'set:0:10', 'ramp:0.5:10.2'])
  })

  it('decodes array buffers as music sources', async () => {
    const decoded = {} as AudioBuffer
    const context = {
      decodeAudioData: async () => decoded,
    } as unknown as AudioContext

    await expect(decodeAudioSource(context, new ArrayBuffer(8))).resolves.toBe(decoded)
  })
})
