/**
 * Windows treats `c:\` and `C:\` as the same folder, but Node.js loads a file
 * twice when both spellings are used, and the test runner then fails.
 * Paths without a drive letter (Linux) are returned unchanged.
 */
export function upperCaseDriveLetter(path: string): string {
  return path.replace(/^[a-z](?=:)/, (letter) => letter.toUpperCase())
}
