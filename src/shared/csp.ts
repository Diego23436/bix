/**
 * Content Security Policy: what a page may load and run. It is written into
 * each page at build time. Development needs inline code for live reload.
 */
export function contentSecurityPolicy(mode: 'build' | 'dev'): string {
  const inline = mode === 'dev' ? " 'unsafe-inline'" : ''

  return [
    "default-src 'self'",
    `script-src 'self'${inline}`,
    `style-src 'self'${inline}`,
    "img-src 'self' data: blob:",
    "media-src 'self' blob: bix-media:",
    "font-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "frame-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
  ].join('; ')
}
