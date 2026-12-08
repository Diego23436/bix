import { mkdtemp, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { exportVideo, reserveEdited } from '../../src/main/ffmpeg/export/export'
import { exportPlan } from '../../src/main/ffmpeg/export/graph'
import type { ExportInput } from '../../src/main/ffmpeg/export/graph'
import { probe, runFfmpeg } from '../../src/main/ffmpeg/run'
import { deleteRange, editVoice, setTrack } from '../../src/shared/project/edits'
import { newProject } from '../../src/shared/project/schema'
import type { Source } from '../../src/shared/project/schema'

const source: Source = {
  name: 'Lesson.mp4',
  durationMs: 6000,
  width: 320,
  height: 240,
  voice: { offsetMs: 40 },
  system: { offsetMs: -20 },
  mixed: true,
}
const files = { video: 'v.mp4', voice: 'mic.webm', system: 'system.webm' }
const cut = deleteRange(newProject(6000), { startMs: 2000, endMs: 3000 })
const input: ExportInput = { project: cut, source, files, size: 'source', aacKbps: 192 }

describe('the filter graph', () => {
  it('keeps the wanted moments of picture and sound', () => {
    const { graph } = exportPlan(input)

    expect(graph).toMatchInlineSnapshot(`
      "[0:v]select='gte(t,0.000)*lt(t,2.000)+gte(t,3.000)*lt(t,6.000)',setpts='PTS-(0.000+gte(T,3.000)*1.000)/TB',crop=trunc(iw/2)*2:trunc(ih/2)*2[v];
      [1:a]aresample=48000,aformat=channel_layouts=stereo,adelay=40:all=1,apad=whole_dur=6.000[a0];
      [2:a]aresample=48000,aformat=channel_layouts=stereo,atrim=start=0.020,asetpts=PTS-STARTPTS,apad=whole_dur=6.000[a1];
      [a0][a1]amix=inputs=2:normalize=0,alimiter=limit=0.97:level=0,asetnsamples=n=240,aselect='gte(t,0.000)*lt(t,2.000)+gte(t,3.000)*lt(t,6.000)',asetpts=N/SR/TB[a]"
    `)
  })

  it('uses the sound of the video when there are no separate files', () => {
    const plain = { ...source, voice: null, system: null }
    const { args, graph } = exportPlan({ ...input, source: plain })

    expect(args.filter((arg) => arg === '-i')).toHaveLength(1)
    expect(graph).toContain('[0:a]aresample')
  })

  it('has no sound when the video has none', () => {
    const silent = { ...source, voice: null, system: null, mixed: false }
    const { args, graph } = exportPlan({ ...input, source: silent })

    expect(graph).not.toContain('[a]')
    expect(args).not.toContain('aac')
  })

  it('applies volume, mute and voice edits', () => {
    const edited = editVoice(
      setTrack(cut, 'system', { muted: true }),
      { startMs: 0, endMs: 1000 },
      { gain: 0.5, fadeInMs: 200, fadeOutMs: 0 },
    )
    const { graph } = exportPlan({ ...input, project: edited })

    expect(graph).toContain('volume=0.000')
    expect(graph).toContain(
      "volume=volume='if(gte(t,0.000)*lt(t,1.000),0.500*min((t-0.000)/0.200,1),1)':eval=frame",
    )
  })

  it('only ever makes the picture smaller', () => {
    expect(exportPlan({ ...input, size: '720p' }).graph).not.toContain('scale=')

    const large = { ...source, width: 2560, height: 1440 }
    expect(exportPlan({ ...input, source: large, size: '720p' }).graph).toContain('scale=-2:720')
  })
})

describe('a real export', () => {
  let folder: string

  beforeAll(async () => {
    folder = await mkdtemp(join(tmpdir(), 'bix export '))
    const tone = ['-f', 'lavfi', '-i', 'sine=frequency=440:duration=6']
    await runFfmpeg([
      ...['-f', 'lavfi', '-i', 'testsrc=size=320x240:rate=30:duration=6'],
      ...tone,
      ...['-c:v', 'libx264', '-g', '30', '-pix_fmt', 'yuv420p', '-c:a', 'aac'],
      join(folder, 'Lesson.mp4'),
    ])
    await runFfmpeg([...tone, '-c:a', 'libopus', join(folder, 'mic.webm')])
  }, 60_000)

  afterAll(async () => {
    await rm(folder, { recursive: true, force: true })
  })

  it('writes the edited copy beside the original', async () => {
    const video = join(folder, 'Lesson.mp4')
    const project = editVoice(
      deleteRange(cut, { startMs: 4000, endMs: 4500 }),
      { startMs: 0, endMs: 1000 },
      { gain: 0, fadeInMs: 0, fadeOutMs: 0 },
    )

    const result = await exportVideo({
      ...input,
      project,
      source: { ...source, system: null },
      files: { video, voice: join(folder, 'mic.webm'), system: null },
      folder,
      workFolder: join(folder, 'work'),
      name: 'Lesson.mp4',
    })
    const made = await probe(result.path)

    expect(result.path).toBe(join(folder, 'Lesson (edited).mp4'))
    expect(made).toMatchObject({ videoCodec: 'h264', audioCodec: 'aac' })
    expect(Math.abs(made.durationMs - 4500)).toBeLessThan(150)
    expect(await readdir(join(folder, 'work'))).toEqual([])
  }, 60_000)

  it('never replaces an earlier copy', async () => {
    await writeFile(join(folder, 'Other (edited).mp4'), 'keep')

    expect(await reserveEdited(folder, 'Other.mp4')).toBe(join(folder, 'Other (edited 2).mp4'))
  })
})
