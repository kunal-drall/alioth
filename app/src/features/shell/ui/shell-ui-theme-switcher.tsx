import type { Theme } from '@/features/shell/data-access/use-theme'
import { setTheme, useTheme } from '@/features/shell/data-access/use-theme'
import { Segmented } from '@/features/alioth/ui/kit'

const ICONS = {
  dark: 'moon-outline',
  light: 'sunny-outline',
  system: 'phone-portrait-outline',
} as const

export function ShellUiThemeSwitcher() {
  const { activeTheme, themes } = useTheme()
  return (
    <Segmented<Theme>
      onChange={setTheme}
      options={themes.map((t) => ({ value: t.name, label: t.label, icon: ICONS[t.name] }))}
      value={activeTheme}
    />
  )
}
