import { describe, expect, it } from 'vitest'

import { audioBufferToWavBlob } from './offlineRenderer'

describe('offlineRenderer', () => {
  it('encodes stereo AudioBuffer data as a PCM WAV blob', async () => {
    const buffer = {
      numberOfChannels: 2,
      length: 2,
      sampleRate: 44_100,
      getChannelData: (channel: number) =>
        channel === 0 ? new Float32Array([0, 0.5]) : new Float32Array([0, -0.5]),
    } as unknown as AudioBuffer

    const blob = audioBufferToWavBlob(buffer)
    const data = new DataView(await blob.arrayBuffer())

    expect(blob.type).toBe('audio/wav')
    expect(blob.size).toBe(52)
    expect(readAscii(data, 0, 4)).toBe('RIFF')
    expect(readAscii(data, 8, 4)).toBe('WAVE')
    expect(readAscii(data, 36, 4)).toBe('data')
    expect(data.getUint16(22, true)).toBe(2)
    expect(data.getUint32(24, true)).toBe(44_100)
    expect(data.getUint16(34, true)).toBe(16)
  })
})

function readAscii(view: DataView, offset: number, length: number): string {
  return Array.from({ length }, (_, index) =>
    String.fromCharCode(view.getUint8(offset + index)),
  ).join('')
}
