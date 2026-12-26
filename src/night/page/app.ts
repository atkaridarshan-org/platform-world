import type { Director } from '../director'
import type { Stage } from '../screens'
import { type Place, places } from '../places'
import type { createStage } from '../stage'
import { createSound } from '../sound/sound'
import { type StoryId, whys } from '../stories'
import type { Tool } from './Tools'

interface State {
  /** The visitor has seen the whole office, and now the page may cover some of it */
  arrived: boolean
  /** The visitor came back to Backstage */
  back: boolean
  paused: boolean
  /** Whose details are open */
  details: Place | null
  /** The part of the map of Kargo that is explained */
  stage: Stage | null
  /** The answer to “Why?” is open, and whether the story stood still before that */
  why: { paused: boolean } | null
  /** Backstage shows the first step of “Find out why”, in the place of the stories */
  cause: boolean
  /** The same story in words, without the room */
  text: boolean
  /** The room could not be drawn */
  failed: boolean
}
/** What the page and the controls share. The page looks again whenever `version` changes; the picture never goes through it. */
export function createApp(stage: ReturnType<typeof createStage>, director: Director, touched: () => void) {
  const listeners = new Set<() => void>()
  let version = 0
  /** What a link in Backstage opened on a big screen */
  const { opened } = stage.room
  function close() {
    const drawn = opened.tool
    Object.assign(opened, { tool: null, errors: false, line: null })
    state.cause = false
    // With less movement the room is not drawn again by itself
    if (drawn) stage.room.drawAll()
  }
  const state: State = { arrived: false, back: false, paused: false, details: null, stage: null, why: null, cause: false, text: location.hash === '#text', failed: false }
  const app = {
    stage, director, state, opened,
    sound: createSound(stage, { paused: () => state.paused, text: () => state.text, portal: () => director.mode() === 'portal' }),
    world: stage.world,
    version: () => version,
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
    tell() {
      version++
      for (const listener of listeners) listener()
    },
    /** Something the visitor did */
    act(change: () => void, closes = true) {
      // The answer closes, and the story goes on as before
      if (state.why && closes) Object.assign(state, { paused: state.why.paused, why: null })
      change()
      touched()
      app.tell()
    },
    set: (change: Partial<State>) => app.act(() => Object.assign(state, change)),
    /** Begins a story, or the one of the moment again, and goes along */
    start: (id: StoryId = stage.id()) => app.act(() => {
      close()
      stage.begin(id)
      Object.assign(state, { paused: false, details: null, stage: null })
      director.follow(true)
    }),
    follow: () => app.act(() => {
      close()
      state.paused = false
      director.follow()
    }),
    /** The visitor lets the release into prod */
    agree: () => app.act(() => {
      state.paused = false
      state.details = null
      close()
      stage.agree()
      director.follow()
    }),
    portal: () => app.act(() => {
      close()
      Object.assign(state, { details: null, arrived: true, back: true })
      director.portal()
    }),
    /** Follows a link of Backstage. In the text version everything is on the page already. */
    open: (tool: Tool, { errors = false, line = null as string | null } = {}) => app.act(() => {
      const same = opened.tool === tool
      Object.assign(opened, { tool: state.text ? null : tool, errors, line })
      stage.room.drawAll()
      if (state.text) {
        const section = document.querySelector<HTMLDetailsElement>(`#text-${tool}`)
        if (section && !section.open) {
          section.open = true
          section.querySelector('summary')!.focus()
        }
        return
      }
      if (same) return
      Object.assign(state, { details: null, cause: false, arrived: true })
      director.go(({ runs: 'build', metrics: 'operations', logs: 'operations', kargo: 'release' } as const)[tool], true)
    }),
    go: (place: Place, open = state.details !== null) => app.act(() => {
      close()
      director.go(place)
      state.details = open ? place : null
    }),
    /** To the next place on the way of the change, or to the one before */
    move(by: 1 | -1, place = director.place()) {
      const from = place ? places.indexOf(place) : by > 0 ? -1 : 0
      app.go(places[(from + by + places.length) % places.length]!)
    },
    /** Whether there is something to ask about at this moment of the story */
    asks: () => (stage.time() ?? -1) >= whys[stage.id()].at,
    /** Opens the answer to “Why?”, or closes it. Nothing goes on while somebody reads it. */
    why() {
      const open = !state.why
      app.act(() => open && Object.assign(state, { why: { paused: state.paused }, paused: true, details: null }))
    },
    phase: () => (stage.time() === null ? 'before' : stage.over() ? 'after' : 'running'),
  }
  addEventListener('hashchange', () => app.set({ text: state.failed || location.hash === '#text', details: null }))
  return app
}
export type App = ReturnType<typeof createApp>
