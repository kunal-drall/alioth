import * as SystemUI from 'expo-system-ui'
import { useEffect } from 'react'
import { Uniwind, useUniwind } from 'uniwind'

export type Theme = 'dark' | 'light' | 'system'
export type ThemeOption = { label: string; name: Theme }

// Fixed brand colours (see src/global.css). Theme-aware colours come from useTheme() below.
// Royal, Violet and Ice are light, not ink: use them for glows and gradients only.
export const PALETTE = {
  night: '#0A0A23',
  royal: '#3D5BFF',
  violet: '#8B5CFF',
  ice: '#BFD0FF',
} as const

type Colors = {
  background: string
  surface: string
  raised: string
  foreground: string
  muted: string
  faint: string
  accent: string
  up: string
  down: string
  caution: string
  hairline: string
  segment: string
}

const DARK: Colors = {
  background: '#0A0A23',
  surface: '#141432',
  raised: '#1C1C40',
  foreground: '#F5F6FF',
  muted: '#9497C2',
  faint: '#5C5F8E',
  accent: '#8FA3FF',
  up: '#5BE3A6',
  down: '#FF7D8A',
  caution: '#F6C667',
  hairline: 'rgba(255,255,255,0.08)',
  segment: '#2C2C5A',
}

const LIGHT: Colors = {
  background: '#F4F5FA',
  surface: '#FFFFFF',
  raised: '#EDEEF6',
  foreground: '#0A0A23',
  muted: '#686B8F',
  faint: '#A6A8C2',
  accent: '#3D5BFF',
  up: '#0E8F5A',
  down: '#D2394A',
  caution: '#A26A00',
  hairline: 'rgba(10,10,35,0.08)',
  segment: '#FFFFFF',
}

const themes: ThemeOption[] = [
  { label: 'Dark', name: 'dark' },
  { label: 'Light', name: 'light' },
  { label: 'System', name: 'system' },
]

export interface UseThemeResult {
  activeTheme: Theme
  backgroundColor: string
  colors: Colors
  downColor: string
  foregroundColor: string
  iconColor: { default: string; selected: string }
  isDark: boolean
  isLight: boolean
  mutedColor: string
  navigationHeaderOptions: {
    headerShadowVisible: false
    headerStyle: { backgroundColor: string }
    headerTitleAlign: 'left'
    headerTintColor: string
    headerTitleStyle: { color: string; fontFamily: string }
  }
  theme: 'dark' | 'light'
  themes: ThemeOption[]
  surfaceColor: string
  tintColor: string
  upColor: string
}

export function setTheme(theme: Theme) {
  Uniwind.setTheme(theme)
}

export function useTheme(): UseThemeResult {
  const { hasAdaptiveThemes, theme } = useUniwind()
  const isDark = theme === 'dark'
  const isLight = theme === 'light'
  const colors = isLight ? LIGHT : DARK

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(colors.background).catch(() => undefined)
  }, [colors.background])

  return {
    activeTheme: hasAdaptiveThemes ? 'system' : theme,
    backgroundColor: colors.background,
    colors,
    downColor: colors.down,
    foregroundColor: colors.foreground,
    iconColor: { default: colors.muted, selected: colors.foreground },
    isDark,
    isLight,
    mutedColor: colors.muted,
    navigationHeaderOptions: {
      headerShadowVisible: false,
      headerStyle: { backgroundColor: colors.background },
      headerTitleAlign: 'left',
      headerTintColor: colors.foreground,
      headerTitleStyle: { color: colors.foreground, fontFamily: 'Geist_500Medium' },
    },
    theme,
    themes,
    surfaceColor: colors.surface,
    tintColor: colors.foreground,
    upColor: colors.up,
  }
}
