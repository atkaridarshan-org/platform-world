import type { createStage } from '../stage'
import { clips } from './clips'

const urls = import.meta.glob<string>('./*.mp3', { query: '?url&no-inline', import: 'default', eager: true })
const [key, off] = ['platform-world:sound', 'off']
/** The file is as loud as the voices, and this is 20 decibels less */
const quiet = 0.1
const moods = ['calm', 'tense', 'warm'] as const
type Mood = (typeof moods)[number]
/** How long the music goes until it begins again. The file is a second longer. */
const loop = { from: 0.5, to: 32.5 }

/** Sound that follows the clock of the stage. Nothing is heard before the visitor clicks something. */
export function createSound(stage: ReturnType<typeof createStage>, page: { paused: () => boolean; text: () => boolean; portal: () => boolean }) {
  let on = true
  try {
    on = localStorage.getItem(key) !== off
  } catch {
    // Without storage the choice lasts until the page closes
  }
  let context: AudioContext | null = null
  let resuming = false
  /** What still comes */
  const coming = new Set<string>()
  const buffers = new Map<string, AudioBuffer>()
  /** What sounds now and belongs to the story */
  const playing = new Set<AudioBufferSourceNode>()
  let music: Record<Mood, GainNode> | null = null
  let line: { at: number } | null = null
  let voice: AudioBufferSourceNode | null = null
  let last = -1

  /** Before the first click a browser plays nothing, but it can prepare everything */
  function load() {
    if (!on || !('OfflineAudioContext' in window) || coming.size || buffers.size) return
    const decoder = new OfflineAudioContext(1, 1, 44100)
    for (const [path, url] of Object.entries(urls)) {
      const name = path.slice(2, -4)
      coming.add(name)
      // Without a file the story goes on without this sound
      fetch(url).then(async (answer) => void (answer.ok && buffers.set(name, await decoder.decodeAudioData(await answer.arrayBuffer())))).catch(() => {}).finally(() => coming.delete(name))
    }
  }
  function play(name: string, volume: number, offset = 0) {
    const buffer = buffers.get(name)
    if (!context || !buffer || offset >= buffer.duration) return null
    const [source, gain] = [context.createBufferSource(), context.createGain()]
    source.buffer = buffer
    gain.gain.value = volume
    source.connect(gain).connect(context.destination)
    source.start(0, offset)
    playing.add(source)
    source.onended = () => void playing.delete(source)
    return source
  }
  /** Music without an end, which nobody hears yet */
  function hum(name: Mood) {
    const [source, gain] = [context!.createBufferSource(), context!.createGain()]
    Object.assign(source, { buffer: buffers.get(name), loop: true, loopStart: loop.from, loopEnd: loop.to })
    gain.gain.value = 0
    source.connect(gain).connect(context!.destination)
    source.start(0, loop.from)
    return gain
  }
  function silence() {
    for (const source of playing) source.stop()
    playing.clear()
    voice = line = null
  }
  const audible = () => on && !document.hidden && !page.paused() && !page.text()
  /** The clock of the sound stands still whenever nothing should be heard, so everything goes on where it was */
  function breathe() {
    if (!context) return
    if (!audible()) {
      if (context.state === 'running') void context.suspend()
    } else if (context.state !== 'running' && !resuming) {
      resuming = true
      context.resume().catch(() => {}).finally(() => {
        resuming = false
        // The tab may be hidden by now
        if (!audible()) breathe()
      })
    }
  }
  function unlock() {
    // A click may do what the browser did not allow before
    resuming = false
    if (on && !context && 'AudioContext' in window) context = new AudioContext()
    breathe()
    load()
  }
  /** After every step of the stage */
  function update() {
    breathe()
    const time = stage.time() ?? -1
    const before = last
    last = time
    if (!context) return
    // Another story, or the same one again
    if (time < before) silence()
    // Where nobody sees who speaks, nobody speaks
    if (playing.size && (page.portal() || page.text())) silence()
    if (!audible()) return
    // All three go on together, so a change of mood stays in time
    if (!music && moods.every((mood) => buffers.has(mood))) music = Object.fromEntries(moods.map((mood) => [mood, hum(mood)])) as Record<Mood, GainNode>
    if (music) for (const mood of moods) music[mood].gain.setTargetAtTime(mood === stage.mood() ? quiet : 0, context.currentTime, 0.6)
    if (page.portal()) return
    for (const [at, name, volume = 1] of stage.sounds()) if (at > before && at <= time && time - at < 0.2) play(name, volume)
    const now = stage.saying()
    if (now?.at === line?.at) return
    const clip = now && clips[now.text]
    if (clip && coming.has(clip.file)) return
    if (voice && playing.has(voice)) voice.stop()
    voice = null
    line = now
    // Somebody who turns the sound on in the middle of a line hears the rest of it
    if (clip) voice = play(clip.file, 1, Math.max(time - now.at, 0))
  }
  document.addEventListener('visibilitychange', breathe)
  // Keys that press a button also make a click
  addEventListener('click', unlock)

  return {
    load, update,
    on: () => on,
    toggle() {
      on = !on
      try {
        if (on) localStorage.removeItem(key)
        else localStorage.setItem(key, off)
      } catch {
        // See above
      }
      if (!on) silence()
      unlock()
    },
    /** For the tests: whether sound can be heard, and what is heard besides the music */
    state: () => ({ clock: context?.state ?? 'none', ready: buffers.size, playing: playing.size, music: music !== null }),
  }
}
export type Sound = ReturnType<typeof createSound>
