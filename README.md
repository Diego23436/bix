# Bix

A clean, smooth screen recorder for Windows and Linux.

Record a screen, a window or a region you draw, with system sound, your
microphone and a webcam bubble. Press one button and get an MP4 you can
share. Bix is built to record 30 minutes and more without dropping a frame.

## Status

In development. Version 1.0 is not released yet.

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
`docs/screenshots/`.

## Author

Nk Forlan - [nkforlan.tech](https://nkforlan.tech)

Copyright © 2026 Nk Forlan. All rights reserved.
