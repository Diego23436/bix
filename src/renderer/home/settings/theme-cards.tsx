/** Dark, Light or the system's choice, each with a small picture. */
import { Check } from 'lucide-react'
import { RadioGroup } from 'radix-ui'

import { THEME_PREFERENCES } from '../../../shared/theme'
import type { ThemePreference } from '../../../shared/theme'
import { cx } from '../../ui/cx'
import { ICON } from '../../ui/icon'

const NAMES: Record<ThemePreference, string> = {
  dark: 'Dark',
  light: 'Light',
  system: 'Match system',
}

const MINI = {
  dark: {
    back: 'bg-(--mini-dark-bg)',
    window: 'bg-(--mini-dark-window)',
    line: 'bg-(--mini-dark-line)',
    text: 'bg-(--mini-dark-text)',
  },
  light: {
    back: 'bg-(--mini-light-bg)',
    window: 'bg-(--mini-light-window)',
    line: 'bg-(--mini-light-line)',
    text: 'bg-(--mini-light-text)',
  },
}

/** A tiny window drawn with the colours of one theme. */
function Mini({ theme }: { theme: 'dark' | 'light' }): React.JSX.Element {
  const colour = MINI[theme]

  return (
    <span className={cx('flex h-full flex-1 gap-1 p-2', colour.back)}>
      <span className="flex w-1/4 flex-col gap-1 pt-1">
        <span className="h-1 rounded-full bg-accent" />
        <span className={cx('h-1 rounded-full', colour.line)} />
        <span className={cx('h-1 rounded-full', colour.line)} />
      </span>
      <span className={cx('flex flex-1 flex-col justify-between rounded-sm p-1', colour.window)}>
        <span className={cx('h-1 w-1/2 rounded-full', colour.text)} />
        <span className="h-2 w-1/3 self-end rounded-full bg-accent" />
      </span>
    </span>
  )
}

export function ThemeCards({ value }: { value: ThemePreference }): React.JSX.Element {
  return (
    <RadioGroup.Root
      aria-label="Theme"
      value={value}
      onValueChange={(next) => void window.bix.theme.set(next as ThemePreference)}
      className="grid grid-cols-3 gap-3 border-b border-border py-3"
    >
      {THEME_PREFERENCES.map((theme) => (
        <RadioGroup.Item key={theme} value={theme} className="group flex flex-col gap-2 text-left">
          <span className="relative flex h-24 w-full overflow-hidden rounded-md border border-border group-data-[state=checked]:border-accent">
            {theme !== 'light' && <Mini theme="dark" />}
            {theme !== 'dark' && <Mini theme="light" />}
            <RadioGroup.Indicator className="absolute top-2 right-2 flex size-5 items-center justify-center rounded-full bg-accent text-on-accent">
              <Check {...ICON} size={12} aria-hidden />
            </RadioGroup.Indicator>
          </span>
          <span className="text-body">{NAMES[theme]}</span>
        </RadioGroup.Item>
      ))}
    </RadioGroup.Root>
  )
}
