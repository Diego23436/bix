/**
 * Placeholder page for the Home window.
 *
 * The real Record, Library and Settings pages, the custom title bar and the
 * design tokens arrive in T05 and later tickets. Until then this page only
 * proves that React, Tailwind and the bundled Inter font work.
 */
export function App(): React.JSX.Element {
  return (
    <main
      className="flex h-screen w-screen select-none items-center justify-center bg-bg text-text"
      style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}
    >
      <p className="text-[20px] font-semibold tracking-[-0.01em]">Bix</p>
    </main>
  )
}
