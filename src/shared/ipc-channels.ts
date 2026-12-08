/**
 * Channel names, kept apart from the schemas in `ipc.ts` so the preload can
 * use them without loading the validation library.
 */
export const IPC_CHANNELS = {
  appVersion: 'app:version',
  recStart: 'rec:start',
  recPause: 'rec:pause',
  recResume: 'rec:resume',
  recStop: 'rec:stop',
  recCancel: 'rec:cancel',
  recMicMuted: 'rec:mic-muted',
  recState: 'rec:state',
  recOpen: 'rec:open',
  recReveal: 'rec:reveal',
  // Only the hidden recorder window may use these.
  recorderChunk: 'recorder:chunk',
  recorderLevels: 'recorder:levels',
  recorderProblem: 'recorder:problem',
  sourcesList: 'sources:list',
  libraryList: 'library:list',
  libraryDetails: 'library:details',
  libraryRename: 'library:rename',
  libraryTrash: 'library:trash',
  libraryPlay: 'library:play',
  libraryReveal: 'library:reveal',
  libraryCopyPath: 'library:copy-path',
  recoveryList: 'recovery:list',
  recoveryRepair: 'recovery:repair',
  recoveryDiscard: 'recovery:discard',
  appAbout: 'app:about',
  chooseFolder: 'settings:choose-folder',
  hotkeysCapture: 'hotkeys:capture',
  hotkeysFailed: 'hotkeys:failed',
  settingsGet: 'settings:get',
  settingsSet: 'settings:set',
  countdownFinish: 'countdown:finish',
  regionPick: 'region:pick',
  regionDone: 'region:done',
  barSize: 'bar:size',
  bubbleMove: 'bubble:move',
  bubbleRelease: 'bubble:release',
  diskStatus: 'system:disk',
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
  recStateChanged: 'rec:state-changed',
  audioLevels: 'audio:levels',
  settingsChanged: 'settings:changed',
  barAskCancel: 'bar:ask-cancel',
} as const
