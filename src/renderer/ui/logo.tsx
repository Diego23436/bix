/** Rounded blue square with a white lens in the middle. */
export function LogoMark({ size = 16 }: { size?: number }): React.JSX.Element {
  return (
    <span
      aria-hidden
      className="logo-mark inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size, borderRadius: '30%' }}
    >
      <span
        className="rounded-full bg-on-accent"
        style={{
          width: size * 0.375,
          height: size * 0.375,
          boxShadow: `0 0 ${size * 0.125}px var(--on-accent)`,
        }}
      />
    </span>
  )
}
