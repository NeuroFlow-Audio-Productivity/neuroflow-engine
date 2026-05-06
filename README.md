# Neuroflow Engine

Open source browser audio engine for generating binaural sessions, noise beds, optional music, and amplitude modulation for focus, relax, and sleep products.

## Stack

- TypeScript
- Web Audio API
- AudioWorklet
- Vite Library Mode
- Vitest
- ESLint
- Prettier
- Docker

## Install

```bash
npm install
```

## Development

```bash
npm run dev
npm run test
npm run build
```

The dev server opens a small browser demo that starts audio from a user gesture.

## Docker

```bash
docker compose up --build
```

The demo is exposed on `http://localhost:5175`.

## Library Usage

```ts
import { AudioEngine } from '@neuroflow/engine'

const engine = new AudioEngine()

await engine.start('focus')
engine.setMasterVolume(0.5)
engine.stop()
```

Use `focus`, `relax`, or `sleep` for the default beta, theta, and delta presets:

```ts
await engine.start('relax')
await engine.start('sleep', {
  musicUrl: '/ambient-loop.mp3',
  fadeInSeconds: 2,
})
```

## Per-Ear Binaural Control

```ts
await engine.start('focus', {
  binauralFrequencies: {
    leftFrequency: 212,
    rightFrequency: 228,
  },
})

const frequencies = engine.getBinauralFrequencies()
// { leftFrequency: 212, rightFrequency: 228, carrierFrequency: 220, beatFrequency: 16 }

engine.setLeftEarFrequency(214)
engine.setRightEarFrequency(230)
engine.setBinauralFrequencies(200, 208)
engine.setBinauralVolume(0.28)
```

`beatFrequency` is the combined binaural difference between the ears. `carrierFrequency` is the center frequency between them.

You can also register presets:

```ts
engine.presets.register({
  id: 'deep-work',
  name: 'Deep Work',
  intent: 'focus',
  wave: 'beta',
  layers: {
    binaural: {
      enabled: true,
      carrierFrequency: 210,
      beatFrequency: 18,
      volume: 0.24,
    },
    noise: {
      enabled: true,
      color: 'pink',
      volume: 0.12,
    },
  },
})

await engine.start('deep-work')
```

## Music Layer API

```ts
import { MusicLayer } from '@neuroflow/engine'

const musicLayer = new MusicLayer(audioContext)

await musicLayer.load(file)
musicLayer.setVolume(0.2)
musicLayer.setLoop(true)
musicLayer.start()
musicLayer.pause()
musicLayer.stop()
```

`load` accepts an `AudioBuffer`, `ArrayBuffer`, `Blob`, `File`, or URL string. The layer decodes files with `AudioContext.decodeAudioData`, loops by default, and fades in/out through the same output path used by the mixer.

The higher-level engine can also keep one background track ready and mix it into any preset:

```ts
await engine.loadBackgroundMusic(file)
engine.setMusicVolume(0.18)
engine.setMusicLoop(true)
await engine.start('focus')
```

## Export WAV

```ts
const wav = await engine.renderToWavBlob({
  durationSeconds: 60,
  binauralFrequencies: {
    leftFrequency: 212,
    rightFrequency: 228,
  },
  binauralVolume: 0.28,
  musicVolume: 0.18,
})
```

The offline renderer includes generated layers plus the loaded background music buffer when present.

## Notes

Binaural beats rely on different left and right ear frequencies, so they are intended for headphone playback. This package generates audio in the browser and does not claim to diagnose, treat, or cure medical conditions.
