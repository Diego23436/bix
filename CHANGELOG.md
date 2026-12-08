# Changelog

All notable changes to Bix are written here.

## [Unreleased]

## [1.0.0-rc.1]

### Added

- A Windows installer, with the terms of use and the Bix icon.
- A short guide: how to install Bix.

### Fixed

- The long version number no longer breaks onto two lines.
- Studio no longer shows a scroll bar when the whole video fits.

## [0.8.0]

### Added

- Say a part again: Bix plays the 2 seconds before it, records your voice and
  keeps every take, so you can switch back.
- Import an audio file (MP3, WAV, M4A, OGG) in place of the voice.
- Clean voice: noise reduction and an even loudness, with before and after.
- Music under your video, quieter while you speak.
- Titles and labels in four styles, and a blur box to hide private things.
- Export as MP3, or as a GIF for parts of 30 seconds or less.

## [0.7.0]

### Added

- Bix Studio, the editor. Open a recording from the library or from the
  "Recording saved" message.
- Preview with a timeline: video pictures, sound waves, zoom and snapping.
- Split, trim by dragging the edge of a clip, and delete a clip or a range.
  Undo and redo everything.
- Voice and system sound each have their own volume, mute and solo. Mute,
  change the volume or fade the voice in a part of the video.
- Export a new MP4 at the source size, 1080p or 720p, with progress and
  cancel. The original is never changed.
- Your edits are saved as you work. Press ? to see the keyboard shortcuts.

## [0.6.0]

### Added

- Library: your recordings with a picture, length, size and date, as a grid or
  a list. Search, sort, play, rename, show in folder, copy the path and move to
  the trash with a few seconds to undo.
- Settings: recordings folder, start when you sign in, quality, countdown,
  maximum length, devices, camera bubble, your own shortcuts and the theme.
- A short welcome the first time: folder, microphone test and shortcut.
- If Bix or the computer stops in the middle of a recording, Bix offers to
  repair and save it at the next start.
- A picture of the new video in the "Recording saved" message, and a system
  notification when Bix is out of sight.

## [0.5.0]

### Added

- Region mode: drag a rectangle on the screen, with fixed proportions and
  arrow keys, and record only that part.
- Camera bubble: round or square, three sizes, drag it anywhere. It is part of
  the video.
- Countdown of 3 or 5 seconds before a recording. Click it to start at once,
  press Esc to cancel.
- A small control bar while recording, with the time, pause, stop, microphone
  and cancel. It is not in the video.
- An icon next to the clock with a menu to start, pause, stop and open Bix.
- Shortcuts that work in any app: Ctrl+Shift+R start or stop, P pause, M
  microphone, C camera, X cancel.
- Free disk space on the Record page. Bix does not start a recording on a full
  disk, and stops and saves before the disk fills up.
- Your choices are remembered: mode, source, sound, camera and quality.
- Option to hide Bix while recording.

## [0.4.0]

### Added

- Recording a screen or a window to an MP4 in `Videos/Bix`, with pause,
  resume, stop and cancel (with a question first). The paused time is not in
  the video, and an existing file is never replaced.
- On Windows a window is recorded as the part of the screen it covers. Bix
  follows it when it moves and keeps the last picture while it is minimised.
  Anything in front of the window is recorded too.
- Quality choices: Light, Standard, Smooth and Native. Light makes smaller
  files: it keeps the size of screens up to 1080p, shrinks only larger ones and
  compresses more.
- System sound and microphone, each with a switch, a volume from 0 to 200 %
  and a level meter, a list of microphones, mute while recording and a warning
  when the microphone is silent.
- Each sound is also kept on its own, lined up with the video, for the editor
  that comes later.
- Recording is written to disk every second, so a crash does not lose it.
- When the computer goes to sleep, for example when the lid is closed, Bix
  stops and saves the recording and says so after the wake-up.
- The computer stays awake while recording, and Bix leaves its own window out
  of the picture.
- `npm run soak` runs a long recording test and writes a report.
- FFmpeg is shipped with Bix. See `THIRD_PARTY_NOTICES.md`.

## [0.3.0]

### Added

- Design system: dark and light colours, the Inter font and the core controls.
- Home window with its own title bar, a sidebar and a theme switch (dark, light
  or system) that is remembered.
- Record page: screens and windows with live thumbnails, refreshed every 2
  seconds, with loading, empty and error states. Controls that are not built yet
  are shown as "Available soon".
- `npm run screenshots` saves pictures of the app and of every component.
- Pull requests are refused if a commit has no ticket id or is unfinished.

## [0.2.0]

### Added

- Code quality tools: ESLint, Prettier, EditorConfig and Git hooks that check
  files and commit messages. `npm run check` runs lint, type check and tests.
- Checks on GitHub for every pull request, on Windows and Ubuntu.
- Security baseline for every window: sandbox, content security policy, no
  network requests, no new windows and no permissions.
- Typed messages between the pages and the main process, checked with Zod.

### Fixed

- Tests now run when the project path starts with a lowercase drive letter.

## [0.1.0]

### Added

- Project scaffold: Electron with electron-vite, React and strict TypeScript,
  styled with Tailwind CSS and the bundled Inter font. `npm run dev` opens the
  frameless Home window with no white flash.
- Folder structure for the main process, the preload scripts, the renderer
  windows, the tests and the documentation.
