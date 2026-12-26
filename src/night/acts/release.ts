import { CatmullRomCurve3, Group, Quaternion, Vector3 } from 'three'
import { clamp, ease, mix, Spring } from '../actor'
import { environments, type Environment } from '../../platform/world'
import { release, synced, written } from '../journey'
import { Pile } from '../room'
import { type Act, at, type Line, near, type Show, top, want } from '../show'
import { chunk, slab } from '../solids'

const rel = (x: number, y: number, z: number) => at('release', x, y, z)
const ops = (x: number, y: number, z: number) => at('operations', x, y, z)
/** From the hand to the card, so that the fingers hold it at the lower edge */
export const grasp = new Vector3(0.03, 0.125, 0.075)
/** The hand lets the card go, and the card is in the repo */
const [thrown, lands] = [1.86, written - release]
/** Argo CD pulls the lever */
const pulled = synced - release

/** Kargo throws the version into the GitOps repo. Argo CD sees that Git changed, and tells the cluster. */
export function releaseActs(show: Show) {
  const { room } = show
  const { actors, trail, plan } = room
  const { ticket, ticketSize } = show.cargo
  const [kargo, mate] = actors.release
  const [argo, second] = actors.operations

  // The lever on the desk of Operations
  const lever = new Group()
  lever.position.copy(ops(0.02, top, 0.1))
  lever.rotation.y = -0.72
  const stick = new Group()
  stick.position.y = 0.05
  const foot = new Pile().add(chunk(0.2, 0.07, 0.26, { top: 0.8, edge: 0.016 }), '#4b508c', 0, 0.035, 0)
  foot.shine(slab(0.02, 0.012, 0.15), '#5fd38a', 1.5, 0.05, 0.072, 0)
  foot.put(lever)
  new Pile().add(slab(0.03, 0.27, 0.03), '#cfcbe6', 0, 0.135, 0).shine(chunk(0.085, 0.085, 0.085, { edge: 0.024 }), '#5fd38a', 1.2, 0, 0.29, 0).put(stick)
  lever.add(stick)
  room.scene.add(lever)
  const knob = () => stick.localToWorld(new Vector3(0, 0.33, 0))

  const cluster = new Vector3(-0.9, 0.5, 2.0)
  const rock = new Spring(0, 3.2, 0.2)
  const caught = new Vector3()
  const facing = new Quaternion()

  /** The act for one line of the repo, from the moment when Kargo has the card */
  return (starts: number, environment: Environment, words: Line[]): Act => {
    const slot = () => plan.stand.localToWorld(plan.slot(environments.indexOf(environment)))
    let flight: CatmullRomCurve3 | null = null
    let time = 0
    function moveTicket() {
      if (time < thrown) {
        ticket.position.lerp(kargo.bone('handR').getWorldPosition(caught).add(grasp), 0.35)
        const back = ease(time, 1.3, 1.66) - ease(time, 1.7, thrown)
        ticket.rotation.set(-0.12 - back * 0.7, -0.3 * (1 - ease(time, 0.4, 0.8)) + back * 0.3, back * 0.3, 'YXZ')
        ticket.scale.setScalar(ticketSize.value)
        return
      }
      // Over the board and back, like a boomerang, because the board looks at the visitor
      const goal = slot()
      flight ??= new CatmullRomCurve3([ticket.position.clone(), new Vector3(2.5, 1.42, -0.6), new Vector3(1.72, 1.62, 1.4), new Vector3(1.6, 1.5, 2.9), new Vector3(2.2, 1.28, 3.05), goal.clone().add(new Vector3(-0.01, 0.01, 0.12)), goal], false, 'centripetal')
      const share = clamp((time - thrown) / (lands - thrown), 0, 1)
      ticket.position.copy(flight.getPointAt(mix(share, share ** 1.6, 0.35)))
      const wild = 1 - ease(share, 0.55, 0.98)
      ticket.rotation.set(-0.12 * wild - Math.sin(share * Math.PI) * 0.75 * wild, share * Math.PI * -4 + ease(share, 0.8, 1) * -0.12, wild * Math.sin(share * 9) * 0.35, 'YXZ')
      // It becomes the line in the file
      const [fits, gone] = [ease(share, 0.72, 1), ease(time, lands + 0.42, lands + 0.7)]
      const press = 1 + Math.sin(clamp((time - lands) / 0.3, 0, 1) * Math.PI) * 0.22
      ticket.scale.setScalar(Math.max(ticketSize.value * mix(1, 0.88, fits) * press * (1 - gone), 0.001))
      if (share === 1) {
        ticket.position.copy(goal)
        ticket.quaternion.copy(plan.stand.getWorldQuaternion(facing))
      }
    }

    return {
      starts,
      cast: [[kargo, 0, 7], [mate, 0, 7], [argo, 2.5, pulled], [second, 2.5, pulled]],
      script: [
        // Kargo finds the board: eyes, head, chair
        [0.12, () => want(kargo, { look: slot, brows: [0.5, 0], smile: 0.4 })],
        [0.36, () => want(kargo, { seat: [-0.56, -0.29, 0.38], cock: 0 })],
        [0.5, () => want(mate, { look: slot, nod: 0, brows: [0.5, 0] })],
        // Takes aim, twice
        [0.62, () => want(kargo, { right: rel(-0.2, 1.1, 0.0), lean: 0.1, lids: 0.6, brows: [-0.5, 0.35], cock: 0.12, mouth: [0.7, 1, 0.1], smile: 0 })],
        [0.8, () => want(mate, { look: () => ticket.position, smile: 0.2 })],
        [0.92, () => want(kargo, { right: rel(-0.16, 1.11, 0.12) })],
        [1.1, () => want(kargo, { right: rel(-0.21, 1.1, -0.03) })],
        [1.16, () => want(mate, { look: slot, lean: 0.14, lids: 1.2 })],
        // Far back, and away
        [1.32, () => want(kargo, { right: rel(-0.12, 1.16, -0.4), left: rel(-0.84, 0.78, 0.14), lean: -0.16, tilt: 0.1, rise: -0.045, seat: [-0.56, -0.33, 0.2] })],
        [1.68, () => want(kargo, { grip: true, right: rel(-0.06, 1.12, 0.2), lean: 0.34, tilt: -0.08, rise: 0.09, seat: [-0.56, -0.27, 0.5], mouth: [0.9, 2, 0], brows: [0.4, 0.2] })],
        [thrown, () => {
          flight = null
          want(kargo, { grip: false, right: rel(-0.24, 1.0, 0.22), look: () => ticket.position, lids: 1.25 })
          want(mate, { look: () => ticket.position, lids: 1.3, brows: [1, -0.1], mouth: [0.7, 2, 0] })
        }],
        [thrown + 0.3, () => want(kargo, { rise: 0.05, lean: 0.24, left: rel(-0.78, 0.74, 0.08) })],
        // It has to turn around over there, and both help with their heads
        [thrown + 0.55, () => {
          want(kargo, { cock: -0.3, tilt: -0.12, brows: [0.9, -0.3] })
          want(mate, { cock: -0.24 })
        }],
        [lands, () => {
          rock.speed = -1.5
          show.shake(0.3)
          want(kargo, { look: slot, lids: 0.6, cock: 0, tilt: 0 })
        }],
        [lands + 0.18, () => {
          want(kargo, { right: rel(-0.2, 1.16, -0.02), left: rel(-0.74, 0.72, 0.05), rise: 0.08, lean: -0.04, lids: 1, smile: 1, brows: [0.9, 0], mouth: [1.2, 1.5, 0] })
          want(mate, { cock: 0, smile: 1, mouth: [1, 1, 0], lids: 1 })
        }],
        [lands + 0.42, () => want(kargo, { grip: true, right: rel(-0.24, 0.94, 0.02), rise: -0.03, lean: 0.12 })],
        [lands + 0.75, () => want(kargo, { grip: false, look: mate.head, rise: 0, mouth: [1, 1, 0] })],
        [lands + 0.95, () => want(mate, { look: kargo.head, nod: 0.12 })],
        [lands + 1.7, () => {
          want(kargo, { ...kargo.home, smile: 0.8 })
          want(mate, { ...mate.home, smile: 0.8 })
        }],

        // Operations: one sees that Git changed. The other one types on.
        [lands - 0.35, () => {
          want(argo, { ...argo.home, look: ops(-0.5, 0.75, 0.3) })
          want(second, { ...second.home, look: ops(0.56, 0.72, 0.3) })
        }],
        [lands + 0.06, () => want(argo, { look: slot })],
        [lands + 0.2, () => want(argo, { brows: [1.1, -0.1], lids: 1.35, mouth: [0.7, 1.9, 0], left: null })],
        [lands + 0.34, () => want(argo, { seat: [-0.36, -0.3, 0.12], tilt: -0.12, right: ops(0.12, 0.98, -0.16) })],
        [lands + 0.58, () => want(argo, { grip: true, right: ops(0.3, 0.98, -0.14) })],
        [lands + 0.68, () => {
          second.jolt(0.5)
          want(second, { look: argo.head, tilt: -0.1, brows: [0.7, 0.1] })
        }],
        [lands + 0.86, () => want(second, { look: slot, lids: 1.3, tilt: 0, brows: [1, 0], mouth: [0.7, 1.8, 0] })],
        // Git says one thing, and the cluster runs another
        [lands + 0.92, () => want(argo, { grip: false, look: cluster, right: ops(-0.02, 0.86, 0.02), tilt: 0, brows: [0.2, 0.08], mouth: [0.8, 1, 0], lids: 1 })],
        [lands + 1.2, () => want(second, { look: cluster, brows: [-0.2, 0.3], mouth: [0.8, 1, 0], left: ops(0.42, 0.98, 0.14) })],
        [lands + 1.24, () => want(argo, { look: knob, right: knob, lean: 0.22, seat: [-0.34, -0.26, 0.16] })],
        [lands + 1.52, () => want(argo, { grip: true, look: cluster, rise: 0.05, lean: 0.14, brows: [0.4, 0.12], smile: 0.8 })],
        [pulled - 0.1, () => want(argo, { rise: -0.05, lean: 0.02 })],
        [pulled + 0.04, () => {
          argo.jolt(0.3)
          show.shake(0.3)
        }],
      ],
      before(now, delta) {
        time = now
        plan.stand.rotation.x = rock.step(0, delta)
        stick.rotation.x = mix(0.5, -0.55, ease(time, pulled - 0.12, pulled + 0.06))
        lever.updateMatrixWorld(true)
        if (time >= thrown) moveTicket()
      },
      after(now) {
        time = now
        if (time < thrown) moveTicket()
        trail.version.color.setScalar(mix(1.5, 0.3, ease(time, lands + 0.9, lands + 1.8)))
      },
      reset() {
        time = rock.value = rock.speed = 0
        flight = null
        plan.stand.rotation.x = 0
        stick.rotation.x = 0.5
        lever.updateMatrixWorld(true)
      },
      shots: [
        { at: 0.25, takes: 1.1, ...near, blur: 22, eye: [1.72, 1.36, 0.85], look: [2.14, 1.05, -1.7], fov: 38, focus: [2.16, 1.1, -1.4] },
        { at: thrown + 0.04, takes: 0.8, ...near, blur: 14, band: 0.6, eye: [1.3, 1.46, 4.55], look: [2.12, 0.86, 1.2], fov: 35, focus: [2.35, 1.1, 2.5], half: 0.62 },
        // Around the board, not through it
        { at: lands + 0.5, takes: 0.45, ...near, eye: [3.35, 1.45, 3.7], look: [3.8, 1.02, 1.2], fov: 40, focus: [4.1, 1, 1.3] },
        { at: lands + 0.72, takes: 0.7, ...near, eye: [3.06, 1.32, 2.34], look: [4.06, 0.98, 1.0], fov: 41, focus: [4.1, 1, 1.0] },
      ],
      words,
      sounds: [[thrown, 'card'], [lands, 'shelf'], [pulled, 'press', 0.7]],
    }
  }
}
