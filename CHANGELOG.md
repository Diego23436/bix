# Changelog

All notable changes to Bix are written here.

## [Unreleased]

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
