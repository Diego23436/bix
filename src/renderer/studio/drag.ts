/** Follows the pointer until it is let go. */
export function drag(onMove: (event: PointerEvent) => void, onEnd: () => void): void {
  const end = (): void => {
    window.removeEventListener('pointermove', onMove)
    window.removeEventListener('pointerup', end)
    onEnd()
  }
  window.addEventListener('pointermove', onMove)
  window.addEventListener('pointerup', end)
}
