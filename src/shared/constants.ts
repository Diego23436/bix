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

/**
 * Dark theme background (token `bg`, section 8.1).
 * Windows are created with this colour so no white flash can appear
 * before the page is painted.
 */
export const WINDOW_BACKGROUND_DARK = '#0A0D14'

/** Renderer windows. Each name is a folder in `src/renderer`. */
export const RENDERER_WINDOWS = ['home'] as const

export type RendererWindow = (typeof RENDERER_WINDOWS)[number]
