import { CatmullRomCurve3, Group, Vector3 } from 'three'
import { revert, signByHand, sneakIn } from '../../platform/actions'
import { clamp, ease, mix } from '../actor'
import { large } from '../cargo'
import { sneaky } from '../journey'
import { ashamed, by, follower, free, home, panic, watch } from '../moves'
import { type Act, at, near, quietWorld, type Show, top, want, wide } from '../show'
import type { Story } from '../stories'
import { Pile } from '../room'
import { drum } from '../solids'
import { views } from './prod'

/** Somebody pushes an image by hand and writes its name into Git. Kyverno finds no signature, and then one with the wrong name. */
function sneakAct(show: Show): Act {
  const { world, room, cargo } = show
  const { actors, trail, plan } = room
  const { group, ticket, lamp, inside } = cargo
  const [first, author] = actors.developers
  const [trivy, cosign] = actors.security
  const [argo, second] = actors.operations
  const { thrown, shelved, card, written, synced, refused, signs, again, refusedAgain, reverts } = sneaky
  const copy = follower(show, 'dev')
  const dev = (x: number, y: number, z: number) => at('developers', x, y, z)
  const held = dev(0.5, top + 0.07, 0.36)
  // High over Build and Security, and from the front into the shelf
  const over = new CatmullRomCurve3([held, dev(0.9, 1.5, 0.5), new Vector3(-1.6, 2.15, 0.1), new Vector3(0.7, 1.7, -0.9), free().add(new Vector3(0, 0.05, 0.5)), free()], false, 'centripetal')
  const slot = () => plan.stand.localToWorld(plan.slot(0))
  const paper = new CatmullRomCurve3([dev(0.7, 1.05, 0.25), new Vector3(-1.4, 1.9, 2.6), new Vector3(1.0, 1.75, 3.5), slot().add(new Vector3(-0.02, 0.05, 0.3)), slot()], false, 'centripetal')
  // A signature of their own. It looks like one, and it has another shape.
  const forged = new Group()
  new Pile().add(drum(0.1, 0.092, 0.024, 4), '#37d6e6', 0, 0.012, 0).shine(drum(0.07, 0.07, 0.006, 4), '#0f4a70', 1.4, 0, 0.026, 0).put(forged)
  show.room.scene.add(forged)
  const lands = signs + 1.15
  const lock = new Vector3(0.7, 1.15, 0.45)
  const share = (time: number, from: number, to: number) => clamp((time - from) / (to - from), 0, 1)

  return {
    starts: 0,
    cast: [[first, 0, Infinity], [author, 0, Infinity], [trivy, thrown + 0.2, Infinity], [cosign, thrown + 0.2, Infinity], ...actors.build.map((one): Act['cast'][number] => [one, thrown, card + 1]), [argo, written - 0.4, Infinity], [second, written - 0.4, Infinity], ...actors.release.map((one): Act['cast'][number] => [one, refused - 1.5, reverts + 1])],
    script: [
      [0, () => {
        cargo.write('hotfix')
        cargo.labelSize.value = 1
        for (const label of cargo.labels) label.scale.setScalar(1)
        group.visible = true
      }],
      // Left, right, and nobody looks
      [0.2, () => want(author, { left: cargo.on(-0.3, 0.12, 0.02), right: cargo.on(0.3, 0.12, 0.02), grip: true, look: dev(3, 1, 1), lids: 0.7, brows: [-0.2, 0.3], lean: 0.2 })],
      [0.9, () => want(author, { look: first.head })],
      [1.3, () => want(first, { look: group.position, brows: [0.9, 0], lids: 1.2 })],
      [1.7, () => want(author, { look: at('security', 1.5, 1, 0), smile: 0.9, brows: [0.5, 0.3] })],
      [thrown - 0.35, () => want(author, { lean: -0.06, rise: -0.04 })],
      [thrown, () => want(author, { grip: false, left: dev(0.42, 1.12, 0.3), right: dev(0.68, 1.14, 0.3), lean: 0.3, rise: 0.08, look: () => group.position, mouth: [0.8, 1.8, 0] })],
      [thrown + 0.2, () => {
        for (const one of [...actors.build, first]) want(one, { ...one.home, look: () => group.position, brows: [0.9, 0], lids: 1.25, mouth: [0.8, 1.6, 0] })
      }],
      [thrown + 0.7, () => {
        for (const one of [trivy, cosign]) want(one, { ...one.home, look: () => group.position, brows: [1, 0], lids: 1.3, mouth: [0.8, 1.8, 0] })
      }],
      [shelved, () => {
        cargo.squash.speed = 4
        show.shake(0.25)
        cosign.jolt(0.5)
        want(author, { ...author.home, smile: 1 })
      }],
      [shelved + 0.4, () => want(cosign, { look: trivy.head, right: by(cosign, 0.42, 0.42, 0.2), brows: [0.8, -0.3], mouth: [0.8, 1, 0] })],
      [shelved + 0.6, () => want(trivy, { look: cosign.head, left: by(trivy, -0.4, 0.4, 0.2), right: by(trivy, 0.4, 0.4, 0.2), brows: [1, 0] })],
      [card - 0.45, () => want(author, { right: dev(0.72, 1.0, -0.12), look: slot(), lean: -0.05 })],
      [card, () => want(author, { right: dev(0.76, 1.08, 0.3), lean: 0.28, rise: 0.05 })],
      [card + 0.5, () => want(author, { ...author.home, look: () => ticket.position, smile: 0.8 })],
      [written - 0.3, () => want(argo, { ...argo.home, look: () => ticket.position, brows: [0.8, 0] })],
      [written, () => {
        sneakIn(world)
        show.shake(0.2)
      }],
      [written + 0.3, () => want(second, { ...second.home, look: slot(), brows: [0.8, 0] })],
      [synced, () => {
        copy.find()
        want(argo, { look: second.head, brows: [1, 0], left: by(argo, -0.4, 0.4, 0.2), right: by(argo, 0.4, 0.4, 0.2), smile: 0 })
      }],
      [synced + 1.2, () => watch(argo, lock)],
      [synced + 1.4, () => watch(second, lock)],
      [synced + 2, () => watch(cosign, lock)],
      [synced + 2.2, () => watch(trivy, lock)],
      [refused - 1.4, () => {
        for (const one of [author, first, ...actors.release]) watch(one, lock)
      }],
      [refused, () => {
        show.shake(0.5)
        for (const one of [argo, second]) one.jolt(0.4)
      }],
      [refused + 0.9, () => panic(author, lock)],
      // Security knew it
      [refused + 0.35, () => want(cosign, { ...cosign.home, look: lock, right: at('security', 0.9, 1.1, 0.3), lean: 0.1, rise: 0.05, brows: [-0.4, 0.4], smile: 0.6 })],
      [refused + 0.8, () => want(trivy, { ...trivy.home, look: cosign.head, nod: 0.14, smile: 0.8 })],
      [refused + 2.3, () => want(first, { ...first.home, look: author.head, lids: 0.75, brows: [-0.2, 0.2], mouth: [0.8, 0.8, 0.1] })],
      [refused + 2.9, () => ashamed(author)],
      [refused + 2.6, () => {
        want(argo, { ...argo.home, look: copy.seen, smile: 0.5 })
        home([second, cosign, ...actors.release], 0.6)
      }],
      // The next idea: a stamp of their own
      [signs - 1.1, () => want(author, { ...author.home, look: first.head, brows: [0.9, -0.2], lids: 1.15, smile: 0.9, right: by(author, 0.1, 0.62, 0.3) })],
      [signs - 0.8, () => want(first, { ...first.home, look: author.head, cock: 0.16, brows: [0.6, 0.2] })],
      [signs - 0.45, () => want(author, { look: dev(0.5, 0.65, 0.3), right: dev(0.55, 1.05, 0.2), left: null, rise: 0.06, brows: [-0.3, 0.3] })],
      [signs - 0.05, () => want(author, { grip: true, right: dev(0.52, 0.7, 0.32), rise: -0.02, lean: 0.24 })],
      [signs, () => {
        author.jolt(0.3)
        show.shake(0.15)
      }],
      [signs + 0.25, () => want(author, { ...author.home, look: () => forged.position, smile: 1 })],
      [signs + 0.4, () => want(first, { look: () => forged.position })],
      [signs + 0.6, () => {
        for (const one of [trivy, cosign]) want(one, { ...one.home, look: () => forged.position, brows: [0.9, 0], lids: 1.25 })
      }],
      [lands, () => {
        signByHand(world)
        cargo.squash.speed = 2.5
      }],
      [lands + 0.3, () => want(cosign, { look: trivy.head, brows: [-0.4, 0.5], lids: 0.7, smile: -0.3, cock: -0.14 })],
      [again + 0.05, () => {
        copy.find()
        watch(argo, copy.seen)
      }],
      [again + 0.3, () => watch(second, copy.seen)],
      [again + 1.6, () => {
        for (const one of [author, first, trivy, cosign, ...actors.release]) watch(one, lock)
      }],
      [again + 2.6, () => {
        for (const one of [argo, second]) want(one, { look: lock })
      }],
      [again + 3.9, () => want(cosign, { ...cosign.home, look: lock, right: at('security', 0.9, 1.1, 0.3), lean: 0.12, brows: [-0.4, 0.4], smile: 0.5 })],
      [refusedAgain, () => {
        show.shake(0.5)
        for (const one of [argo, second]) one.jolt(0.4)
        want(first, { look: author.head, lids: 0.75, brows: [-0.2, 0.2] })
      }],
      [refusedAgain + 0.5, () => ashamed(author)],
      [refusedAgain + 0.8, () => want(trivy, { ...trivy.home, look: cosign.head, nod: 0.14, smile: 0.8 })],
      [refusedAgain + 2.2, () => home([argo, second, cosign, ...actors.release], 0.6)],
      [reverts - 1.4, () => want(author, { ...author.home, look: first.head, brows: [0.2, -0.4], smile: 0.2 })],
      [reverts - 0.5, () => want(author, { look: dev(0.56, 0.7, 0.2), right: dev(0.62, 1.0, 0.05), rise: 0.03 })],
      [reverts - 0.1, () => want(author, { grip: true, right: dev(0.62, 0.66, 0.1), rise: -0.02 })],
      [reverts, () => {
        revert(world, 'dev', 'backend')
        author.jolt(0.25)
        show.shake(0.12)
      }],
      [reverts + 0.5, () => want(author, { ...author.home, look: first.head, smile: 0.8 })],
      [reverts + 0.8, () => want(first, { ...first.home, look: author.head, smile: 1, nod: 0.14 })],
      [reverts + 3.4, () => home(Object.values(actors).flat())],
    ],
    before(time) {
      const flown = share(time, thrown, shelved)
      // It wobbles in the hands, and it turns once on its way
      if (time < thrown) group.position.copy(held).y += ease(time, 0, 0.5) * 0.03 - ease(time, thrown - 0.4, thrown) * 0.03 + Math.sin(time * 9) * 0.006
      else over.getPointAt(mix(flown, flown ** 1.4, 0.5), group.position)
      cargo.pose(mix(0.72, 0, ease(flown, 0, 0.9)) + ease(flown, 0.05, 0.75) * Math.PI * 2, Math.sin(flown * Math.PI) * 0.3)
    },
    after(time) {
      const [first, twice] = [time < again, ease(time, lands, lands + 0.3)]
      const out = first ? ease(time, refused, refused + 0.5) : ease(time, refusedAgain, refusedAgain + 0.5)
      // Not a warm light: something is wrong with this one
      inside.color.setScalar(0.95 + Math.sin(time * 13) * 0.12)
      if (time < synced) {
        lamp.visible = true
        lamp.position.copy(group.position).add(new Vector3(0, 0.36, 0.28))
        // In the hands it would be too bright for the face behind it
        lamp.intensity = mix(0.5, 1.5, ease(time, thrown, thrown + 0.4)) * ease(time, 0, 0.6)
      } else copy.move(time - (first ? synced : again), 1 - out)
      // The stamp flies from the desk onto the image in the registry, and stays there
      const flying = share(time, signs, lands)
      forged.visible = time > signs - 0.3
      forged.scale.setScalar(Math.max(ease(time, signs - 0.3, signs) * mix(1.5, large, twice), 0.001))
      const roof = cargo.on(0, 0.23 * large, 0)()
      forged.position.lerpVectors(dev(0.52, top + 0.02, 0.34), roof, flying).y += flying * (1 - flying) * 4.4
      forged.rotation.set(Math.sin(flying * Math.PI) * 0.7, flying * Math.PI * 3, 0)
      if (time >= synced) inside.color.setScalar(0.9)
      const [flown, gone] = [share(time, card, written), ease(time, written + 0.4, written + 0.7)]
      ticket.scale.setScalar(Math.max(ease(time, card - 0.4, card) * (1 - gone), 0.001))
      paper.getPointAt(mix(flown, flown ** 1.6, 0.35), ticket.position)
      ticket.rotation.set(0, flown * Math.PI * 4 + plan.stand.rotation.y, (1 - flown) * Math.sin(flown * 9) * 0.4, 'YXZ')
      if (flown === 1) plan.stand.getWorldQuaternion(ticket.quaternion)
      trail.version.color.setScalar(0.3)
    },
    reset() {
      copy.reset()
      forged.visible = false
    },
    shots: [
      { ...near, at: 0, takes: 1.2, eye: [-1.95, 1.5, 3.2], look: [-3.8, 0.98, 0.95], fov: 37, focus: [-3.7, 1, 0.9] },
      { ...near, blur: 14, at: thrown - 0.1, takes: 1.3, eye: [-1.0, 1.95, 2.6], look: [0.1, 1.25, -2.2], fov: 48, focus: [-0.5, 1.2, -2.1], half: 2.1 },
      { ...near, blur: 14, band: 0.6, at: card + 0.35, takes: 1.1, eye: [3.0, 1.45, 5.1], look: [2.75, 1.05, 1.6], fov: 38, focus: [2.35, 1, 2.45], half: 0.62 },
      { ...views.gate, at: synced + 0.2, takes: 1.5 },
      { ...near, blur: 14, at: refused + 0.9, takes: 1, eye: [-1.75, 1.5, 3.4], look: [-3.75, 0.92, 1.2], fov: 38, focus: [-3.9, 1, 1.1] },
      // Over Build and Security again, and then the gate
      { ...near, blur: 14, at: signs + 0.35, takes: 0.9, eye: [-1.0, 1.95, 2.6], look: [0.1, 1.25, -2.2], fov: 48, focus: [-0.5, 1.2, -2.1], half: 2.1 },
      { ...views.gate, at: again + 0.2, takes: 1.4 },
      { ...views.dev, at: refusedAgain + 2.3, takes: 1.1 },
      { ...views.repo, at: reverts - 0.9, takes: 1.1 },
      { ...wide, at: reverts + 1.7, takes: 1.7 },
    ],
    sounds: [
      [thrown, 'whoosh'], [shelved, 'thud'], [card, 'card'], [written, 'shelf'], [synced + 0.5, 'whoosh', 0.4], [refused, 'buzz'],
      [signs, 'stamp', 0.7], [signs + 0.2, 'card'], [lands, 'shelf'], [refusedAgain, 'buzz'], [reverts, 'press'],
    ],
    words: [
      [0, 'Late at night. One tiny fix.'],
      [1.6, '“Who needs a pipeline?”', author],
      [thrown + 0.4, 'The image skips Build and Security.'],
      [card, 'Its name goes into Git by hand.'],
      [written + 0.2, 'Argo CD tries to start it …'],
      [synced + 1.6, 'Kyverno: “Your signature, please.”'],
      [refused - 0.9, '…'],
      [refused + 0.05, 'No signature, no entry.'],
      [refused + 2.2, '“That is awkward.”', author],
      [signs - 1.1, '“Second try. I sign it myself.”', author],
      [again + 0.2, 'The cluster tries it again.'],
      [again + 2.4, 'A real signature …'],
      [again + 3.5, '… but it does not name our pipeline.'],
      [refusedAgain + 0.05, 'Refused again.'],
      [refusedAgain + 2.3, 'The old version runs on as if nothing happened.'],
      [reverts, 'Git goes back to the version that works.'],
      [reverts + 2.6, 'Next time, with a pull request.'],
    ],
  }
}

export const sneakStory = (show: Show): Story => ({ acts: [sneakAct(show)], end: sneaky.end, world: quietWorld, rate: sneaky.rate, shows: [[0, 'developers'], [sneaky.reverts, 'cluster']] })
