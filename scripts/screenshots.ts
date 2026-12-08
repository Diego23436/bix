/**
 * `npm run screenshots`: builds Bix with the gallery, opens it with made-up
 * sources and saves one picture per screen, theme and size.
 *
 * Optional arguments: an output folder, then sizes such as 880x600.
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

import { _electron } from 'playwright'
import type { ElectronApplication, Page } from 'playwright'

import { IPC_EVENTS } from '../src/shared/ipc-channels.ts'
import { DEMO_NAME, makeDemoRecording } from './demo-recording.ts'
import { upperCaseDriveLetter } from './drive-letter.ts'

const root = upperCaseDriveLetter(process.cwd())
const [folderArgument = 'docs/screenshots', ...sizeArguments] = process.argv.slice(2)
const folder = resolve(root, folderArgument)
const sizes = (sizeArguments.length > 0 ? sizeArguments : ['1280x800', '1920x1080']).map((size) => {
  const [width = 0, height = 0] = size.split('x').map(Number)

  return { width, height }
})
const MAX_BYTES = 400 * 1024

function build(): void {
  const result = spawnSync(
    process.execPath,
    [join(root, 'node_modules/electron-vite/bin/electron-vite.js'), 'build'],
    { cwd: root, stdio: 'inherit', env: { ...process.env, BIX_GALLERY: '1' } },
  )

  if (result.status !== 0) {
    throw new Error('The build failed')
  }
}

/** Shows the hover, press and focus looks asked for with `data-force`. */
async function forceStates(page: Page): Promise<void> {
  const session = await page.context().newCDPSession(page)

  await session.send('DOM.enable')
  await session.send('CSS.enable')
  const { root: document } = await session.send('DOM.getDocument', { depth: -1 })

  for (const state of ['hover', 'active', 'focus-visible']) {
    const { nodeIds } = await session.send('DOM.querySelectorAll', {
      nodeId: document.nodeId,
      selector: `[data-force="${state}"] > *`,
    })

    for (const nodeId of nodeIds) {
      await session.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: [state] })
    }
  }
}

async function save(page: Page, name: string): Promise<void> {
  // Let fonts load and entry animations end.
  await page.evaluate('document.fonts.ready')
  await page.waitForTimeout(500)

  const path = join(folder, `${name}.png`)

  await page.screenshot({ path })

  if (statSync(path).size > MAX_BYTES) {
    throw new Error(`${name}.png is larger than 400 KB`)
  }

  console.log(`saved ${name}.png`)
}

/** Studio on the made-up recording, with one cut and a title. */
async function studioPicture(home: Page, app: ElectronApplication, suffix: string) {
  const opened = app.waitForEvent('window')
  await home.evaluate(`window.bix.studio.open('${DEMO_NAME}')`)
  const page = await opened
  await page.emulateMedia({ colorScheme: null })
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.getByRole('slider', { name: 'Ruler' }).waitFor()
  // The pictures of the video and the sound waves take a moment.
  await page.waitForTimeout(4000)

  if ((await page.locator('[data-clip]').count()) === 1) {
    for (let second = 0; second < 30; second += 1) {
      await page.keyboard.press('Shift+ArrowRight')
    }

    await page.keyboard.press('s')
    await page.getByRole('button', { name: 'Text', exact: true }).click()
    await page.getByRole('textbox', { name: 'Text on the video' }).fill('Modulus and argument')
  } else {
    await page.getByRole('button', { name: 'Modulus and argument' }).click()
  }

  await page.getByRole('status').getByText('Saved').waitFor()
  await save(page, `studio-${suffix}`)
  await page.close()
}

/** States of a recording, made up so that nothing is really recorded. */
const BASE = {
  elapsedMs: 768_000,
  hasMic: true,
  micMuted: false,
  progress: 0,
  saved: null,
  notice: null,
}
const STATES = {
  recording: { ...BASE, phase: 'recording' },
  cancel: { ...BASE, phase: 'paused' },
  saving: { ...BASE, phase: 'saving', progress: 0.64 },
  saved: {
    ...BASE,
    phase: 'done',
    saved: {
      name: 'Bix Recording 2026-12-07 at 09.36.12.mp4',
      durationMs: 1_634_000,
      bytes: 1_240_000_000,
    },
  },
  error: { ...BASE, phase: 'failed', notice: "Bix can't hear your system sound." },
}

async function recordingStates(page: Page, app: ElectronApplication, suffix: string) {
  for (const [name, state] of Object.entries(STATES)) {
    await page.reload()
    await page.getByRole('radio', { name: 'Display 1' }).waitFor()
    await app.evaluate(
      ({ BrowserWindow }, [channel, payload]) => {
        BrowserWindow.getAllWindows()[0]?.webContents.send(channel, payload)
      },
      [IPC_EVENTS.recStateChanged, state] as const,
    )

    if (name === 'cancel') {
      await page.getByRole('button', { name: 'Cancel recording' }).click()
    }

    await save(page, `record-${name}-${suffix}`)
  }
}

build()
mkdirSync(folder, { recursive: true })

const profile = mkdtempSync(join(tmpdir(), 'bix-screenshots-'))
const videos = join(profile, 'videos')
makeDemoRecording(videos)
const app = await _electron.launch({
  args: [root, `--user-data-dir=${profile}`, '--force-device-scale-factor=1'],
  env: {
    ...(process.env as Record<string, string>),
    BIX_DEMO: '1',
    BIX_OUTPUT_FOLDER: videos,
  },
})
const problems: string[] = []

try {
  const page = await app.firstWindow()

  // Playwright forces a light colour scheme; the app must decide it itself.
  await page.emulateMedia({ colorScheme: null })

  page.on('console', (message) => {
    if (message.type() === 'error') {
      problems.push(message.text())
    }
  })
  page.on('pageerror', (error) => problems.push(error.message))

  const homeUrl = page.url()
  const galleryUrl = homeUrl.replace('/home/index.html', '/gallery/index.html')

  for (const theme of ['dark', 'light']) {
    for (const size of sizes) {
      const suffix = `${theme}-${size.width}x${size.height}`

      await page.setViewportSize(size)
      await page.goto(homeUrl)
      // The page remembers its mode, so each round starts from Screen again.
      await page.evaluate(
        `window.bix.settings.set({ theme: '${theme}', mode: 'screen', firstRunDone: true })`,
      )
      await page.reload()
      await page.getByRole('radio', { name: 'Display 1' }).waitFor()
      await save(page, `record-${suffix}`)

      await page.getByRole('radio', { name: 'Window', exact: true }).click()
      await page.getByRole('radio', { name: 'Terminal' }).click()
      await page.mouse.move(0, 0)
      await page.evaluate('document.activeElement.blur()')
      await save(page, `record-window-${suffix}`)

      if (size === sizes[0]) {
        await studioPicture(page, app, suffix)
        await page.reload()
        await page.getByRole('radio', { name: 'Screen', exact: true }).click()
        await recordingStates(page, app, suffix)
      }

      for (const part of ['controls', 'feedback', 'overlays']) {
        await page.goto(`${galleryUrl}#${part}`)
        // A change of "#" alone does not load the page again.
        await page.reload()
        await page.getByRole('heading').first().waitFor()

        if (part === 'overlays') {
          await page.getByRole('button', { name: /^Microphone/ }).click()
          await page.getByRole('menu').waitFor()
        }

        await forceStates(page)
        await save(page, `gallery-${part}-${suffix}`)
      }
    }
  }
} finally {
  await app.close()
  rmSync(profile, { recursive: true, force: true })
}

// Anything the security policy refuses shows up here too.
if (problems.length > 0) {
  console.error(`The pages reported errors:\n${[...new Set(problems)].join('\n')}`)
  process.exit(1)
}
