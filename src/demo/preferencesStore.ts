import { createPinia, defineStore, setActivePinia } from 'pinia'

import { getBrowserLanguage, isLanguage, type Language } from './i18n'

export const PALETTE_IDS = ['focus', 'relax', 'sleep', 'deep-space'] as const

export type PaletteId = (typeof PALETTE_IDS)[number]

type PreferencesState = {
  language: Language
  palette: PaletteId
}

const STORAGE_KEY = 'neuroflow-engine.preferences'

function isPalette(value: string | undefined): value is PaletteId {
  return PALETTE_IDS.some((palette) => palette === value)
}

function readStoredPreferences(): Partial<PreferencesState> {
  try {
    const rawValue = globalThis.localStorage?.getItem(STORAGE_KEY)

    if (!rawValue) {
      return {}
    }

    const parsedValue = JSON.parse(rawValue) as Partial<Record<keyof PreferencesState, string>>

    return {
      language: isLanguage(parsedValue.language) ? parsedValue.language : undefined,
      palette: isPalette(parsedValue.palette) ? parsedValue.palette : undefined,
    }
  } catch {
    return {}
  }
}

function persistPreferences(preferences: PreferencesState): void {
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(preferences))
  } catch {
    // Ignore unavailable storage, for example private windows or SSR-like tests.
  }
}

const storedPreferences = readStoredPreferences()
const preferencesPinia = createPinia()

setActivePinia(preferencesPinia)

export const usePreferencesStore = defineStore('preferences', {
  state: (): PreferencesState => ({
    language: storedPreferences.language ?? getBrowserLanguage(),
    palette: storedPreferences.palette ?? 'focus',
  }),
  actions: {
    setLanguage(language: Language) {
      this.language = language
      persistPreferences(this.$state)
    },
    setPalette(palette: PaletteId) {
      this.palette = palette
      persistPreferences(this.$state)
    },
  },
})

export const preferencesStore = usePreferencesStore(preferencesPinia)
