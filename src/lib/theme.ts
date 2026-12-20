export type ThemePreference = 'system' | 'light' | 'dark'

export function isThemePreference(value: string): value is ThemePreference {
  return value === 'system' || value === 'light' || value === 'dark'
}

export function readThemePreference(): ThemePreference {
  try {
    const saved = localStorage.getItem('fampay-theme')
    return saved && isThemePreference(saved) ? saved : 'system'
  } catch (error) {
    console.error('Unable to read the FamPay theme preference.', error)
    return 'system'
  }
}
