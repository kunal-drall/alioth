import * as SystemUI from 'expo-system-ui'
import { useEffect } from 'react'
import { Uniwind, useUniwind } from 'uniwind'

export type Theme = 'dark' | 'light' | 'system'
export type ThemeOption = { label: string; name: Theme }

// Alioth palette (see src/global.css): Sky, Paper, Starlight.
export const PALETTE = {
  sky: '#17124A',
  dusk: '#241D63',
  twilight: '#30287F',
  lilac: '#C9C2FF',
  paper: '#F6F4FF',
  star: '#FFD23F',
  bloom: '#FF7AC6',
  mint: '#48E5A4',
  ember: '#FF6B5E',
} as const
const BG_DARK = PALETTE.sky
const BG_LIGHT = PALETTE.paper
const FG_DARK = PALETTE.paper
const FG_LIGHT = PALETTE.sky
const MUTED_DARK = '#A9A2DC'
const MUTED_LIGHT = '#645E94'

const themes: ThemeOption[] = [
  { label: 'Dark', name: 'dark' },
  { label: 'Light', name: 'light' },
  { label: 'System', name: 'system' },
]

export interface UseThemeResult {
  activeTheme: Theme
  backgroundColor: string
  downColor: string
  foregroundColor: string
  iconColor: { default: string; selected: string }
  indicatorColor: string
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
  const backgroundColor = isLight ? BG_LIGHT : BG_DARK
  const foregroundColor = isLight ? FG_LIGHT : FG_DARK
  const mutedColor = isLight ? MUTED_LIGHT : MUTED_DARK
  // Starlight reads on the night sky; on Paper the ink colour carries the tint instead.
  const tintColor = isLight ? PALETTE.sky : PALETTE.star
  const surfaceColor = isLight ? '#FFFFFF' : PALETTE.dusk
  const upColor = isLight ? '#0A9A5E' : PALETTE.mint
  const downColor = isLight ? '#D93A2E' : PALETTE.ember

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(backgroundColor).catch(() => undefined)
  }, [backgroundColor])

  return {
    activeTheme: hasAdaptiveThemes ? 'system' : theme,
    backgroundColor,
    foregroundColor,
    iconColor: { default: mutedColor, selected: tintColor },
    downColor,
    indicatorColor: isLight ? '#ECE9FF' : PALETTE.twilight,
    isDark,
    isLight,
    mutedColor,
    navigationHeaderOptions: {
      headerShadowVisible: false,
      headerStyle: { backgroundColor },
      headerTitleAlign: 'left',
      headerTintColor: tintColor,
      headerTitleStyle: { color: foregroundColor, fontFamily: 'Manrope_700Bold' },
    },
    theme,
    themes,
    surfaceColor,
    tintColor,
    upColor,
  }
}
