import { getSettings } from '../api'
import { getWindowsAccentColor } from '../../../core/api'
import * as E from 'fp-ts/Either'

export type ThemeId = 'dark' | 'light' | 'graphite' | 'catppuccin'

export interface ThemeOption {
  id: ThemeId
  label: string
  description: string
  isDark: boolean
  preview: {
    bg: string
    surface: string
    border: string
    primary: string
    text: string
  }
}

export const APP_THEMES: ThemeOption[] = [
  {
    id: 'dark',
    label: 'Dunkel',
    description: 'Tiefes Nachtblau mit klarem Kontrast',
    isDark: true,
    preview: {
      bg: '#090d16',
      surface: '#111827',
      border: '#1f293d',
      primary: '#3b82f6',
      text: '#f8fafc',
    },
  },
  {
    id: 'light',
    label: 'Hell',
    description: 'Sauberes, helles Farbschema',
    isDark: false,
    preview: {
      bg: '#f8fafc',
      surface: '#ffffff',
      border: '#e2e8f0',
      primary: '#2563eb',
      text: '#0f172a',
    },
  },
  {
    id: 'graphite',
    label: 'Graphite',
    description: 'Neutrales Anthrazit ohne Blaustich',
    isDark: true,
    preview: {
      bg: '#121214',
      surface: '#1b1b1e',
      border: '#2e2e33',
      primary: '#636b78',
      text: '#f3f3f5',
    },
  },
  {
    id: 'catppuccin',
    label: 'Catppuccin',
    description: 'Catppuccin Mocha mit sanften Pastelltönen',
    isDark: true,
    preview: {
      bg: '#11111b',
      surface: '#1e1e2e',
      border: '#45475a',
      primary: '#9361e8',
      text: '#cdd6f4',
    },
  },
]

const VALID_THEME_IDS = new Set<string>(APP_THEMES.map((t) => t.id))

export function resolveThemeMode(rawMode: string | undefined): ThemeId {
  if (rawMode && VALID_THEME_IDS.has(rawMode)) {
    return rawMode as ThemeId
  }
  if (rawMode === 'windows') {
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches
    return prefersDark ? 'dark' : 'light'
  }
  return 'dark'
}

export function useAppTheme() {
  const applyThemeMode = (mode: ThemeId) => {
    const root = document.documentElement
    root.dataset.theme = mode
    root.classList.toggle('dark', mode !== 'light')
  }

  const applyPrimaryColorOverride = (colorHex: string, isDark: boolean) => {
    const root = document.documentElement
    const hoverMixTarget = isDark ? 'white' : 'black'
    root.style.setProperty('--color-primary', colorHex)
    root.style.setProperty(
      '--color-primary-hover',
      `color-mix(in srgb, ${colorHex} 84%, ${hoverMixTarget})`,
    )
    root.style.setProperty(
      '--color-primary-light',
      `color-mix(in srgb, ${colorHex} 16%, transparent)`,
    )
  }

  const resetPrimaryColorOverride = () => {
    const root = document.documentElement
    root.style.removeProperty('--color-primary')
    root.style.removeProperty('--color-primary-hover')
    root.style.removeProperty('--color-primary-light')
  }

  const applyTheme = async (themeMode: string, useWindowsAccent: boolean) => {
    const resolved = resolveThemeMode(themeMode)
    applyThemeMode(resolved)

    if (!useWindowsAccent) {
      resetPrimaryColorOverride()
      return
    }

    const colorRes = await getWindowsAccentColor()()
    if (E.isRight(colorRes) && typeof colorRes.right === 'string' && colorRes.right.trim()) {
      applyPrimaryColorOverride(colorRes.right.trim(), resolved !== 'light')
    } else {
      resetPrimaryColorOverride()
    }
  }

  const initTheme = async () => {
    const res = await getSettings()()
    if (!E.isRight(res)) {
      applyThemeMode('dark')
      resetPrimaryColorOverride()
      return
    }
    const themeSetting = res.right.find((s) => s.key === 'theme_mode')
    const accentSetting = res.right.find((s) => s.key === 'use_windows_accent')

    const rawThemeMode =
      themeSetting && typeof themeSetting.value === 'string'
        ? themeSetting.value
        : 'dark'

    const useWindowsAccent = accentSetting
      ? accentSetting.value === 'true'
      : rawThemeMode === 'windows'

    await applyTheme(rawThemeMode, useWindowsAccent)
  }

  return {
    initTheme,
    applyTheme,
  }
}
