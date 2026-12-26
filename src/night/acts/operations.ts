import { Vector3 } from 'three'
import type { Pod } from '../../platform/world'
import { ease, mix } from '../actor'
import { admitted, end, pulled, ready, synced } from '../journey'
import { by, cheer, highFive } from '../moves'
import { type Act, at, near, type Show, want, wide } from '../show'

const ops = (x: number, y: number, z: number) => at('operations', x, y, z)
/** Kyverno lets the pod in, the node has the image, and the new version answers */
const [open, here, live] = [admitted - synced, pulled - synced, ready - synced]

/** The pod waits at the gate while Kyverno checks the seal of its image. Then it runs in dev, and everybody is glad. */
export function operationsAct(show: Show): Act {
  const { world, room } = show
  const { actors, trail, pods } = room
  const { lamp, inside } = show.cargo
  const [argo, second] = actors.operations
  const [trivy, cosign] = actors.security
  const [kargo, mate] = actors.release
  const [first, author] = actors.developers
  const [builder, thrower] = actors.build

  /** The pod with the new version, and where its image is */
  let pod: Pod | undefined
  const image = new Vector3()
  const seen = () => image
  const lock = new Vector3(0.7, 1.15, 0.45)
  const parked = new Vector3()

  return {
    starts: synced,
    cast: [
      [argo, 0, end - synced], [second, 0, end - synced], [cosign, 1.2, end - synced], [trivy, 1.4, end - synced], [kargo, 2.4, end - synced], [mate, 2.4, end - synced],
      [first, open + 1.6, end - synced], [author, open + 1.6, end - synced], [builder, live, end - synced], [thrower, live, end - synced],
    ],
    script: [
      [0, () => {
        pod = world.pods.find(({ version, environment }) => environment === 'dev' && version === world.git.dev.backend)
      }],
      // Operations look at the cluster, and what it does now
      [0.3, () => want(argo, { grip: false, right: null, left: null, look: lock, rise: 0, lean: 0.14, seat: [-0.5, -0.3, -0.2], brows: [0.3, 0], smile: 0.5 })],
      [0.5, () => want(second, { look: lock, left: null, lean: 0.14, brows: [0.4, 0], lids: 1.1, smile: 0.4 })],
      // Security see their image go, and look after it
      [1.2, () => want(cosign, { ...cosign.home, look: seen, brows: [0.8, 0], lids: 1.2 })],
      [1.4, () => want(trivy, { ...trivy.home, look: seen, brows: [0.5, 0] })],
      [2.4, () => {
        want(kargo, { look: seen, lean: 0.1, brows: [0.4, 0] })
        want(mate, { look: seen, lean: 0.1, brows: [0.4, 0] })
      }],
      // Now their work is checked, and nobody breathes
      [2.9, () => want(cosign, { lean: 0.32, rise: 0.05, left: at('security', 0.44, 0.94, 0.12), right: at('security', 0.7, 0.94, 0.12), brows: [1.1, -0.4], lids: 1.3, mouth: [0.6, 1, 0], smile: -0.4 })],
      [3.1, () => {
        want(argo, { left: ops(-0.62, 0.92, -0.02), lean: 0.24, brows: [-0.3, 0.3], smile: 0, lids: 0.8 })
        want(kargo, { lean: 0.24, brows: [0.9, -0.3], mouth: [0.7, 1, 0], smile: -0.2 })
      }],
      [3.3, () => want(second, { lean: 0.26, cock: 0.12, right: ops(0.68, 0.92, 0), left: ops(0.44, 0.92, 0), brows: [0.8, -0.3], smile: -0.2 })],
      [4.3, () => {
        for (const one of [cosign, kargo, argo, second]) want(one, { look: lock })
      }],
      [open + 0.08, () => want(cosign, { look: lock, rise: 0.1, lean: 0, right: by(cosign, 0.27, 0.66, 0.1), left: null, brows: [1, 0], lids: 1, mouth: [1.2, 1.6, 0], smile: 1 })],
      [open + 0.24, () => want(argo, { look: seen, left: null, rise: 0, lean: 0.06, nod: 0.14, lids: 1, brows: [0.4, 0], smile: 0.8 })],
      [open + 0.34, () => want(kargo, { look: seen, lean: 0.02, mouth: [1, 1, 0], brows: [0.6, 0], smile: 1 })],
      [open + 0.5, () => {
        want(second, { look: seen, left: null, right: null, cock: 0, lean: 0.12, brows: [0.5, 0], smile: 0.6 })
        want(argo, { nod: 0 })
      }],
      [open + 1.1, () => want(cosign, { look: trivy.head, right: null, rise: 0, lean: 0.06, mouth: [1, 1, 0] })],
      [open + 1.3, () => want(trivy, { look: cosign.head, smile: 1, nod: 0.1 })],
      // The developers wait for an answer of their own change
      [open + 1.6, () => {
        want(first, { ...first.home, look: seen, lean: 0.2, brows: [0.6, 0], lids: 1.15 })
        want(author, { ...author.home, look: seen, lean: 0.16, brows: [0.8, -0.2], lids: 1.15 })
      }],
      [here, () => want(author, { lean: 0.32, left: at('developers', 0.46, 0.96, 0.1), right: at('developers', 0.66, 0.96, 0.1), brows: [1.1, -0.4], mouth: [0.7, 1, 0], smile: -0.3 })],
      [here + 0.4, () => want(first, { look: author.head })],
      [here + 0.9, () => want(first, { look: seen, lean: 0.26 })],

      // It answers. One after the other, each in their own way.
      [live, () => show.shake(0.12)],
      [live + 0.12, () => want(author, { lids: 1.4, brows: [1.2, 0], mouth: [0.8, 2.4, 0], left: null, right: null, lean: 0.1 })],
      [live + 0.35, () => want(first, { look: author.head, smile: 1, brows: [0.9, 0] })],
      [live + 0.55, () => cheer(author)],
      [live + 0.5, () => want(argo, { look: second.head, smile: 1, brows: [0.8, 0], right: by(argo, 0.2, 0.42, 0.24) })],
      [live + 0.95, () => cheer(first)],
      ...highFive(actors.developers, 'developers', live + 1.5),
      ...highFive(actors.operations, 'operations', live + 2.75),
      [live + 2.35, () => cheer(thrower)],
      [live + 2.55, () => want(builder, { look: thrower.head, smile: 1, brows: [0.7, 0], right: by(builder, 0.44, 0.62, 0.02) })],
      // One turn with the chair, feet up
      [live + 3.05, () => {
        kargo.spin()
        want(kargo, { grip: true, left: by(kargo, -0.4, 0.42, 0.1), right: by(kargo, 0.4, 0.42, 0.1), look: by(kargo, 0, 0.8, 3), rise: 0.03, mouth: [1.2, 2.4, 0], brows: [1, 0], smile: 1 })
      }],
      [live + 3.15, () => want(mate, { look: kargo.head, smile: 1, brows: [1, 0], lids: 1.2 })],
      [live + 2.7, () => cheer(cosign)],
      [live + 2.9, () => want(trivy, { look: cosign.head, smile: 1, nod: 0.12, brows: [0.6, 0], left: by(trivy, -0.12, 0.36, 0.3), right: by(trivy, 0.12, 0.36, 0.3) })],
      [live + 3.6, () => cheer(mate)],
      [live + 3.95, () => want(kargo, { ...kargo.home, look: mate.head, smile: 1 })],
      [live + 3.3, () => {
        want(author, { look: new Vector3(0, 1.6, 9), left: at('developers', 0.42, 0.7, -0.06), lean: -0.04, rise: 0.04, smile: 1, brows: [0.4, 0] })
        want(thrower, { ...thrower.home, smile: 1 })
      }],
      [live + 4.6, () => {
        for (const one of [builder, cosign, trivy, mate]) want(one, { ...one.home, smile: 1 })
      }],
      [end - synced - 0.05, () => {
        for (const one of Object.values(actors).flat()) want(one, { ...one.home, smile: 0.7 })
      }],
    ],
    after(time) {
      if (!pod) return
      image.copy(pods.imageAt(pod))
      // The light of the image goes with the copy. The original stays on the shelf, as in every registry.
      const leaves = ease(time, 0.45, 1.3)
      if (leaves === 0) parked.copy(lamp.position)
      lamp.position.copy(parked).lerp(new Vector3(image.x + 0.1, image.y + 0.5, image.z + 0.2), leaves)
      const starts = ease(time, here, live)
      lamp.intensity = mix(1.4, 2.0, leaves) - 1.4 * ease(time, 2, 2.8) + starts * 0.7 + Math.max(0, 1 - Math.abs(time - live - 0.15) / 0.35) * 2.5
      inside.color.setScalar(mix(1.75, 1.15, leaves))
      trail.pull.color.setScalar(mix(mix(0.3, 1.5, ease(time, 0.1, 0.7)), 0.3, ease(time, open + 1.9, open + 2.9)))
    },
    reset() {
      pod = undefined
    },
    shots: [
      { at: 0.12, takes: 1.15, ...near, blur: 18, eye: [2.2, 1.5, 1.0], look: [1.25, 0.68, -1.0], fov: 43, focus: [1.4, 0.8, -1.2] },
      { at: 2.0, takes: 1.3, ...near, blur: 18, eye: [0.34, 1.52, 2.5], look: [0.92, 0.75, 0.2], fov: 37, focus: [1.1, 0.6, 0.35] },
      { at: open + 0.32, takes: 0.9, ...near, blur: 14, eye: [0.2, 1.4, 3.6], look: [-0.1, 0.42, 0.9], fov: 38, focus: [-0.1, 0.3, 0.8] },
      { at: open + 1.2, takes: 1.1, ...near, blur: 10, eye: [0.22, 1.2, 3.8], look: [-1.55, 0.7, 1.6], fov: 36, focus: [-1.1, 0.5, 2.0] },
      { at: live + 0.8, takes: 0.9, ...near, blur: 18, eye: [-1.75, 1.5, 3.4], look: [-3.75, 0.92, 1.2], fov: 38, focus: [-3.9, 1, 1.1] },
      { ...wide, at: live + 2.5, takes: 1.6 },
    ],
    sounds: [
      [0.5, 'whoosh', 0.4], [open, 'pass'], [here, 'shelf'], [live, 'label'],
      [live + 0.55, 'cheer'], [live + 1.98, 'clap'], [live + 3.23, 'clap', 0.7],
    ],
    words: [
      [0.1, 'Before it may start, its image is checked.'],
      [2.75, 'Kyverno: “Your signature, please.”'],
      [open + 0.02, 'Signed by our pipeline. The cluster may fetch it.'],
      [here + 0.02, 'The new version starts …'],
      [live + 0.02, 'It works, so the old one can stop.'],
      [live + 2.1, 'Live in dev, and nobody deployed it by hand.'],
    ],
  }
}
