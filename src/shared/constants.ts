/**
 * Values shared by the main process and the renderers.
 * This file must never import Node.js or DOM APIs.
 */

/** Home window size, from section 9 of the SRS. */
export const HOME_WINDOW = {
  width: 1040,
  height: 680,
  minWidth: 880,
  minHeight: 600,
} as const

/** Studio window size (addendum 5.5). */
export const STUDIO_WINDOW = {
  width: 1280,
  height: 800,
  minWidth: 1100,
  minHeight: 700,
} as const

/**
 * Background of each theme (token `bg`, section 8.1). Windows are created
 * with this colour so no flash can appear before the page is painted.
 */
export const WINDOW_BACKGROUND = { dark: '#0A0D14', light: '#F6F7FA' } as const

/** Renderer windows. Each name is a folder in `src/renderer`. */
export const RENDERER_WINDOWS = [
  'home',
  'recorder',
  'countdown',
  'control-bar',
  'region',
  'webcam',
  'studio',
] as const

export type RendererWindow = (typeof RENDERER_WINDOWS)[number]
