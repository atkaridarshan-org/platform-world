import { Vector3 } from 'three'
import type { Environment, Pod } from '../platform/world'
import { type Actor, ease, mix, type Point } from './actor'
import { shelf } from './room'
import type { Team } from './screens'
import { at, type Show, want } from './show'

/** What people do in more than one story */

/** A point that goes with somebody, seen from the chest */
export const by = (actor: Actor, x: number, y: number, z: number) => () => actor.bone('chest').localToWorld(new Vector3(x, y, z))
export const cheer = (actor: Actor) => {
  actor.jolt(-0.3)
  want(actor, { grip: false, left: by(actor, -0.27, 0.72, 0.06), right: by(actor, 0.27, 0.72, 0.06), rise: 0.1, lean: -0.05, tilt: 0, cock: 0, nod: -0.1, brows: [1, 0], lids: 1, mouth: [1.25, 2.4, 0], smile: 1 })
}
/** Hands meet in the middle of the desk, after a swing */
export const highFive = ([left, right]: readonly [Actor, Actor], team: Team, from: number): [number, () => void][] => {
  const meet = (x: number, y: number, z: number) => at(team, x, y, z)
  return [
    [from, () => {
      want(left, { look: right.head, right: meet(-0.26, 1.24, -0.16), left: null, lean: 0.1, rise: 0.05, smile: 1, brows: [0.9, 0] })
      want(right, { look: left.head, left: meet(0.26, 1.24, -0.16), right: null, lean: 0.1, rise: 0.05, smile: 1, brows: [0.9, 0] })
    }],
    [from + 0.36, () => {
      want(left, { grip: true, right: meet(-0.015, 1.16, 0), lean: 0.24, tilt: -0.16 })
      want(right, { grip: true, left: meet(0.015, 1.16, 0), lean: 0.24, tilt: 0.16 })
    }],
    [from + 0.48, () => {
      left.jolt(0.3)
      right.jolt(0.3)
    }],
    [from + 0.8, () => {
      want(left, { ...left.home, smile: 1, look: right.head })
      want(right, { ...right.home, smile: 1, look: left.head })
    }],
  ]
}
/** Leans in and holds the breath */
export const watch = (actor: Actor, look: Point) => want(actor, { ...actor.home, look, lean: 0.26, brows: [0.8, -0.3], lids: 1.2, mouth: [0.7, 1, 0], smile: -0.2 })
/** First a jump, and then both hands at the head */
export const panic = (actor: Actor, look: Point) => {
  actor.jolt(0.7)
  want(actor, { ...actor.home, look, left: by(actor, -0.29, 0.66, 0.1), right: by(actor, 0.29, 0.66, 0.1), lean: -0.08, rise: 0.06, brows: [1.3, -0.6], lids: 1.45, mouth: [0.9, 2.6, 0], smile: -1 })
}
/** The air goes out, and the shoulders come down */
export const relief = (actor: Actor, look: Point) => want(actor, { ...actor.home, look, lean: -0.12, rise: -0.04, nod: 0.12, brows: [0.3, -0.2], lids: 0.7, mouth: [0.8, 1.4, 0], smile: 0.6 })
/** The forehead lies in one hand */
export const ashamed = (actor: Actor) => want(actor, { ...actor.home, look: by(actor, 0, 0.5, 0.8), right: by(actor, 0.1, 0.78, 0.25), lean: 0.1, rise: -0.04, nod: 0.1, brows: [0.2, -0.7], lids: 0.12, mouth: [0.9, 0.8, 0], smile: -0.8 })
export const home = (actors: Actor[], smile = 0.7) => {
  for (const one of actors) want(one, { ...one.home, smile })
}

/** Where a new image stands in the registry */
export const free = () => at('security', shelf.x, shelf.rows[shelf.free]!, shelf.z)

/** The light of the image goes with the copy that a pod gets. The original stays on the shelf, as in every registry. */
export function follower(show: Show, environment: Environment) {
  const { world, room } = show
  const { lamp, inside } = show.cargo
  const image = new Vector3()
  const parked = new Vector3()
  let pod: Pod | undefined
  return {
    /** Where the copy is, to look at */
    seen: () => image,
    find: () => void (pod = world.pods.find((one) => one.environment === environment && one.service === 'backend' && one.version === world.git[environment].backend && one.phase === 'admission')),
    move(time: number, shine = 1) {
      if (!pod || !world.pods.includes(pod)) return void (lamp.intensity *= 0.98)
      image.copy(room.pods.imageAt(pod))
      const leaves = ease(time, 0.45, 1.3)
      if (leaves === 0) parked.copy(lamp.position)
      lamp.visible = true
      lamp.position.copy(parked).lerp(new Vector3(image.x + 0.1, image.y + 0.5, image.z + 0.2), leaves)
      lamp.intensity = mix(1.4, pod.phase === 'admission' ? 1.6 : pod.phase === 'refused' ? 0.2 : 1.2, leaves) * shine
      inside.color.setScalar(mix(1.75, 1.15, leaves))
      room.trail.pull.color.setScalar(mix(0.3, 1.5, ease(time, 0.1, 0.7)))
    },
    reset: () => void (pod = undefined),
  }
}
