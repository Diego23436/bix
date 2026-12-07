/** Keyboard shortcut drawn as one chip per key. */
export function Kbd({ keys }: { keys: readonly string[] }): React.JSX.Element {
  return (
    <span className="inline-flex items-center gap-1">
      {keys.map((key) => (
        <kbd
          key={key}
          className="inline-flex h-6 min-w-6 items-center justify-center rounded-sm border border-border bg-surface-2 px-2 font-sans text-caption text-muted"
        >
          {key}
        </kbd>
      ))}
    </span>
  )
}
