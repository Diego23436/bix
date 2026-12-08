# Bix

A clean, smooth screen recorder for Windows and Linux.

Record a screen, a window or a region you draw, with system sound, your
microphone and a webcam bubble. Press one button and get an MP4 you can
share. Bix is built to record 30 minutes and more without dropping a frame.

![The Record page](docs/screenshots/record-dark-1280x800.png)

## What you can do

- Record a screen, a window or a region, with system sound, your microphone
  and a camera bubble. Pause, resume and cancel from a small floating bar.
- Find your videos in the library: play, rename, move to the trash.
- Get an interrupted recording back after a crash or a power cut.
- Edit in **Bix Studio**: cut, trim, say a part again, clean the voice, add
  music, titles and a blur box, then export MP4, MP3 or GIF. The original is
  never changed.

![Bix Studio](docs/screenshots/studio-dark-1280x800.png)

## Status

Version 1.0.0-rc.1, a release candidate: the first version to try on real
work. It runs on Windows. Linux support is still to come. A window is recorded
as the part of the screen it covers, so anything in front of it is recorded
too; for the smoothest video, use Screen mode.

## Install

See [How to install Bix](docs/INSTALL.md).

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
- Linux is planned: Ubuntu 22.04 and 24.04, Debian 12, Fedora 40+ (x64)

## Build from source

You need Node.js 24 (see `.nvmrc`).

```bash
npm install
npm run dev
```

`npm run dist` makes the Windows installer in `release/`.

Before a pull request, run `npm run check` (lint, type check and tests). After a
change of the interface, run `npm run screenshots` and look at the pictures in
`docs/screenshots/`. After a change to recording, run the long test with
`npm run soak -- --minutes 30 --preset standard` on a computer that is not in
use (add `--screen` for screen mode, or `--capture-only` to measure what the
computer can capture without recording).

## Author

Nk Forlan - [nkforlan.tech](https://nkforlan.tech)

Copyright © 2026 Nk Forlan. All rights reserved.
