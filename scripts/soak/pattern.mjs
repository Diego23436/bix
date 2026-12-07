/**
 * The window that the soak test records. It is its own program because Bix
 * never lists its own windows.
 */
import { join } from 'node:path'

import { app, BrowserWindow } from 'electron'

const period = process.env['SOAK_PERIOD'] ?? '10'
const windowed = process.env['SOAK_WINDOWED'] === '1'

app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required')
// A covered window would be drawn less often, and frames would seem lost.
app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion')

void app.whenReady().then(async () => {
  const window = new BrowserWindow({
    width: 960,
    height: 540,
    fullscreen: !windowed,
    autoHideMenuBar: true,
    alwaysOnTop: true,
    webPreferences: { backgroundThrottling: false },
  })
  await window.loadFile(join(import.meta.dirname, 'pattern.html'), { query: { period } })
})
