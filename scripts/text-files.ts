/** Rules for text files: LF line endings and exactly one final newline. */
export function findTextProblems(content: Buffer): string[] {
  // A NUL byte means the file is binary (images, fonts).
  if (content.includes(0)) {
    return []
  }

  const text = content.toString('utf8')
  const problems: string[] = []

  if (text.includes('\r\n')) {
    problems.push('Windows line endings (CRLF)')
  }

  if (!text.endsWith('\n')) {
    problems.push('no newline at the end')
  } else if (/\n\r?\n$/.test(text)) {
    problems.push('more than one newline at the end')
  }

  return problems
}
