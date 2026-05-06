import { describe, expect, it } from 'vitest'

import { BinauralBeatLayer } from './BinauralBeatLayer'

describe('BinauralBeatLayer', () => {
  it('routes left and right oscillators into separate ChannelMerger inputs', () => {
    const context = new FakeAudioContext()
    const layer = new BinauralBeatLayer(context.asAudioContext(), {
      leftFrequency: 212,
      rightFrequency: 228,
      volume: 1,
    })

    layer.start(1, 0.1)

    const leftOscillator = context.oscillators[0]
    const rightOscillator = context.oscillators[1]
    const leftGain = context.gains[1]
    const rightGain = context.gains[2]
    const merger = context.mergers[0]
    const filter = context.filters[0]

    expect(leftOscillator.frequency.values[0]).toEqual({ value: 212, time: 1 })
    expect(rightOscillator.frequency.values[0]).toEqual({ value: 228, time: 1 })
    expect(leftOscillator.connections[0]).toMatchObject({ destination: leftGain })
    expect(rightOscillator.connections[0]).toMatchObject({ destination: rightGain })
    expect(leftGain.connections[0]).toMatchObject({ destination: merger, output: 0, input: 0 })
    expect(rightGain.connections[0]).toMatchObject({ destination: merger, output: 0, input: 1 })
    expect(merger.connections[0]).toMatchObject({ destination: filter })
  })
})

interface FakeConnection {
  destination: FakeAudioNode
  output?: number
  input?: number
}

class FakeAudioParam {
  value = 0
  values: Array<{ value: number; time: number }> = []

  cancelScheduledValues(): void {}

  setValueAtTime(value: number, time: number): void {
    this.value = value
    this.values.push({ value, time })
  }

  linearRampToValueAtTime(value: number, time: number): void {
    this.value = value
    this.values.push({ value, time })
  }
}

class FakeAudioNode {
  readonly connections: FakeConnection[] = []

  connect(destination: FakeAudioNode, output?: number, input?: number): FakeAudioNode {
    this.connections.push({ destination, output, input })
    return destination
  }

  disconnect(): void {}
}

class FakeGainNode extends FakeAudioNode {
  readonly gain = new FakeAudioParam()
}

class FakeOscillatorNode extends FakeAudioNode {
  readonly frequency = new FakeAudioParam()
  type: OscillatorType = 'sine'

  start(): void {}

  stop(): void {}
}

class FakeChannelMergerNode extends FakeAudioNode {
  channelInterpretation: ChannelInterpretation = 'speakers'
}

class FakeBiquadFilterNode extends FakeAudioNode {
  readonly frequency = new FakeAudioParam()
  readonly Q = new FakeAudioParam()
  readonly gain = new FakeAudioParam()
  type: BiquadFilterType = 'lowpass'
}

class FakeAudioContext {
  currentTime = 0
  sampleRate = 48_000
  readonly destination = new FakeAudioNode()
  readonly gains: FakeGainNode[] = []
  readonly oscillators: FakeOscillatorNode[] = []
  readonly mergers: FakeChannelMergerNode[] = []
  readonly filters: FakeBiquadFilterNode[] = []

  createGain(): GainNode {
    const gain = new FakeGainNode()
    this.gains.push(gain)
    return gain as unknown as GainNode
  }

  createOscillator(): OscillatorNode {
    const oscillator = new FakeOscillatorNode()
    this.oscillators.push(oscillator)
    return oscillator as unknown as OscillatorNode
  }

  createChannelMerger(): ChannelMergerNode {
    const merger = new FakeChannelMergerNode()
    this.mergers.push(merger)
    return merger as unknown as ChannelMergerNode
  }

  createBiquadFilter(): BiquadFilterNode {
    const filter = new FakeBiquadFilterNode()
    this.filters.push(filter)
    return filter as unknown as BiquadFilterNode
  }

  asAudioContext(): AudioContext {
    return this as unknown as AudioContext
  }
}
