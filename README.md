# Bix

A clean, smooth screen recorder for Windows and Linux.

Record a screen, a window or a region you draw, with system sound, your
microphone and a webcam bubble. Press one button and get an MP4 you can
share. Bix is built to record 30 minutes and more without dropping a frame.

## Status

In development. Version 1.0 is not released yet. Screen, window and region
recording with sound and a camera bubble works on Windows. A window is
recorded as the part of the screen it covers, so anything in front of it is
recorded too. The "Light" quality makes smaller files at the same size on
screens up to 1080p. The library, the settings and crash recovery are ready.
Bix Studio can cut a recording, replace or clean the voice, add music, text
and blur, and export a new MP4, MP3 or GIF. Linux support is still to come.

## Shortcuts

They work while any app is in front.

| Keys         | Action            |
| ------------ | ----------------- |
| Ctrl+Shift+R | Start or stop     |
| Ctrl+Shift+P | Pause or resume   |
| Ctrl+Shift+M | Microphone on/off |
| Ctrl+Shift+C | Camera on/off     |
| Ctrl+Shift+X | Cancel            |

## Platforms

- Windows 10 22H2 and Windows 11 (x64)
- Linux: Ubuntu 22.04 and 24.04, Debian 12, Fedora 40+ (x64), X11 and Wayland

## Build from source

You need Node.js 24 (see `.nvmrc`).

```bash
npm install
npm run dev
```

Before a pull request, run `npm run check` (lint, type check and tests). After a
change of the interface, run `npm run screenshots` and look at the pictures in
`docs/screenshots/`. After a change to recording, run the long test with
`npm run soak -- --minutes 30 --preset standard` on a computer that is not in
use (add `--screen` for screen mode, or `--capture-only` to measure what the
computer can capture without recording).

## Author

Nk Forlan - [nkforlan.tech](https://nkforlan.tech)

Copyright © 2026 Nk Forlan. All rights reserved.
