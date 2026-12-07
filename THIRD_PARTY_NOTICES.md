# Third party notices

Bix itself is all rights reserved. The software listed here is made by others and
keeps its own licence.

## FFmpeg

Bix ships the `ffmpeg` and `ffprobe` programs and runs them as separate programs
to save and check videos. They are licensed under the
[GNU General Public License, version 3](https://www.gnu.org/licenses/gpl-3.0.html).
FFmpeg is a project of the FFmpeg developers: <https://ffmpeg.org>.

| Program   | Version | Build for Windows                                                                              | Source code                                            |
| --------- | ------- | ---------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| `ffmpeg`  | 6.1.1   | [gyan.dev](https://www.gyan.dev/ffmpeg/builds/) "essentials", from the `ffmpeg-static` package | <https://github.com/FFmpeg/FFmpeg/commit/e38092ef93>   |
| `ffprobe` | 4.0.2   | from the `ffprobe-static` package                                                              | <https://github.com/FFmpeg/FFmpeg/releases/tag/n4.0.2> |

The builds include other free libraries, among them x264 (GPL). Their list is
printed by `ffmpeg -version`. The Linux builds will be listed here when Bix is
released for Linux.

## Libraries inside the app

| Library                                                                     | Licence                              |
| --------------------------------------------------------------------------- | ------------------------------------ |
| [Electron](https://github.com/electron/electron), with Chromium and Node.js | MIT and others, shipped with the app |
| [React](https://github.com/facebook/react)                                  | MIT                                  |
| [Radix UI](https://github.com/radix-ui/primitives)                          | MIT                                  |
| [Lucide](https://github.com/lucide-icons/lucide)                            | ISC                                  |
| [Tailwind CSS](https://github.com/tailwindlabs/tailwindcss)                 | MIT                                  |
| [Zustand](https://github.com/pmndrs/zustand)                                | MIT                                  |
| [Zod](https://github.com/colinhacks/zod)                                    | MIT                                  |
| [Koffi](https://github.com/Koromix/koffi), to ask Windows where a window is | MIT                                  |
| [Inter](https://github.com/rsms/inter) font                                 | SIL Open Font License 1.1            |
| [ffmpeg-static](https://github.com/eugeneware/ffmpeg-static)                | GPL-3.0-or-later                     |
| [ffprobe-static](https://github.com/joshwnj/ffprobe-static)                 | MIT                                  |
