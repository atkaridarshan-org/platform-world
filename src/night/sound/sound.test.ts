import { existsSync } from 'node:fs'
import { expect, it, vi } from 'vitest'
import * as journey from '../journey'
import { createStage } from '../stage'
import { type StoryId, storyIds } from '../stories'
import { clips } from './clips'

// Pictures need a browser, and this is only about what is said when
const pen = new Proxy({}, { get: (_, name) => () => (name === 'measureText' ? { width: 100 } : { addColorStop() {} }), set: () => true })
vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => pen }) })
const file = (name: string) => new URL(`${name}.mp3`, import.meta.url)

/** Plays a whole story, and calls back after every step */
function play(story: StoryId, each: (stage: ReturnType<typeof createStage>) => void = () => {}) {
  const stage = createStage()
  stage.begin(story)
  while (!stage.over()) {
    if (stage.asked()) stage.agree()
    stage.advance(1 / 60)
    each(stage)
  }
  return stage
}

it.each(storyIds)('says every line of "%s", and is done before the next one', (story) => {
  const stage = play(story)
  const starts = stage.words().map(([at]) => at)
  expect(stage.log).toHaveLength(starts.length)
  stage.log.forEach((text, index) => {
    // A silence is a line as well
    if (text === '…') return
    expect(clips, text).toHaveProperty([text])
    expect(starts[index]! + clips[text]!.seconds, text).toBeLessThan(starts[index + 1] ?? Infinity)
    expect(existsSync(file(clips[text]!.file)), text).toBe(true)
  })
})

it('turns tense while requests fail, and then warm', () => {
  const moods: string[] = []
  play('bug', (stage) => void (moods.at(-1) !== stage.mood() && moods.push(stage.mood())))
  expect(moods).toEqual(['calm', 'tense', 'warm'])
  const good = new Set<string>()
  play('release', (stage) => void good.add(stage.mood()))
  expect([...good]).toEqual(['calm'])
})

it('moves only the mouth of the person who speaks', () => {
  const stage = createStage()
  const { build, release } = stage.room.actors
  const loudest = { build: 0, release: 0 }
  stage.begin('change')
  while (stage.time()! < journey.release - 0.2) {
    stage.advance(1 / 60)
    const catches = stage.time()! < journey.security + 5
    if (catches) expect(release[0].voice).toBe(0)
    loudest.build = Math.max(loudest.build, build[1].voice)
    loudest.release = Math.max(loudest.release, release[0].voice)
  }
  expect(loudest).toEqual({ build: 1, release: 1 })
  expect(build[1].voice).toBe(0)
})

it.each(storyIds)('has a file for every effect of "%s", within the story', (story) => {
  const stage = createStage()
  stage.begin(story)
  expect(stage.sounds().length).toBeGreaterThan(4)
  for (const [at, name] of stage.sounds()) {
    expect(existsSync(file(name)), name).toBe(true)
    expect(at, name).toBeGreaterThanOrEqual(0)
  }
})
