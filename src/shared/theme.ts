/** The choices of the theme switch. "system" follows the operating system. */
export const THEME_PREFERENCES = ['dark', 'light', 'system'] as const

export type ThemePreference = (typeof THEME_PREFERENCES)[number]
