import { Vector3 } from 'three'
import { approve, openPullRequest, release, revert } from '../../platform/actions'
import { step } from '../../platform/step'
import { ease } from '../actor'
import { bad } from '../journey'
import { ashamed, cheer, free, home, panic, relief, watch } from '../moves'
import { type Act, at, cut, near, quietWorld, type Show, want, wide } from '../show'
import type { Story } from '../stories'
import { canary, lock, views } from './prod'

/** 1.3.0 has a mistake. It passed every check, and the first pod of prod is about to get it. */
function trickyWorld() {
  const world = quietWorld()
  release(world, 'backend', { faulty: true })
  while (!openPullRequest(world)) step(world, 0.05)
  approve(world)
  while (!world.pods.some(({ environment, phase }) => environment === 'prod' && phase === 'admission')) step(world, 0.05)
  return world
}

function failAct(show: Show): Act {
  const { world, room, cargo } = show
  const { actors } = room
  const { copy, cast, script, sounds = [] } = canary(show, bad)
  const [argo, second] = actors.operations
  const [kargo, mate] = actors.release
  const [first, author] = actors.developers
  const [answers, failed, back, reverts] = [bad.answers, bad.failed, bad.back, bad.reverts].map((time) => time - bad.inProd) as [number, number, number, number]
  const screen = at('operations', 0, 1.95, -1.25)
  const field = new Vector3(0.72, 0.5, 2)
  const failing = () => {
    const last = world.traffic.at(-1)
    return last?.requests ? Math.round((last.failed / last.requests) * 100) : 0
  }
  return {
    starts: bad.inProd,
    cast: [...cast, [mate, answers + 1, Infinity], [first, answers + 1.6, Infinity], [author, answers + 1.6, Infinity], ...[...actors.build, ...actors.security].map((one): Act['cast'][number] => [one, answers + 2, Infinity])],
    script: [
      [0, () => {
        cargo.write(world.git.prod.backend)
        cargo.group.visible = true
        cargo.group.position.copy(free())
        cargo.labelSize.value = cargo.sealSize.value = 1
        for (const one of [cargo.seal, ...cargo.labels]) one.scale.setScalar(1)
        cargo.lamp.visible = true
        cargo.lamp.position.copy(free()).add(new Vector3(0, 0.1, 0.62))
        cargo.lamp.intensity = 1.4
        cargo.inside.color.setScalar(1.75)
        cargo.pose(0, 0)
      }],
      ...script,
      [answers + 3.2, () => panic(argo, screen)],
      [answers + 3.5, () => panic(second, screen)],
      [answers + 4.8, () => want(argo, { look: second.head })],
      [answers + 5.1, () => want(second, { look: argo.head })],
      [answers + 4, () => panic(kargo, field)],
      [answers + 4.2, () => watch(mate, kargo.head)],
      [answers + 4.3, () => {
        for (const one of [...actors.build, ...actors.security]) watch(one, at('operations', 0, 1.6, 0))
      }],
      // Whose release is it?
      [answers + 4.7, () => want(first, { ...first.home, look: author.head, brows: [1.2, 0], lids: 1.3, mouth: [0.7, 1.8, 0] })],
      [answers + 5.2, () => panic(author, at('operations', 0, 1.6, 0))],
      [answers + 6.8, () => want(second, { ...second.home, look: field, lean: 0.2, brows: [0.9, -0.5], lids: 1.3 })],
      // Nobody presses anything. The test stops by itself, and the errors end when the old version is back.
      [failed + 0.2, () => watch(second, lock)],
      [failed + 0.6, () => watch(argo, lock)],
      [failed + 0.9, () => watch(kargo, lock)],
      [failed + 1.4, () => ashamed(author)],
      [back + 1.5, () => relief(second, argo.head)],
      [back + 1.75, () => relief(argo, second.head)],
      [back + 1.9, () => relief(kargo, mate.head)],
      [back + 1.1, () => home([mate, ...actors.build, ...actors.security], 0.4)],
      [back + 1.4, () => want(first, { ...first.home, look: author.head, left: null, right: at('developers', 0.2, 0.98, -0.12), lean: 0.1, tilt: -0.14, smile: 0.7 })],
      // The last job belongs to a person: Git has to say the truth again
      [reverts - 1.2, () => want(author, { ...author.home, look: first.head, brows: [0.3, -0.3], smile: 0.4 })],
      [reverts - 0.5, () => want(author, { look: at('developers', 0.56, 0.7, 0.2), right: at('developers', 0.62, 1.0, 0.05), rise: 0.03 })],
      [reverts - 0.1, () => want(author, { grip: true, right: at('developers', 0.62, 0.66, 0.1), rise: -0.02 })],
      [reverts, () => {
        revert(world, 'prod', 'backend')
        author.jolt(0.25)
        show.shake(0.12)
      }],
      [reverts + 0.4, () => want(author, { ...author.home, look: room.plan.stand.localToWorld(room.plan.slot(2)), smile: 0.8 })],
      [reverts + 0.7, () => want(first, { ...first.home, look: author.head, smile: 1 })],
      [reverts + 2.4, () => cheer(second)],
      [reverts + 2.7, () => cheer(first)],
      [reverts + 4, () => home(Object.values(actors).flat(), 0.8)],
    ],
    after: (time) => copy.move(time, 1 - ease(time, failed, failed + 0.6)),
    reset: copy.reset,
    shots: [
      { ...views.prod, at: 0, takes: 1.2 },
      { ...views.graphs, at: answers + 3.2, takes: cut },
      { ...views.faces, at: answers + 5, takes: 0.8 },
      { ...near, at: answers + 6.8, takes: cut, eye: [-1.95, 1.45, 3.1], look: [-3.85, 1.0, 1.0], fov: 37, focus: [-3.9, 1, 1], half: 0.95 },
      { ...views.prod, at: failed + 0.15, takes: cut },
      { ...views.gate, at: failed + 2.1, takes: 1 },
      { ...views.prod, at: failed + 4, takes: 1.2 },
      { ...views.graphs, at: back + 1.3, takes: cut },
      { ...views.repo, at: back + 3.9, takes: 1.1 },
      { ...wide, at: reverts + 2, takes: 1.7 },
    ],
    sounds: [...sounds, [answers + 3.2, 'alarm'], [failed, 'whoosh', 0.7], [back + 1.2, 'label'], [reverts, 'press'], [reverts + 2.4, 'cheer', 0.6]],
    words: [
      [0.1, 'You approved 1.3.0. It passed every check.'],
      [2.7, 'One pod of four gets it first.'],
      [answers + 0.05, 'The new pod gets about a quarter of the requests.'],
      [answers + 3.25, 'release-health sees failures.'],
      [answers + 4.7, () => `Operations: “${failing()} % errors!”`, argo],
      [answers + 6.3, 'Scans find known problems, not new bugs.'],
      [failed + 0.05, 'The check fails, so the old version comes back.'],
      [failed + 3, 'Nobody has to press a button for that.'],
      [back + 1.3, () => `Operations: “${failing()} % errors. Breathe.”`, argo],
      [back + 3.9, 'But Git still asks for the bad version.'],
      [reverts, 'So somebody changes Git back too.'],
      [reverts + 2.4, 'In prod, only one pod of four had the bug.'],
    ],
  }
}

export const bugStory = (show: Show): Story => ({
  acts: [failAct(show)],
  end: bad.end, world: trickyWorld, rate: bad.rate,
  shows: [[0, 'operations'], [bad.reverts, 'cluster']],
})
