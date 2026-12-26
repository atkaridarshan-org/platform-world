import { Vector3 } from 'three'
import { scaleByHand } from '../../platform/actions'
import { byHand } from '../journey'
import { ashamed, home, relief, watch } from '../moves'
import { type Act, at, cut, quietWorld, type Show, top, want, wide } from '../show'
import type { Story } from '../stories'
import { views } from './prod'

/** Somebody takes a short cut past Git. Argo CD notices, and nobody has to do anything. */
function handAct(show: Show): Act {
  const { world, room } = show
  const { actors } = room
  const [argo, second] = actors.operations
  const [kargo, mate] = actors.release
  const { typed, undone, back, git, end } = byHand
  const ops = (x: number, y: number, z: number) => at('operations', x, y, z)
  const screen = ops(0, 1.95, -1.25)
  const field = new Vector3(0.72, 0.5, 2)
  const plan = room.plan.stand.localToWorld(room.plan.slot(2))
  return {
    starts: 0,
    cast: [[argo, 0, Infinity], [second, 0, Infinity], [kargo, undone, git + 6], [mate, undone, git + 6]],
    script: [
      [0.4, () => want(argo, { ...argo.home, look: plan, lean: 0.1 })],
      // One looks around, and then the fingers are quick
      [3.4, () => want(second, { ...second.home, look: argo.head, brows: [0.4, 0.1], lids: 0.85 })],
      [4.4, () => want(second, { ...second.home, look: ops(0.56, 0.72, 0.18), lean: 0.24, brows: [-0.2, 0.3], smile: 0.5 })],
      [5, () => want(argo, { ...argo.home, look: ops(-0.56, 0.72, 0.18) })],
      [typed - 0.5, () => want(second, { right: ops(0.68, 1.1, 0.1), rise: 0.05 })],
      [typed - 0.1, () => want(second, { grip: true, right: ops(0.68, top + 0.09, 0.14), rise: -0.02, lean: 0.3 })],
      [typed, () => {
        scaleByHand(world, 'prod', 'backend', 2)
        second.jolt(0.25)
        show.shake(0.12)
      }],
      [typed + 0.6, () => want(second, { ...second.home, look: field, smile: 0.9, brows: [0.5, 0] })],
      [typed + 1, () => watch(argo, field)],
      // Argo CD says it on the big screen behind them
      [typed + 4.4, () => want(argo, { ...argo.home, seat: [-0.62, -0.2, 2.1], look: screen, lean: 0.02, brows: [0.7, 0] })],
      [typed + 4.8, () => want(second, { ...second.home, seat: [0.62, -0.2, -2.1], look: screen, lean: 0.02, brows: [1, -0.4], lids: 1.3, smile: -0.2 })],
      [undone + 0.3, () => {
        for (const one of [argo, second, kargo, mate]) watch(one, field)
      }],
      [back + 0.3, () => relief(argo, second.head)],
      [back + 0.6, () => ashamed(second)],
      [back + 2.4, () => want(argo, { ...argo.home, look: second.head, right: ops(0.2, 0.98, -0.1), lean: 0.1, tilt: -0.14, smile: 0.8 })],
      [git + 0.4, () => want(argo, { ...argo.home, look: plan, right: ops(-0.3, 1.1, 0.3), smile: 0.6, brows: [0.5, 0] })],
      [git + 1.2, () => want(second, { ...second.home, look: plan, brows: [0.6, 0], nod: 0.12, smile: 0.4 })],
      [git + 5, () => want(second, { ...second.home, look: argo.head, smile: 1, brows: [0.6, 0] })],
      [git + 5.3, () => home([argo, kargo, mate], 0.9)],
      [end - 1, () => home([second], 0.8)],
    ],
    reset() {},
    shots: [
      { ...views.repo, at: 0.1, takes: 1.4 },
      { ...views.faces, at: 3.5, takes: 1.2 },
      { ...views.prod, at: typed + 0.4, takes: cut },
      { ...views.graphs, at: typed + 4.6, takes: cut },
      { ...views.gate, at: undone + 0.1, takes: cut },
      { ...views.prod, at: undone + 1.6, takes: 1.1 },
      { ...views.faces, at: back + 0.6, takes: cut },
      { ...views.repo, at: git, takes: 1.1 },
      { ...wide, at: git + 5.4, takes: 1.7 },
    ],
    sounds: [[typed - 2.4, 'typing', 0.7], [typed, 'press'], [typed + 1, 'whoosh', 0.5], [undone, 'pass'], [back, 'label'], [git + 5, 'clap', 0.5]],
    words: [
      [0.3, 'Git says: four pods in prod.'],
      [3.7, 'Somebody in Operations sets it to two, by hand.'],
      [typed + 1, 'Two pods stop.'],
      [typed + 4.7, 'Argo CD sees that the cluster differs from Git.'],
      [undone + 0.1, 'It brings both pods back.'],
      [git - 0.2, 'Operations: “Want two? Change it in Git.”', argo],
      [git + 4, 'Then everybody sees who did it, and can undo it.'],
    ],
  }
}

export const handStory = (show: Show): Story => ({
  acts: [handAct(show)],
  end: byHand.end, world: quietWorld, rate: byHand.rate,
  shows: [[0, 'operations'], [byHand.git + 5.4, 'cluster']],
})
