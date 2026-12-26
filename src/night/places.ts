import { Box3, type Matrix4, Ray, Vector3 } from 'three'
import { clamp, mix } from './actor'
import { kiosk } from './kiosk'
import { placeOf, repo, shelf, stations, ways } from './room'
import { type Stage, stageAt, type Team } from './screens'
import { place } from './solids'

/** Where a visitor can go, in the order in which a change passes. The shelf is ECR, and the repo is what should run. */
export const places = ['developers', 'build', 'security', 'shelf', 'release', 'repo', 'operations', 'gate', 'cluster'] as const
export type Place = (typeof places)[number]

interface Spot {
  base: Matrix4
  /** What answers a click, in its own space */
  boxes: Box3[]
  /** The height to look at, and how much of the room around it has to be in the picture */
  middle: number
  wide: number
  tall: number
  /** From where to look: to the side, and from above */
  turn: number
  down: number
}
const spot = (base: Matrix4, [x, y, z]: [number, number, number], rest: Omit<Spot, 'base' | 'boxes'>): Spot => ({ base, boxes: [new Box3(new Vector3(-x, 0, -z), new Vector3(x, y, z))], ...rest })
const team = (name: Team, turn: number) => {
  const one = spot(placeOf(name), [1, 1.45, 0.55], { middle: 1.4, wide: 2.7, tall: 2.7, turn, down: 0.14 })
  // Its big screen as well, but not the air around the heads
  one.boxes.push(new Box3(new Vector3(-1.3, 1.15, -1.4), new Vector3(1.3, 3.1, -1.25)))
  return one
}
const [gateAt, gateAhead] = [ways.pull.getPointAt(0.47), ways.pull.getTangentAt(0.47)]
export const spots: Record<Place, Spot> = {
  developers: team('developers', 0.25),
  build: team('build', 0.3),
  security: team('security', -0.2),
  release: team('release', -0.42),
  operations: team('operations', -0.25),
  shelf: spot(placeOf('security').multiply(place(shelf.x, 0, shelf.z)), [0.38, 1.85, 0.24], { middle: 1.02, wide: 1.5, tall: 2, turn: -0.46, down: 0.12 }),
  repo: spot(place(repo.x, 0, repo.z, [0, repo.turn, 0]), [0.45, 1.75, 0.15], { middle: 0.98, wide: 1.3, tall: 1.9, turn: repo.turn, down: 0.1 }),
  gate: spot(place(gateAt.x, 0, gateAt.z, [0, Math.atan2(gateAhead.x, gateAhead.z), 0]), [0.52, 1, 0.16], { middle: 0.6, wide: 1.7, tall: 1.5, turn: -0.45, down: 0.42 }),
  // Where room.ts has its island
  cluster: spot(place(0, 0, 2.05), [1.7, 0.6, 0.9], { middle: 0.35, wide: 3.6, tall: 1.8, turn: 0, down: 0.42 }),
}
/** The big screens alone, straight from the front. Where room.ts hangs them. */
const screenBase = (team: Team) => placeOf(team).multiply(place(0, 0, -1.268))
const screenSpots = Object.fromEntries((Object.keys(stations) as Team[]).map((name) => [name, spot(screenBase(name), [1.25, 2.91, 0.01], { middle: 2.05, wide: 2.66, tall: 1.9, turn: stations[name][2], down: 0.1 })])) as Record<Team, Spot>
/** What to look at in a place. `close` is its big screen, if it has one. */
export const spotOf = (name: Place, close = false) => (close && name in screenSpots ? screenSpots[name as Team] : spots[name])
export const middleOf = (name: Place, close = false) => new Vector3(0, spotOf(name, close).middle, 0).applyMatrix4(spotOf(name, close).base)
export const nearest = ({ x, z }: { x: number; z: number }) => {
  const far = (name: Place) => Math.hypot(middleOf(name).x - x, middleOf(name).z - z)
  return places.reduce((best, name) => (far(name) < far(best) ? name : best))
}

const kioskBase = place(kiosk.x, 0, kiosk.z)
const kioskBox = new Box3(new Vector3(-0.45, 0, -0.1), new Vector3(0.45, 1.7, 0.1))
const buttonBase = placeOf('release').multiply(place(0, 0.6, 0.3))
const buttonBox = new Box3(new Vector3(-0.17, 0, -0.17), new Vector3(0.17, 0.16, 0.17))
type Found = Place | 'kiosk' | 'button'
/** What a click meets first */
export function hit(ray: Ray): Found | null {
  let found: Found | null = null
  let best = Infinity
  for (const [name, base, box] of [...places.flatMap((name) => spots[name].boxes.map((box) => [name, spots[name].base, box] as const)), ['kiosk', kioskBase, kioskBox] as const]) {
    const point = new Ray().copy(ray).applyMatrix4(base.clone().invert()).intersectBox(box, new Vector3())
    const far = point ? point.applyMatrix4(base).distanceTo(ray.origin) : Infinity
    if (far < best) [found, best] = [name, far]
  }
  // The button stands inside the place of its team
  if (found === 'release' && new Ray().copy(ray).applyMatrix4(buttonBase.clone().invert()).intersectsBox(buttonBox)) return 'button'
  return found
}

/** The point of the big screen of a team that a click means, from 0 to 1 */
export function screenUnder(ray: Ray, team: Team) {
  const point = ray.clone().applyMatrix4(placeOf(team).multiply(place(0, 2.05, -1.268)).invert()).intersectBox(new Box3(new Vector3(-1.25, -0.86, -0.01), new Vector3(1.25, 0.86, 0)), new Vector3())
  return point && { across: point.x / 2.5 + 0.5, down: 0.5 - point.y / 1.72 }
}
/** The stage of Kargo that a click on the big screen of Release means */
export function stageUnder(ray: Ray): Stage | null {
  const point = screenUnder(ray, 'release')
  return point && stageAt(point.across, point.down)
}

/** What stands in the room: its place, half its width and depth, and how high the camera has to fly over it */
const solids: { inverse: Matrix4; wide: number; deep: number; high: number }[] = []
const solid = (base: Matrix4, wide: number, deep: number, high: number) => solids.push({ inverse: base.clone().invert(), wide, deep, high })
for (const name of ['developers', 'build', 'security', 'release', 'operations'] as const) {
  // The desk with the people at it, and the big screen behind them
  solid(placeOf(name).multiply(place(0, 0, -0.1)), 1.3, 0.75, 1.95)
  solid(placeOf(name).multiply(place(0, 0, -1.3)), 1.35, 0.15, 3.6)
}
solid(spots.shelf.base, 0.4, 0.25, 2.1)
solid(spots.repo.base, 0.5, 0.2, 2.1)
solid(spots.gate.base, 0.55, 0.2, 1.3)
solid(spots.cluster.base, 1.75, 0.95, 0.95)
solid(kioskBase, 0.5, 0.15, 2)
for (const [x, z] of [[-7.4, -4.1], [7.4, -4.1], [-7.2, 2.3], [-1.42, -4.3], [1.42, -4.3]] as const) solid(place(x, 0, z), 0.4, 0.4, 2)

const soft = (share: number) => share * share * (3 - 2 * share)
const point = new Vector3()
/** How high the camera has to be here. It rises before it gets there, so a flight goes over desks and heads and never through them. */
export function lowest(x: number, z: number) {
  let high = 0.45
  for (const { inverse, wide, deep, high: own } of solids) {
    point.set(x, 0, z).applyMatrix4(inverse)
    const away = Math.hypot(Math.max(Math.abs(point.x) - wide, 0), Math.max(Math.abs(point.z) - deep, 0))
    // Close to it, it is all the way up
    high = Math.max(high, mix(0.45, own, soft(clamp(1.3 - away / 0.6, 0, 1))))
  }
  return high
}
/** Keeps the camera inside: between the walls, in front of the windows, and under the lamps */
export function inside(eye: Vector3) {
  eye.x = clamp(eye.x, -7.8, 7.8)
  eye.z = clamp(eye.z, -3.6, 14)
  eye.y = clamp(eye.y, lowest(eye.x, eye.z), mix(3.85, 7, soft(clamp((eye.z - 1) / 4, 0, 1))))
  return eye
}
