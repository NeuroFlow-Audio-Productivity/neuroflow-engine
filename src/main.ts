import './style.css'

import {
  analyzeBinauralFrequencies,
  AudioEngine,
  DEFAULT_PRESETS,
  renderPresetToWavBlob,
  resolveBinauralFrequencies,
  resolveIntentFromBeatFrequency,
  type BinauralFrequencyState,
  type NeuroIntent,
} from './index'
import {
  LANGUAGES,
  t,
  type Language,
  type TranslationKey,
  type TranslationParams,
} from './demo/i18n'
import { PALETTE_IDS, preferencesStore, type PaletteId } from './demo/preferencesStore'

const app = document.querySelector<HTMLDivElement>('#app')

if (!app) {
  throw new Error('App root was not found')
}

app.innerHTML = `
  <main class="demo-shell">
    <div class="ambient-waves" aria-hidden="true">
      <svg class="orbit-lines" viewBox="0 0 1440 900" preserveAspectRatio="none" focusable="false">
        <path class="orbit-line orbit-line-a" d="M-150 620 C145 405 350 188 718 166 C1085 144 1235 250 1590 510" />
        <path class="orbit-line orbit-line-b" d="M100 880 C65 530 255 260 600 206 C955 150 1270 242 1530 430" />
        <path class="orbit-line orbit-line-c" d="M290 930 C230 625 350 350 685 302 C1010 255 1260 360 1488 610" />
        <path class="orbit-line orbit-line-d" d="M525 935 C398 665 510 430 800 382 C1088 334 1262 448 1360 662" />
      </svg>
      <svg class="bottom-waves" viewBox="0 0 1440 260" preserveAspectRatio="none" focusable="false">
        <path class="wave-line wave-line-soft" d="M-80 148 C45 92 118 82 230 126 C356 175 430 162 545 110 C660 58 734 96 840 144 C962 198 1040 114 1158 92 C1277 70 1340 145 1520 116" />
        <path class="wave-line wave-line-strong" d="M-90 168 C30 150 105 122 205 158 C304 194 382 142 488 132 C596 122 650 74 746 132 C864 204 928 154 1016 146 C1110 138 1150 78 1242 96 C1340 116 1396 188 1530 132" />
      </svg>
    </div>

    <header class="engine-header">
      <div class="brand-lockup">
        <span class="brand-orbit" aria-hidden="true">
          <img class="brand-logo" src="/neuroflow-logo.svg" alt="" />
        </span>
        <div>
          <p class="eyebrow" data-i18n="app.eyebrow">Audio engine</p>
          <h1 data-i18n="app.title">NeuroFlow Engine</h1>
        </div>
      </div>
      <div class="header-actions">
        <div class="preference-controls">
          <div class="select-control language-control">
            <span data-i18n="language.label">Language</span>
            <div class="language-select" data-language-select>
              <button class="language-select-button" data-language-toggle type="button" aria-haspopup="listbox" aria-expanded="false">
                <span data-language-selected-label>EN</span>
              </button>
              <div class="language-options" data-language-options role="listbox">
              ${LANGUAGES.map(
                (language) => `
                  <button class="language-option" data-language-option="${language.id}" role="option" type="button" aria-selected="false">
                    ${language.id === 'pt-BR' ? 'PT-BR' : language.id.toUpperCase()}
                  </button>
                `,
              ).join('')}
              </div>
            </div>
          </div>
          <div class="select-control palette-control">
            <span data-i18n="palette.label">Palette</span>
            <div class="palette-select" data-palette-select>
              <button class="palette-select-button" data-palette-toggle type="button" aria-haspopup="listbox" aria-expanded="false">
                <span class="palette-option-content">
                  <span class="palette-swatches" aria-hidden="true">
                    <span></span>
                    <span></span>
                    <span></span>
                  </span>
                  <span data-palette-selected-label>Focus</span>
                </span>
              </button>
              <div class="palette-options" data-palette-options role="listbox" aria-label="Color palettes" data-i18n-aria-label="palette.aria">
                <button class="palette-option" data-palette-option="focus" role="option" type="button" aria-selected="true">
                  <span class="palette-option-content">
                    <span class="palette-swatches palette-swatches-focus" aria-hidden="true">
                      <span></span>
                      <span></span>
                      <span></span>
                    </span>
                    <span data-i18n="palette.focus">Focus</span>
                  </span>
                </button>
                <button class="palette-option" data-palette-option="relax" role="option" type="button" aria-selected="false">
                  <span class="palette-option-content">
                    <span class="palette-swatches palette-swatches-relax" aria-hidden="true">
                      <span></span>
                      <span></span>
                      <span></span>
                    </span>
                    <span data-i18n="palette.relax">Relax</span>
                  </span>
                </button>
                <button class="palette-option" data-palette-option="sleep" role="option" type="button" aria-selected="false">
                  <span class="palette-option-content">
                    <span class="palette-swatches palette-swatches-sleep" aria-hidden="true">
                      <span></span>
                      <span></span>
                      <span></span>
                    </span>
                    <span data-i18n="palette.sleep">Sleep</span>
                  </span>
                </button>
                <button class="palette-option" data-palette-option="deep-space" role="option" type="button" aria-selected="false">
                  <span class="palette-option-content">
                    <span class="palette-swatches palette-swatches-deep-space" aria-hidden="true">
                      <span></span>
                      <span></span>
                      <span></span>
                    </span>
                    <span data-i18n="palette.deepSpace">Deep space</span>
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
        <div class="transport">
          <button class="primary-button" data-action="start" type="button" data-i18n="actions.start">Start</button>
          <button class="ghost-button" data-action="stop" type="button" data-i18n="actions.stop">Stop</button>
        </div>
      </div>
    </header>

    <section class="panel controls-panel">
      <div class="section-heading">
        <p class="eyebrow" data-i18n="controls.eyebrow">Active session</p>
        <h2 data-i18n="controls.title">Mode and master</h2>
      </div>
      <fieldset>
        <legend data-i18n="controls.mode">Mode</legend>
        <div class="segmented" role="group" aria-label="Mode">
          <button class="segment is-active" data-intent="focus" type="button" data-i18n="mode.focus">Focus</button>
          <button class="segment" data-intent="relax" type="button" data-i18n="mode.relax">Relax</button>
          <button class="segment" data-intent="sleep" type="button" data-i18n="mode.sleep">Sleep</button>
        </div>
      </fieldset>
      <label class="range-control">
        <span data-i18n="controls.master">Master</span>
        <input data-volume type="range" min="0" max="1" value="0.8" step="0.01" />
      </label>
    </section>

    <section id="mix" class="panel mix-panel">
      <div class="section-heading">
        <p class="eyebrow" data-i18n="mix.eyebrow">Mix</p>
        <h2 data-i18n="mix.title">Layer volumes</h2>
      </div>
      <label class="range-control">
        <span data-i18n="layer.binaural">Binaural</span>
        <input data-layer-volume="binaural" type="range" min="0" max="1" value="0.12" step="0.01" />
      </label>
      <label class="range-control">
        <span data-i18n="layer.noise">Noise</span>
        <input data-layer-volume="noise" type="range" min="0" max="1" value="0.08" step="0.01" />
      </label>
      <label class="range-control">
        <span data-i18n="layer.modulation">Modulation</span>
        <input data-layer-volume="amplitudeModulation" type="range" min="0" max="1" value="0.02" step="0.01" />
      </label>
      <label class="range-control">
        <span data-i18n="layer.music">Music</span>
        <input data-layer-volume="music" type="range" min="0" max="1" value="0.55" step="0.01" />
      </label>
    </section>

    <section id="core" class="panel monitor-panel">
      <div class="section-heading">
        <p class="eyebrow" data-i18n="monitor.eyebrow">Monitor</p>
        <h2 data-i18n="monitor.title">Mute, solo, meters</h2>
      </div>
      <div class="mute-grid">
        <label class="checkbox-control"><input data-mute-layer="binaural" type="checkbox" /><span data-i18n="monitor.muteBinaural">Mute binaural</span></label>
        <label class="checkbox-control"><input data-mute-layer="noise" type="checkbox" /><span data-i18n="monitor.muteNoise">Mute noise</span></label>
        <label class="checkbox-control"><input data-mute-layer="amplitudeModulation" type="checkbox" /><span data-i18n="monitor.muteModulation">Mute modulation</span></label>
        <label class="checkbox-control"><input data-mute-layer="music" type="checkbox" /><span data-i18n="monitor.muteMusic">Mute music</span></label>
      </div>
      <div class="solo-grid" role="group" aria-label="Solo layer">
        <button class="solo-button" data-solo-layer="binaural" type="button" data-i18n="solo.binaural">Solo binaural</button>
        <button class="solo-button" data-solo-layer="noise" type="button" data-i18n="solo.noise">Solo noise</button>
        <button class="solo-button" data-solo-layer="amplitudeModulation" type="button" data-i18n="solo.modulation">Solo modulation</button>
        <button class="solo-button" data-solo-layer="music" type="button" data-i18n="solo.music">Solo music</button>
        <button class="solo-button" data-solo-layer="none" type="button" data-i18n="solo.clear">Clear solo</button>
      </div>
      <div class="meter-grid">
        <div class="meter-row">
          <span data-i18n="meter.generated">Generated</span>
          <span class="meter-track"><span data-meter-bar="generated"></span></span>
          <output data-meter-output="generated">0%</output>
        </div>
        <div class="meter-row">
          <span data-i18n="meter.music">Music</span>
          <span class="meter-track"><span data-meter-bar="music"></span></span>
          <output data-meter-output="music">0%</output>
        </div>
        <div class="meter-row">
          <span data-i18n="meter.master">Master</span>
          <span class="meter-track"><span data-meter-bar="master"></span></span>
          <output data-meter-output="master">0%</output>
        </div>
      </div>
    </section>

    <section id="flows" class="panel tuning-panel">
      <div class="section-heading">
        <p class="eyebrow" data-i18n="tuning.eyebrow">Binaural tuning</p>
        <h2 data-i18n="tuning.title">Ear frequencies</h2>
      </div>
      <div class="frequency-controls">
        <label class="number-control">
          <span data-i18n="tuning.leftEar">Left ear</span>
          <input data-ear-frequency="left" type="number" min="20" max="1000" value="212" step="0.1" />
        </label>
        <label class="number-control">
          <span data-i18n="tuning.rightEar">Right ear</span>
          <input data-ear-frequency="right" type="number" min="20" max="1000" value="228" step="0.1" />
        </label>
      </div>
      <div class="frequency-readout">
        <output data-beat-frequency>16.0 Hz beat</output>
        <output data-carrier-frequency>220.0 Hz carrier</output>
      </div>
    </section>

    <section id="settings" class="panel music-panel">
      <div class="section-heading">
        <p class="eyebrow" data-i18n="music.eyebrow">Background music</p>
        <h2 data-i18n="music.title">Mix a track</h2>
      </div>
      <label class="file-control">
        <span data-i18n="music.audioFile">Audio file</span>
        <span class="file-picker">
          <input data-music-file type="file" accept="audio/*" />
          <span class="file-picker-button" data-i18n="music.selectTrack">Select track</span>
          <span class="file-picker-name" data-music-file-name>No file selected</span>
        </span>
      </label>
      <label class="checkbox-control">
        <input data-music-loop type="checkbox" checked />
        <span data-i18n="music.loop">Loop track</span>
      </label>
      <div class="transport">
        <button class="ghost-button" data-action="clear-music" type="button" data-i18n="music.clear">Clear music</button>
      </div>
      <output class="inline-status" data-music-status>No music loaded</output>
    </section>

    <section class="panel export-panel">
      <div class="section-heading">
        <p class="eyebrow" data-i18n="export.eyebrow">Export</p>
        <h2 data-i18n="export.title">Download WAV</h2>
      </div>
      <label class="number-control">
        <span data-i18n="export.duration">Duration seconds</span>
        <input data-export-duration type="number" min="5" max="7200" value="60" step="5" />
      </label>
      <button class="primary-button" data-action="download" type="button" data-i18n="export.download">Download mix</button>
      <output class="inline-status" data-export-status>Ready to render</output>
    </section>

    <section class="preset-grid" aria-label="Presets">
      ${DEFAULT_PRESETS.map(
        (preset) => `
          <article class="preset-card" data-preset="${preset.id}">
            <span data-preset-intent></span>
            <h2 data-preset-name></h2>
            <p data-preset-wave></p>
          </article>
        `,
      ).join('')}
    </section>

    <output class="status" data-status>idle</output>
  </main>
`

let selectedIntent: NeuroIntent = 'focus'
let selectedPresetId = 'focus-beta'
let engine: AudioEngine | undefined
let currentFrequencies = getPresetFrequencies(selectedPresetId)
let modeChangeRequest = 0
let selectedMusicBuffer: AudioBuffer | undefined
type MixLayerId = 'binaural' | 'noise' | 'amplitudeModulation' | 'music'
const mixLayerIds: MixLayerId[] = ['binaural', 'noise', 'amplitudeModulation', 'music']
const layerVolumes: Record<MixLayerId, number> = {
  binaural: 0.12,
  noise: 0.08,
  amplitudeModulation: 0.02,
  music: 0.55,
}
const mutedLayers = new Set<MixLayerId>()
let soloLayer: MixLayerId | undefined
let selectedMusicFileName: string | undefined

type MessageState =
  | {
      key: TranslationKey
      params?: TranslationParams
    }
  | {
      text: string
    }

let currentStatus: MessageState = { key: 'status.idle' }
let currentMusicStatus: MessageState = { key: 'music.noLoaded' }
let currentExportStatus: MessageState = { key: 'export.ready' }

const modeLabelKeys: Record<NeuroIntent, TranslationKey> = {
  focus: 'mode.focus',
  relax: 'mode.relax',
  sleep: 'mode.sleep',
}

const presetNameKeys: Record<string, TranslationKey> = {
  'focus-beta': 'preset.focusBeta.name',
  'relax-theta': 'preset.relaxTheta.name',
  'sleep-delta': 'preset.sleepDelta.name',
}

const intentLabelKeys: Record<NeuroIntent, TranslationKey> = {
  focus: 'intent.focus',
  relax: 'intent.relax',
  sleep: 'intent.sleep',
}

const waveLabelKeys: Record<string, TranslationKey> = {
  beta: 'wave.beta',
  theta: 'wave.theta',
  delta: 'wave.delta',
}

const paletteLabelKeys: Record<PaletteId, TranslationKey> = {
  focus: 'palette.focus',
  relax: 'palette.relax',
  sleep: 'palette.sleep',
  'deep-space': 'palette.deepSpace',
}

const status = document.querySelector<HTMLOutputElement>('[data-status]')
const languageSelect = document.querySelector<HTMLElement>('[data-language-select]')
const languageToggle = document.querySelector<HTMLButtonElement>('[data-language-toggle]')
const languageOptionsPanel = document.querySelector<HTMLElement>('[data-language-options]')
const languageOptions = [...document.querySelectorAll<HTMLButtonElement>('[data-language-option]')]
const languageSelectedLabel = document.querySelector<HTMLElement>('[data-language-selected-label]')
const volume = document.querySelector<HTMLInputElement>('[data-volume]')
const layerVolumeInputs = [...document.querySelectorAll<HTMLInputElement>('[data-layer-volume]')]
const leftFrequencyInput = document.querySelector<HTMLInputElement>('[data-ear-frequency="left"]')
const rightFrequencyInput = document.querySelector<HTMLInputElement>('[data-ear-frequency="right"]')
const beatFrequency = document.querySelector<HTMLOutputElement>('[data-beat-frequency]')
const carrierFrequency = document.querySelector<HTMLOutputElement>('[data-carrier-frequency]')
const musicFile = document.querySelector<HTMLInputElement>('[data-music-file]')
const musicFileName = document.querySelector<HTMLElement>('[data-music-file-name]')
const musicLoop = document.querySelector<HTMLInputElement>('[data-music-loop]')
const musicStatus = document.querySelector<HTMLOutputElement>('[data-music-status]')
const exportDuration = document.querySelector<HTMLInputElement>('[data-export-duration]')
const exportStatus = document.querySelector<HTMLOutputElement>('[data-export-status]')
const segments = [...document.querySelectorAll<HTMLButtonElement>('[data-intent]')]
const presetCards = [...document.querySelectorAll<HTMLElement>('[data-preset]')]
const paletteSelect = document.querySelector<HTMLElement>('[data-palette-select]')
const paletteToggle = document.querySelector<HTMLButtonElement>('[data-palette-toggle]')
const paletteOptionsPanel = document.querySelector<HTMLElement>('[data-palette-options]')
const paletteOptions = [...document.querySelectorAll<HTMLButtonElement>('[data-palette-option]')]
const paletteSelectedLabel = document.querySelector<HTMLElement>('[data-palette-selected-label]')
const muteInputs = [...document.querySelectorAll<HTMLInputElement>('[data-mute-layer]')]
const soloButtons = [...document.querySelectorAll<HTMLButtonElement>('[data-solo-layer]')]
const meterBars = new Map(
  [...document.querySelectorAll<HTMLElement>('[data-meter-bar]')].map((element) => [
    element.dataset.meterBar,
    element,
  ]),
)
const meterOutputs = new Map(
  [...document.querySelectorAll<HTMLOutputElement>('[data-meter-output]')].map((element) => [
    element.dataset.meterOutput,
    element,
  ]),
)

function getEngine(): AudioEngine {
  engine ??= new AudioEngine({ masterVolume: Number(volume?.value ?? 0.6) })
  return engine
}

function translate(key: TranslationKey, params?: TranslationParams): string {
  return t(preferencesStore.language, key, params)
}

function writeOutput(output: HTMLOutputElement | null, value: string): void {
  if (output) {
    output.value = value
    output.textContent = value
  }
}

function renderMessage(message: MessageState): string {
  if ('text' in message) {
    return message.text
  }

  return translate(message.key, message.params)
}

function setStatusMessage(key: TranslationKey, params?: TranslationParams): void {
  currentStatus = { key, params }
  writeOutput(status, renderMessage(currentStatus))
}

function setStatusText(value: string): void {
  currentStatus = { text: value }
  writeOutput(status, value)
}

function setMusicStatusMessage(key: TranslationKey, params?: TranslationParams): void {
  currentMusicStatus = { key, params }
  writeOutput(musicStatus, renderMessage(currentMusicStatus))
}

function setMusicStatusText(value: string): void {
  currentMusicStatus = { text: value }
  writeOutput(musicStatus, value)
}

function renderMusicFileName(): void {
  if (musicFileName) {
    musicFileName.textContent = selectedMusicFileName ?? translate('music.noFile')
  }
}

function setExportStatusMessage(key: TranslationKey, params?: TranslationParams): void {
  currentExportStatus = { key, params }
  writeOutput(exportStatus, renderMessage(currentExportStatus))
}

function setExportStatusText(value: string): void {
  currentExportStatus = { text: value }
  writeOutput(exportStatus, value)
}

function getModeLabel(intent: NeuroIntent): string {
  return translate(modeLabelKeys[intent])
}

function getPresetDisplayName(presetId: string, fallback: string): string {
  const key = presetNameKeys[presetId]

  return key ? translate(key) : fallback
}

function updatePresetCards(): void {
  for (const card of presetCards) {
    const preset = DEFAULT_PRESETS.find((item) => item.id === card.dataset.preset)

    if (!preset) {
      continue
    }

    const intent = card.querySelector<HTMLElement>('[data-preset-intent]')
    const name = card.querySelector<HTMLElement>('[data-preset-name]')
    const wave = card.querySelector<HTMLElement>('[data-preset-wave]')

    if (intent) {
      intent.textContent = translate(intentLabelKeys[preset.intent])
    }

    if (name) {
      name.textContent = getPresetDisplayName(preset.id, preset.name)
    }

    if (wave) {
      const waveName = translate(waveLabelKeys[preset.wave] ?? 'wave.beta')
      wave.textContent = `${waveName} ${preset.layers.binaural?.beatFrequency ?? ''} Hz`
    }
  }
}

function applyTranslations(): void {
  document.documentElement.lang = preferencesStore.language

  for (const element of document.querySelectorAll<HTMLElement>('[data-i18n]')) {
    const key = element.dataset.i18n as TranslationKey | undefined

    if (key) {
      element.textContent = translate(key)
    }
  }

  for (const element of document.querySelectorAll<HTMLElement>('[data-i18n-aria-label]')) {
    const key = element.dataset.i18nAriaLabel as TranslationKey | undefined

    if (key) {
      element.setAttribute('aria-label', translate(key))
    }
  }

  updateLanguageUi()

  if (paletteSelect) {
    updatePaletteUi()
  }

  updateFrequencyReadout(currentFrequencies)
  updatePresetCards()
  renderMusicFileName()
  writeOutput(status, renderMessage(currentStatus))
  writeOutput(musicStatus, renderMessage(currentMusicStatus))
  writeOutput(exportStatus, renderMessage(currentExportStatus))
}

function getPresetFrequencies(presetId: string): BinauralFrequencyState {
  const preset = DEFAULT_PRESETS.find((item) => item.id === presetId) ?? DEFAULT_PRESETS[0]
  const binaural = preset.layers.binaural

  if (binaural?.leftFrequency !== undefined && binaural.rightFrequency !== undefined) {
    return analyzeBinauralFrequencies(binaural.leftFrequency, binaural.rightFrequency)
  }

  const frequencies = resolveBinauralFrequencies(
    binaural?.carrierFrequency ?? 180,
    binaural?.beatFrequency ?? 6,
  )

  return analyzeBinauralFrequencies(frequencies.leftFrequency, frequencies.rightFrequency)
}

function getPresetIdForIntent(intent: NeuroIntent): string {
  return DEFAULT_PRESETS.find((preset) => preset.intent === intent)?.id ?? selectedPresetId
}

function updateFrequencyReadout(frequencies = currentFrequencies): void {
  currentFrequencies = frequencies

  if (leftFrequencyInput && document.activeElement !== leftFrequencyInput) {
    leftFrequencyInput.value = frequencies.leftFrequency.toFixed(1)
  }

  if (rightFrequencyInput && document.activeElement !== rightFrequencyInput) {
    rightFrequencyInput.value = frequencies.rightFrequency.toFixed(1)
  }

  if (beatFrequency) {
    beatFrequency.value = translate('readout.beat', {
      value: frequencies.beatFrequency.toFixed(1),
    })
    beatFrequency.textContent = beatFrequency.value
  }

  if (carrierFrequency) {
    carrierFrequency.value = translate('readout.carrier', {
      value: frequencies.carrierFrequency.toFixed(1),
    })
    carrierFrequency.textContent = carrierFrequency.value
  }
}

function updateModeUi(): void {
  for (const segment of segments) {
    segment.classList.toggle('is-active', segment.dataset.intent === selectedIntent)
  }

  for (const card of presetCards) {
    card.classList.toggle('is-active', card.dataset.preset === selectedPresetId)
  }
}

function getEffectiveLayerVolume(layerId: MixLayerId): number {
  if (soloLayer && soloLayer !== layerId) {
    return 0
  }

  if (mutedLayers.has(layerId)) {
    return 0
  }

  return layerVolumes[layerId]
}

function getMixOptions(): {
  binauralVolume: number
  noiseVolume: number
  amplitudeModulationVolume: number
  musicVolume: number
  musicLoop: boolean
} {
  return {
    binauralVolume: getEffectiveLayerVolume('binaural'),
    noiseVolume: getEffectiveLayerVolume('noise'),
    amplitudeModulationVolume: getEffectiveLayerVolume('amplitudeModulation'),
    musicVolume: getEffectiveLayerVolume('music'),
    musicLoop: musicLoop?.checked ?? true,
  }
}

function applyMixVolumes(): void {
  if (!engine) {
    return
  }

  const mix = getMixOptions()
  engine.setBinauralVolume(mix.binauralVolume)
  engine.setNoiseVolume(mix.noiseVolume)
  engine.setAmplitudeModulationVolume(mix.amplitudeModulationVolume)
  engine.setMusicVolume(mix.musicVolume)
}

function updateSoloUi(): void {
  for (const button of soloButtons) {
    const buttonLayer = button.dataset.soloLayer
    button.classList.toggle(
      'is-active',
      soloLayer ? buttonLayer === soloLayer : buttonLayer === 'none',
    )
  }
}

function updatePaletteUi(): void {
  if (paletteSelectedLabel) {
    paletteSelectedLabel.textContent = translate(paletteLabelKeys[preferencesStore.palette])
  }

  for (const option of paletteOptions) {
    const isActive = option.dataset.paletteOption === preferencesStore.palette
    option.classList.toggle('is-active', isActive)
    option.setAttribute('aria-selected', String(isActive))
  }
}

function getLanguageShortLabel(language: Language): string {
  return language === 'pt-BR' ? 'PT-BR' : language.toUpperCase()
}

function updateLanguageUi(): void {
  if (languageSelectedLabel) {
    languageSelectedLabel.textContent = getLanguageShortLabel(preferencesStore.language)
  }

  for (const option of languageOptions) {
    const isActive = option.dataset.languageOption === preferencesStore.language
    option.classList.toggle('is-active', isActive)
    option.setAttribute('aria-selected', String(isActive))
  }
}

function positionLanguageMenu(): void {
  if (!languageSelect || !languageOptionsPanel) {
    return
  }

  const rect = languageSelect.getBoundingClientRect()
  const viewportPadding = 12
  const menuWidth = Math.min(126, globalThis.innerWidth - viewportPadding * 2)
  const left = Math.min(
    Math.max(viewportPadding, rect.left),
    globalThis.innerWidth - menuWidth - viewportPadding,
  )

  languageOptionsPanel.style.setProperty('--language-menu-left', `${left}px`)
  languageOptionsPanel.style.setProperty('--language-menu-top', `${rect.bottom + 8}px`)
  languageOptionsPanel.style.setProperty('--language-menu-width', `${menuWidth}px`)
}

function setLanguageMenuOpen(isOpen: boolean): void {
  if (isOpen && languageOptionsPanel && languageOptionsPanel.parentElement !== document.body) {
    document.body.append(languageOptionsPanel)
  }

  if (isOpen) {
    positionLanguageMenu()
  }

  languageSelect?.classList.toggle('is-open', isOpen)
  languageOptionsPanel?.classList.toggle('is-open', isOpen)
  languageToggle?.setAttribute('aria-expanded', String(isOpen))
}

function focusLanguageOption(language: Language): void {
  languageOptions.find((option) => option.dataset.languageOption === language)?.focus()
}

function positionPaletteMenu(): void {
  if (!paletteSelect || !paletteOptionsPanel) {
    return
  }

  const rect = paletteSelect.getBoundingClientRect()
  const viewportPadding = 12
  const menuWidth = Math.min(280, globalThis.innerWidth - viewportPadding * 2)
  const left = Math.min(
    Math.max(viewportPadding, rect.right - menuWidth),
    globalThis.innerWidth - menuWidth - viewportPadding,
  )

  paletteOptionsPanel.style.setProperty('--palette-menu-left', `${left}px`)
  paletteOptionsPanel.style.setProperty('--palette-menu-top', `${rect.bottom + 8}px`)
  paletteOptionsPanel.style.setProperty('--palette-menu-width', `${menuWidth}px`)
}

function setPaletteMenuOpen(isOpen: boolean): void {
  if (isOpen && paletteOptionsPanel && paletteOptionsPanel.parentElement !== document.body) {
    document.body.append(paletteOptionsPanel)
  }

  if (isOpen) {
    positionPaletteMenu()
  }

  paletteSelect?.classList.toggle('is-open', isOpen)
  paletteOptionsPanel?.classList.toggle('is-open', isOpen)
  paletteToggle?.setAttribute('aria-expanded', String(isOpen))
}

function focusPaletteOption(palette: PaletteId): void {
  paletteOptions.find((option) => option.dataset.paletteOption === palette)?.focus()
}

function setPalette(palette: PaletteId): void {
  preferencesStore.setPalette(palette)
  document.documentElement.dataset.palette = palette
  updatePaletteUi()
}

function setLanguage(language: Language): void {
  preferencesStore.setLanguage(language)
  applyTranslations()
}

function isSupportedLanguage(value: string): value is Language {
  return LANGUAGES.some((language) => language.id === value)
}

function isSupportedPalette(value: string | undefined): value is PaletteId {
  return PALETTE_IDS.some((palette) => palette === value)
}

async function startSelectedSession(): Promise<void> {
  const preset = await getEngine().start(selectedPresetId, {
    binauralFrequencies: currentFrequencies,
    ...getMixOptions(),
  })
  setStatusMessage('status.playing', {
    hz: currentFrequencies.beatFrequency.toFixed(1),
    preset: getPresetDisplayName(preset.id, preset.name),
  })
}

async function syncModeFromBeat(frequencies: BinauralFrequencyState): Promise<void> {
  const nextIntent = resolveIntentFromBeatFrequency(frequencies.beatFrequency)

  if (nextIntent === selectedIntent) {
    return
  }

  const requestId = ++modeChangeRequest
  selectedIntent = nextIntent
  selectedPresetId = getPresetIdForIntent(nextIntent)
  updateModeUi()

  if (engine?.state !== 'playing') {
    setStatusMessage('status.modeSelected', {
      hz: frequencies.beatFrequency.toFixed(1),
      mode: getModeLabel(selectedIntent),
    })
    return
  }

  try {
    await startSelectedSession()

    if (requestId === modeChangeRequest) {
      setStatusMessage('status.modeApplied', {
        hz: frequencies.beatFrequency.toFixed(1),
        mode: getModeLabel(selectedIntent),
      })
    }
  } catch (error) {
    if (error instanceof Error) {
      setStatusText(error.message)
    } else {
      setStatusMessage('status.unableMode')
    }
  }
}

function applyEarFrequencyInput(): void {
  const leftFrequency = Number(leftFrequencyInput?.value ?? currentFrequencies.leftFrequency)
  const rightFrequency = Number(rightFrequencyInput?.value ?? currentFrequencies.rightFrequency)
  const frequencies = analyzeBinauralFrequencies(leftFrequency, rightFrequency)

  if (engine?.state === 'playing') {
    updateFrequencyReadout(
      engine.setBinauralFrequencies(frequencies.leftFrequency, frequencies.rightFrequency, 0.08),
    )
    void syncModeFromBeat(currentFrequencies)
    return
  }

  updateFrequencyReadout(frequencies)
  void syncModeFromBeat(currentFrequencies)
}

async function selectIntent(intent: NeuroIntent): Promise<void> {
  selectedIntent = intent
  selectedPresetId = getPresetIdForIntent(intent)
  updateFrequencyReadout(getPresetFrequencies(selectedPresetId))
  updateModeUi()

  if (engine?.state === 'playing') {
    await startSelectedSession()
  }
}

async function selectPreset(presetId: string): Promise<void> {
  const preset = DEFAULT_PRESETS.find((item) => item.id === presetId)

  if (!preset) {
    return
  }

  selectedPresetId = preset.id
  selectedIntent = preset.intent
  updateFrequencyReadout(getPresetFrequencies(selectedPresetId))
  updateModeUi()

  if (engine?.state === 'playing') {
    await startSelectedSession()
  }
}

for (const segment of segments) {
  segment.addEventListener('click', () => {
    const intent = segment.dataset.intent as NeuroIntent | undefined

    if (intent) {
      void selectIntent(intent)
    }
  })
}

for (const card of presetCards) {
  card.addEventListener('click', () => {
    void selectPreset(card.dataset.preset ?? selectedPresetId)
  })
}

languageToggle?.addEventListener('click', () => {
  const isOpen = languageSelect?.classList.contains('is-open') ?? false
  setLanguageMenuOpen(!isOpen)
})

languageToggle?.addEventListener('keydown', (event) => {
  if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') {
    event.preventDefault()
    setLanguageMenuOpen(true)
    focusLanguageOption(preferencesStore.language)
  }
})

paletteToggle?.addEventListener('click', () => {
  const isOpen = paletteSelect?.classList.contains('is-open') ?? false
  setPaletteMenuOpen(!isOpen)
})

paletteToggle?.addEventListener('keydown', (event) => {
  if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') {
    event.preventDefault()
    setPaletteMenuOpen(true)
    focusPaletteOption(preferencesStore.palette)
  }
})

for (const option of languageOptions) {
  option.addEventListener('click', () => {
    const language = option.dataset.languageOption

    if (language && isSupportedLanguage(language)) {
      setLanguage(language)
      setLanguageMenuOpen(false)
      languageToggle?.focus()
    }
  })

  option.addEventListener('keydown', (event) => {
    const currentIndex = languageOptions.indexOf(option)

    if (event.key === 'Escape') {
      event.preventDefault()
      setLanguageMenuOpen(false)
      languageToggle?.focus()
      return
    }

    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const direction = event.key === 'ArrowDown' ? 1 : -1
      const nextIndex = (currentIndex + direction + languageOptions.length) % languageOptions.length
      languageOptions[nextIndex]?.focus()
    }
  })
}

for (const option of paletteOptions) {
  option.addEventListener('click', () => {
    const palette = option.dataset.paletteOption

    if (isSupportedPalette(palette)) {
      setPalette(palette)
      setPaletteMenuOpen(false)
      paletteToggle?.focus()
    }
  })

  option.addEventListener('keydown', (event) => {
    const currentIndex = paletteOptions.indexOf(option)

    if (event.key === 'Escape') {
      event.preventDefault()
      setPaletteMenuOpen(false)
      paletteToggle?.focus()
      return
    }

    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const direction = event.key === 'ArrowDown' ? 1 : -1
      const nextIndex = (currentIndex + direction + paletteOptions.length) % paletteOptions.length
      paletteOptions[nextIndex]?.focus()
    }
  })
}

document.addEventListener('click', (event) => {
  const target = event.target as Node

  if (languageSelect && !languageSelect.contains(target) && !languageOptionsPanel?.contains(target)) {
    setLanguageMenuOpen(false)
  }

  if (paletteSelect && !paletteSelect.contains(target) && !paletteOptionsPanel?.contains(target)) {
    setPaletteMenuOpen(false)
  }
})

globalThis.addEventListener('resize', () => {
  if (languageSelect?.classList.contains('is-open')) {
    positionLanguageMenu()
  }

  if (paletteSelect?.classList.contains('is-open')) {
    positionPaletteMenu()
  }
})

globalThis.addEventListener(
  'scroll',
  () => {
    if (languageSelect?.classList.contains('is-open')) {
      positionLanguageMenu()
    }

    if (paletteSelect?.classList.contains('is-open')) {
      positionPaletteMenu()
    }
  },
  true,
)

document
  .querySelector<HTMLButtonElement>('[data-action="start"]')
  ?.addEventListener('click', async () => {
    try {
      await startSelectedSession()
    } catch (error) {
      if (error instanceof Error) {
        setStatusText(error.message)
      } else {
        setStatusMessage('status.unableStart')
      }
    }
  })

document.querySelector<HTMLButtonElement>('[data-action="stop"]')?.addEventListener('click', () => {
  engine?.stop()
  setStatusMessage('status.stopped')
})

volume?.addEventListener('input', () => {
  getEngine().setMasterVolume(Number(volume.value))
})

for (const input of layerVolumeInputs) {
  input.addEventListener('input', () => {
    const layerId = input.dataset.layerVolume as MixLayerId | undefined

    if (!layerId || !mixLayerIds.includes(layerId)) {
      return
    }

    layerVolumes[layerId] = Number(input.value)
    applyMixVolumes()
  })
}

for (const input of muteInputs) {
  input.addEventListener('change', () => {
    const layerId = input.dataset.muteLayer as MixLayerId | undefined

    if (!layerId || !mixLayerIds.includes(layerId)) {
      return
    }

    if (input.checked) {
      mutedLayers.add(layerId)
    } else {
      mutedLayers.delete(layerId)
    }

    applyMixVolumes()
  })
}

for (const button of soloButtons) {
  button.addEventListener('click', () => {
    const layerId = button.dataset.soloLayer as MixLayerId | 'none' | undefined
    soloLayer = layerId && layerId !== 'none' ? layerId : undefined
    updateSoloUi()
    applyMixVolumes()
  })
}

leftFrequencyInput?.addEventListener('input', applyEarFrequencyInput)
rightFrequencyInput?.addEventListener('input', applyEarFrequencyInput)

musicFile?.addEventListener('change', async () => {
  const file = musicFile.files?.[0]

  if (!file) {
    return
  }

  try {
    setMusicStatusMessage('music.loading', { name: file.name })
    selectedMusicBuffer = await getEngine().loadBackgroundMusic(file)
    applyMixVolumes()
    getEngine().setMusicLoop(musicLoop?.checked ?? true)
    selectedMusicFileName = file.name
    renderMusicFileName()
    setMusicStatusMessage('music.ready', { name: file.name })
  } catch (error) {
    if (error instanceof Error) {
      setMusicStatusText(error.message)
    } else {
      setMusicStatusMessage('music.unableLoad')
    }
  }
})

musicLoop?.addEventListener('change', () => {
  getEngine().setMusicLoop(musicLoop.checked)
})

document
  .querySelector<HTMLButtonElement>('[data-action="clear-music"]')
  ?.addEventListener('click', () => {
    engine?.clearBackgroundMusic()
    selectedMusicBuffer = undefined

    if (musicFile) {
      musicFile.value = ''
    }

    selectedMusicFileName = undefined
    renderMusicFileName()
    setMusicStatusMessage('music.noLoaded')
  })

document
  .querySelector<HTMLButtonElement>('[data-action="download"]')
  ?.addEventListener('click', async () => {
    const preset = DEFAULT_PRESETS.find((item) => item.id === selectedPresetId)

    if (!preset) {
      setExportStatusMessage('export.presetMissing')
      return
    }

    try {
      const durationSeconds = Math.max(5, Number(exportDuration?.value ?? 60))

      setExportStatusMessage('export.rendering')
      const blob = await renderPresetToWavBlob(preset, {
        durationSeconds,
        binauralFrequencies: currentFrequencies,
        masterVolume: Number(volume?.value ?? preset.masterVolume ?? 0.6),
        musicBuffer: selectedMusicBuffer,
        ...getMixOptions(),
      })
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = `neuroflow-${selectedIntent}-${currentFrequencies.beatFrequency.toFixed(1)}hz.wav`
      document.body.append(anchor)
      anchor.click()
      anchor.remove()
      globalThis.setTimeout(() => URL.revokeObjectURL(url), 10_000)
      setExportStatusMessage('export.downloaded', { duration: durationSeconds })
    } catch (error) {
      if (error instanceof Error) {
        setExportStatusText(error.message)
      } else {
        setExportStatusMessage('export.unable')
      }
    }
  })

setPalette(preferencesStore.palette)
applyTranslations()
void selectIntent(selectedIntent)
updateSoloUi()

function updateMeters(): void {
  const levels =
    engine?.getMeterLevels() ??
    ({
      generated: 0,
      music: 0,
      master: 0,
    } as const)

  for (const [meterId, level] of Object.entries(levels)) {
    const scaledLevel = Math.min(1, level * 4)
    const percent = Math.round(scaledLevel * 100)
    const bar = meterBars.get(meterId)
    const output = meterOutputs.get(meterId)

    if (bar) {
      bar.style.transform = `scaleX(${scaledLevel})`
    }

    if (output) {
      output.value = `${percent}%`
      output.textContent = output.value
    }
  }

  requestAnimationFrame(updateMeters)
}

requestAnimationFrame(updateMeters)
