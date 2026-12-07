/**
 * Channel names, kept apart from the schemas in `ipc.ts` so the preload can
 * use them without loading the validation library.
 */
export const IPC_CHANNELS = {
  appVersion: 'app:version',
} as const
