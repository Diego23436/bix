/**
 * Channel names, kept apart from the schemas in `ipc.ts` so the preload can
 * use them without loading the validation library.
 */
export const IPC_CHANNELS = {
  appVersion: 'app:version',
  sourcesList: 'sources:list',
  themeGet: 'theme:get',
  themeSet: 'theme:set',
  windowMinimize: 'window:minimize',
  windowToggleMaximize: 'window:toggle-maximize',
  windowClose: 'window:close',
  windowIsMaximized: 'window:is-maximized',
} as const

/** Messages that the main process sends to a page on its own. */
export const IPC_EVENTS = {
  windowMaximizedChanged: 'window:maximized-changed',
} as const
