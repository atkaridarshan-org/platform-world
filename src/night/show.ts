import type { Vector3 } from 'three'
import { Vector3 as Point3 } from 'three'
import { merge } from '../platform/actions'
import { step } from '../platform/step'
import { createWorld, type World } from '../platform/world'
import type { Actor, Goals, Tool } from './actor'
import type { createCargo } from './cargo'
import type { build } from './room'
import { placeOf } from './room'
import type { Team } from './screens'

export type Triple = [number, number, number]
/** Seconds that a cut takes. From one side of the board to the other, the camera does not fly. */
export const cut = 0.02
/** Where the camera is from `at` on, after a move of `takes` seconds. Times count from the start of the act. `half` is half the metres that a tall window has to show, where it is a thing and not people. `screen` has to be seen completely. */
export interface Shot { at: number; takes: number; eye: Triple; look: Triple; fov: number; focus: Triple; blur: number; band: number; bloom: number; half?: number; screen?: Team }
/** One line under the picture, until the next one, and who says it if it is somebody in the room */
export type Line = [at: number, text: string | ((world: World) => string), by?: Actor]
/** An effect from the folder `sound`. A volume of 1 is as loud as it was made. */
export type Sound = [at: number, name: string, volume?: number]

/** One part of the journey. Every time in it counts from `starts`. */
export interface Act {
  /** Seconds after the visitor sends the change */
  starts: number
  /** Who plays in it, and from when to when. Everybody else does what people in an office do. */
  cast: [actor: Actor, from: number, to: number][]
  script: [time: number, act: () => void][]
  /** Moves things before the people move, who may hold them. Runs only from the start of the act on. */
  before?(time: number, delta: number): void
  /** Moves things that go with the people */
  after?(time: number, delta: number): void
  /** Back to how it is before the act */
  reset(): void
  shots: Shot[]
  words: Line[]
  sounds?: Sound[]
}

/** What all acts share */
export interface Show {
  world: World
  room: ReturnType<typeof build>
  /** The image on its way, and the card with its version */
  cargo: ReturnType<typeof createCargo>
  /** Shakes the camera a little, for example when something heavy lands */
  shake(strength: number): void
  shaking(): number
  tools: Tool[]
}

/** The surface of every desk */
export const top = 0.58
/** A point in the space of a team: x to the right, z to the visitor */
export const at = (team: Team, x: number, y: number, z: number): Vector3 => new Point3(x, y, z).applyMatrix4(placeOf(team))
export const want = (actor: Actor, goals: Partial<Goals>) => void Object.assign(actor.goals, goals)
/** What can be read stays sharp: the screen behind a team is about a third farther away than the faces. The city is far behind both. */
export const near = { blur: 28, band: 0.36, bloom: 0.32 }
export const wide: Shot = { at: 0, takes: 1, eye: [0, 5.1, 13.6], look: [0, 1.2, -0.3], fov: 29.5, focus: [0, 0.8, 0.2], blur: 26, band: 0.55, bloom: 0.5 }

/** A platform that has run for a while, and waits for a change */
export function quietWorld() {
  const world = createWorld()
  step(world, 60)
  return world
}
export function mergeChange(world: World) {
  // Another number for a run gives another scan. This one finds three problems.
  while (world.nextId % 4 !== 2) world.nextId++
  merge(world, 'backend')
  return world.runs.at(-1)!
}
