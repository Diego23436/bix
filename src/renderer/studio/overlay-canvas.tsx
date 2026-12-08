/**
 * Blur and text over the preview, drawn at the size of the video as the export
 * draws them. The selected blur box can be moved and resized here.
 */
import { useEffect, useRef } from 'react'
import type { PointerEvent as ReactPointerEvent, RefObject } from 'react'

import { blurPixels } from '../../shared/project/blur'
import type { Source } from '../../shared/project/schema'
import { setItem } from '../../shared/project/tools'
import { drag } from './drag'
import { player } from './player'
import { edit, select, settle, useStudio } from './store'
import { drawText, textBox } from './text-art'

type Props = { video: RefObject<HTMLVideoElement | null>; source: Source }

const clamp = (value: number, max: number): number => Math.min(Math.max(value, 0), max)

export function OverlayCanvas({ video, source }: Props): React.JSX.Element {
  const canvas = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const picture = video.current
    const target = canvas.current
    const context = target?.getContext('2d')
    const small = document.createElement('canvas')
    const smallContext = small.getContext('2d')

    if (!picture || !target || !context || !smallContext) {
      return
    }

    const draw = (): void => {
      const { history, selection } = useStudio.getState()
      const at = picture.currentTime * 1000
      const shown = <T extends { startMs: number; endMs: number }>(items: readonly T[]) =>
        items.filter((item) => at >= item.startMs && at < item.endMs)

      // Exactly over the picture, wherever the layout puts it.
      Object.assign(target.style, {
        left: `${picture.offsetLeft}px`,
        top: `${picture.offsetTop}px`,
        width: `${picture.offsetWidth}px`,
        height: `${picture.offsetHeight}px`,
      })
      context.clearRect(0, 0, source.width, source.height)

      for (const blur of shown(history.now.blurs)) {
        const box = blurPixels(blur, source.width, source.height)
        small.width = box.smallW
        small.height = box.smallH
        smallContext.drawImage(picture, box.x, box.y, box.w, box.h, 0, 0, box.smallW, box.smallH)
        context.drawImage(small, box.x, box.y, box.w, box.h)
      }

      for (const text of shown(history.now.texts)) {
        drawText(context, text, textBox(context, text, source.width, source.height))
      }

      const chosen =
        selection?.kind === 'blur'
          ? shown(history.now.blurs).find((blur) => blur.id === selection.id)
          : undefined

      if (chosen) {
        const box = blurPixels(chosen, source.width, source.height)
        const line = source.height / 270
        context.strokeStyle = getComputedStyle(target).color
        context.fillStyle = getComputedStyle(target).color
        context.lineWidth = line
        context.strokeRect(box.x, box.y, box.w, box.h)
        context.fillRect(box.x + box.w - line * 4, box.y + box.h - line * 4, line * 8, line * 8)
      }
    }

    const stops = [player.listen(draw), useStudio.subscribe(draw)]
    const watch = new ResizeObserver(draw)
    watch.observe(picture)
    picture.addEventListener('seeked', draw)
    picture.addEventListener('loadeddata', draw)

    return () => {
      stops.forEach((stop) => {
        stop()
      })
      watch.disconnect()
      picture.removeEventListener('seeked', draw)
      picture.removeEventListener('loadeddata', draw)
    }
  }, [video, source])

  /** Drag inside a box to move it, or its corner to resize it. */
  const onPointerDown = (event: ReactPointerEvent<HTMLCanvasElement>): void => {
    const bounds = event.currentTarget.getBoundingClientRect()
    const x = (event.clientX - bounds.left) / bounds.width
    const y = (event.clientY - bounds.top) / bounds.height
    const at = (video.current?.currentTime ?? 0) * 1000
    const reach = 14 / bounds.width
    const blur = useStudio
      .getState()
      .history.now.blurs.find(
        (item) =>
          at >= item.startMs &&
          at < item.endMs &&
          x >= item.x - reach &&
          x <= item.x + item.w + reach &&
          y >= item.y - reach &&
          y <= item.y + item.h + reach,
      )

    if (!blur) {
      player.toggle()
      return
    }

    const resize = x > blur.x + blur.w - reach * 2 && y > blur.y + blur.h - reach * 4
    select({ kind: 'blur', id: blur.id })
    settle()
    drag((move) => {
      const dx = (move.clientX - event.clientX) / bounds.width
      const dy = (move.clientY - event.clientY) / bounds.height
      const changes = resize
        ? {
            w: Math.max(clamp(blur.w + dx, 1 - blur.x), 0.02),
            h: Math.max(clamp(blur.h + dy, 1 - blur.y), 0.02),
          }
        : { x: clamp(blur.x + dx, 1 - blur.w), y: clamp(blur.y + dy, 1 - blur.h) }
      edit((project) => setItem(project, 'blurs', blur.id, changes), `blur ${blur.id}`)
    }, settle)
  }

  return (
    <canvas
      ref={canvas}
      width={source.width}
      height={source.height}
      onPointerDown={onPointerDown}
      className="absolute rounded-md text-accent"
    />
  )
}
