import { Vector3 } from 'three'
import { approve, openPullRequest, release } from '../../platform/actions'
import { timing } from '../../platform/step'
import { tagOf } from '../../platform/world'
import type { Team } from '../screens'
import { ease, mix } from '../actor'
import { type bad, glad, good, throwing } from '../journey'
import { by, cheer, follower, free, highFive, home, relief, watch } from '../moves'
import { type Act, at, cut, near, type Shot, type Show, top, want, wide, quietWorld } from '../show'
import type { Story } from '../stories'
import { grasp, type releaseActs } from './release'

export type Throws = ReturnType<typeof releaseActs>
export const lock = new Vector3(0.7, 1.15, 0.45)

/** The big screen of a team, from over the heads */
const wall = (team: Team) => ({ ...near, blur: 10, band: 0.8, eye: at(team, 0, 2, 1.75).toArray(), look: at(team, 0, 1.98, -1.27).toArray(), fov: 40, focus: at(team, 0, 2, -1.27).toArray(), half: 1.32, screen: team })
/** What the camera shows in more than one story */
export const views = {
  /** The map of Kargo, with its two lanes */
  map: wall('release'),
  /** The search through the SBOMs */
  search: wall('security'),
  desk: { ...near, blur: 20, eye: [2.2, 1.3, 0.62], look: [2.6, 0.98, -1.7], fov: 39, focus: [2.6, 0.9, -1.3] },
  gate: { ...near, blur: 18, eye: [0.34, 1.52, 2.5], look: [0.92, 0.75, 0.2], fov: 37, focus: [1.1, 0.6, 0.35] },
  /** From the shelf to the hands of Release */
  pass: { ...near, blur: 20, eye: [1.72, 1.36, 0.0], look: [2.0, 1.05, -1.9], fov: 46, focus: [2.1, 1, -1.6] },
  staging: { ...near, blur: 12, eye: [0.1, 1.35, 4.3], look: [-0.25, 0.5, 1.6], fov: 34, focus: [-0.3, 0.45, 2] },
  prod: { ...near, blur: 12, eye: [1.0, 1.4, 4.7], look: [0.72, 0.5, 1.7], fov: 33, focus: [0.72, 0.45, 2] },
  dev: { ...near, blur: 12, eye: [-0.75, 1.3, 4.3], look: [-1.0, 0.5, 1.6], fov: 34, focus: [-1.05, 0.45, 2] },
  /** The board from the front, so that all three lines can be read */
  repo: { ...near, blur: 14, band: 0.6, eye: [1.95, 1.4, 4.9], look: [2.3, 0.92, 2.1], fov: 34, focus: [2.35, 1, 2.45], half: 0.62 },
  /** Operations, and the graphs behind them */
  graphs: { ...near, blur: 12, eye: [3.12, 2.3, 2.3], look: [4.86, 1.72, 0.24], fov: 43, focus: [4.9, 1.9, 0.2], half: 1.25, screen: 'operations' },
  /** The faces of Operations */
  faces: { ...near, eye: [3.02, 1.34, 2.44], look: [4.08, 1.02, 1.0], fov: 41, focus: [4.1, 1, 1.0], half: 0.95 },
} satisfies Record<string, Omit<Shot, 'at' | 'takes'>>

/** Kargo has the card for prod and asks. The story waits here for the visitor. `map` is how long the screen of Kargo is seen first. */
function askAct(show: Show, starts: number, asks: number, words: Act['words'], map: number): Act {
  const { ticket } = show.cargo
  const [kargo, mate] = show.room.actors.release
  const you = new Vector3(1.9, 1.5, 3.2)
  const button = at('release', 0, 0.68, 0.3)
  const caught = new Vector3()
  const long = asks - starts
  return {
    starts,
    cast: [[kargo, 0, long + glad + 0.1], [mate, 0, long + glad + 0.1]],
    script: [
      [0.2, () => want(kargo, { ...kargo.home, look: at('release', -0.56, 0.7, 0.2), brows: [0.5, 0] })],
      [0.5, () => want(kargo, { right: at('release', -0.2, 0.94, 0.28), look: () => ticket.position, smile: 0.5 })],
      [0.8, () => want(mate, { ...mate.home, look: () => ticket.position, brows: [0.6, 0] })],
      [long - 1.1, () => want(kargo, { look: you, brows: [0.9, -0.1], lean: 0.12 })],
      [long - 0.8, () => want(mate, { look: button, left: at('release', 0.2, 0.76, 0.32), lean: 0.16 })],
      [long - 0.3, () => want(mate, { look: you, smile: 0.8, brows: [1, 0], cock: 0.14 })],
      // The yes: the eyes go to the button, and then both are glad
      [long + 0.03, () => {
        for (const one of [kargo, mate]) want(one, { look: button, brows: [1.2, 0], lids: 1.35, mouth: [0.8, 1.6, 0] })
      }],
      [long + 0.26, () => cheer(mate)],
      [long + 0.34, () => want(kargo, { look: mate.head, smile: 1, brows: [1, 0.1], lids: 1, mouth: [1.2, 1.6, 0], rise: 0.07, lean: -0.05, left: by(kargo, -0.3, 0.72, 0.16) })],
    ],
    after(time) {
      ticket.position.copy(kargo.bone('handR').getWorldPosition(caught)).add(grasp)
      ticket.rotation.set(-0.12, -0.3, 0, 'YXZ')
      ticket.scale.setScalar(Math.max(ease(time, 0.5, 0.95) * show.cargo.ticketSize.value, 0.001))
    },
    reset() {},
    shots: [{ ...views.map, at: 0.1, takes: 1.1 }, { ...views.desk, at: map + 0.1, takes: 1.3 }],
    words: [...words, [long + 0.06, 'You approved it.']],
    sounds: [[long + 0.02, 'press'], [long + 0.3, 'label', 0.6]],
  }
}

/** The merge of the pull request is what writes the version into Git */
const merges = (show: Show, throws: Throws, asks: number): Act => {
  const act = throws(asks + glad, 'prod', [[1.1, 'The new version goes into Git.'], [throwing + 0.02, 'Argo CD starts the update.']])
  const [kargo, mate] = show.room.actors.release
  return { ...act, script: [[0.1, () => want(kargo, { left: null, rise: 0, mouth: [1, 1, 0] })], [0.4, () => want(mate, { ...mate.home, smile: 1 })], ...act.script, [throwing, () => approve(show.world)]] }
}

/** The first of four pods in prod: through the gate, and everybody watches */
export function canary(show: Show, times: typeof good | typeof bad): Pick<Act, 'script' | 'shots' | 'words' | 'sounds' | 'cast'> & { copy: ReturnType<typeof follower> } {
  const { actors } = show.room
  const [argo, second] = actors.operations
  const [, cosign] = actors.security
  const [kargo] = actors.release
  const [open, answers] = [times.admitted - times.inProd, times.answers - times.inProd]
  const copy = follower(show, 'prod')
  return {
    copy,
    cast: [[argo, 0, Infinity], [second, 0, Infinity], [cosign, 1, open + 2], [kargo, 2.4, Infinity]],
    script: [
      [0, copy.find],
      [0.3, () => want(argo, { ...argo.home, look: lock, lean: 0.14, seat: [-0.5, -0.3, -0.2], brows: [0.3, 0] })],
      [0.5, () => want(second, { ...second.home, look: lock, lean: 0.14, brows: [0.4, 0] })],
      [1, () => watch(cosign, copy.seen)],
      [2.4, () => watch(kargo, lock)],
      [open + 0.1, () => want(cosign, { ...cosign.home, look: lock, right: by(cosign, 0.27, 0.66, 0.1), smile: 1, brows: [0.9, 0] })],
      [open + 0.7, () => {
        watch(argo, copy.seen)
        want(kargo, { look: copy.seen })
      }],
      [open + 1, () => watch(second, copy.seen)],
      // The answers are on the big screen behind them
      [answers + 2.7, () => want(argo, { ...argo.home, seat: [-0.62, -0.2, 2.1], look: at('operations', -0.1, 1.95, -1.25), lean: 0.02, brows: [0.6, 0] })],
      [answers + 2.9, () => want(second, { ...second.home, seat: [0.62, -0.2, -2.1], look: at('operations', 0.1, 1.95, -1.25), lean: 0.02, brows: [0.6, 0] })],
    ],
    shots: [
      { ...views.gate, at: 0.4, takes: 1.6 },
      { ...views.prod, at: open + 0.2, takes: 1.2 },
      { ...views.graphs, at: answers + 3.2, takes: cut },
    ],
    words: [
      [0.1, 'Prod runs four pods. One is updated first.'],
      [open + 0.1, 'This careful first step is called a canary.'],
      [answers + 0.05, 'The new pod gets about a quarter of the requests.'],
    ],
    sounds: [[0.6, 'whoosh', 0.4], [open, 'pass'], [answers, 'shelf']],
  }
}

/** Developers push something, and it goes through all the steps up to the card. They are known by now, so they go by quickly. */
export function runAct(show: Show, times: Pick<typeof good, 'pushed' | 'building' | 'built' | 'signed' | 'tagged' | 'card'>, starts: number, push: () => void, words: Act['words'], late: Shot[]): Act {
  const { world, room, cargo } = show
  const { actors, trail } = room
  const [first, author] = actors.developers
  const [builder, thrower] = actors.build
  const [trivy, cosign] = actors.security
  const [kargo, mate] = actors.release
  const [pushed, building, built, signed, tagged, card] = [times.pushed, times.building, times.built, times.signed, times.tagged, times.card].map((time) => time - starts) as [number, number, number, number, number, number]
  /** The card leaves the shelf */
  const flies = card - 1.05
  const [desk, table] = [at('build', 0, top, 0.02), at('security', 0, top, 0.02)]
  const caught = new Vector3()
  const hop = (time: number, from: Vector3, to: Vector3, begins: number, lands: number, high: number) => {
    const share = Math.min(Math.max((time - begins) / (lands - begins), 0), 1)
    cargo.group.position.lerpVectors(from, to, share).y += share * (1 - share) * 4 * high
    return share
  }
  return {
    starts,
    cast: [[first, 0, 4], [author, 0, 4], [builder, 1.8, tagged], [thrower, 1.8, tagged], [trivy, 2.4, card], [cosign, 2.4, card], [kargo, flies - 0.2, card], [mate, flies, card]],
    script: [
      [0.2, () => want(first, { look: author.head, brows: [0.6, 0], smile: 0.6 })],
      [0.5, () => want(author, { look: first.head, nod: 0.12, smile: 0.8 })],
      [1, () => want(author, { look: at('developers', 0.56, 0.7, 0.2), nod: 0, right: at('developers', 0.62, 1.12, 0.05), rise: 0.05, brows: [0.8, 0] })],
      [pushed - 0.12, () => want(author, { grip: true, right: at('developers', 0.62, 0.66, 0.1), rise: -0.03, lean: 0.2, lids: 0.5 })],
      [pushed, () => {
        push()
        cargo.write(tagOf(world.runs.at(-1)!))
        author.jolt(0.3)
        show.shake(0.15)
        want(author, { ...author.home, look: at('build', 0, 1, 0), smile: 1 })
      }],
      [pushed + 0.3, () => {
        want(builder, { ...builder.home, look: desk, lean: 0.2, brows: [0.3, 0.2] })
        want(first, { ...first.home, look: at('build', 0, 1, 0), smile: 0.8 })
      }],
      [pushed + 0.5, () => want(thrower, { ...thrower.home, look: desk, lean: 0.2, brows: [0.3, 0.2] })],
      [building, () => {
        want(builder, { left: at('build', -0.36, 0.78, 0.06), right: at('build', -0.26, 0.86, 0.1) })
        want(thrower, { left: at('build', 0.26, 0.86, 0.1), right: at('build', 0.36, 0.78, 0.06) })
      }],
      [built - 0.6, () => want(trivy, { ...trivy.home, look: cargo.middle, brows: [0.7, 0] })],
      [built - 0.4, () => want(cosign, { ...cosign.home, look: cargo.middle, brows: [0.7, 0] })],
      [built, () => {
        want(thrower, { left: at('build', 0.5, 1.06, 0.2), right: at('build', 0.7, 1.08, 0.24), lean: 0.24, rise: 0.05, look: cargo.middle })
        want(builder, { ...builder.home, look: cargo.middle, smile: 0.8 })
      }],
      [built + 0.55, () => {
        cargo.squash.speed = 6
        show.shake(0.25)
        trivy.jolt(0.4)
        cosign.jolt(0.4)
        want(thrower, { ...thrower.home, smile: 1 })
        want(trivy, { right: at('security', -0.3, 0.86, 0.12), lean: 0.24, lids: 0.7 })
      }],
      [signed - 0.7, () => want(cosign, { left: at('security', 0.2, 1.16, 0.02), rise: 0.09, lean: 0.2 })],
      [signed - 0.1, () => want(cosign, { grip: true, left: at('security', 0.06, 0.93, 0.04), rise: 0, lean: 0.32, lids: 0.5 })],
      [signed, () => {
        cargo.squash.speed = 4
        show.shake(0.2)
      }],
      [signed + 0.3, () => {
        want(cosign, { ...cosign.home, look: cargo.middle, smile: 1 })
        want(trivy, { ...trivy.home, look: cargo.middle, smile: 0.8 })
      }],
      [tagged - 0.1, () => want(cosign, { right: at('security', 0.95, 0.95, 0), lean: 0.14 })],
      [flies, () => want(kargo, { ...kargo.home, look: () => cargo.ticket.position, brows: [0.9, 0], lids: 1.2 })],
      [flies + 0.2, () => {
        want(kargo, { right: at('release', -0.17, 1.06, 0.12), rise: 0.03, lean: 0.12 })
        want(mate, { ...mate.home, look: () => cargo.ticket.position, brows: [0.6, 0] })
      }],
      [tagged + 0.8, () => want(cosign, { ...cosign.home, smile: 0.8 })],
    ],
    before(time, delta) {
      cargo.group.visible = time > building
      cargo.group.scale.setScalar(Math.max(ease(time, building, building + 1), 0.001))
      const [thrownAt, lands, lifts, stands] = [built, built + 0.55, tagged + 0.02, tagged + 0.6]
      let turn = 0
      if (time < thrownAt) {
        cargo.group.position.copy(desk)
        turn = 0.3
      } else if (time < lifts) turn = 0.3 * (1 - hop(time, desk, table, thrownAt, lands, 0.62))
      else hop(time, table, free(), lifts, stands, 0.16)
      cargo.pose(turn, time > thrownAt && time < lands ? Math.sin(((time - thrownAt) / (lands - thrownAt)) * Math.PI) * -0.2 : 0)
      cargo.seal.scale.setScalar(Math.max(cargo.sealSize.step(time > signed ? 1 : 0, delta), 0.001))
      const named = Math.max(cargo.labelSize.step(time > tagged - 0.25 ? 1 : 0, delta), 0.001)
      for (const label of cargo.labels) label.scale.setScalar(named)
      cargo.ticketSize.step(time > flies ? 1 : 0, delta)
    },
    after(time) {
      const { lamp, inside, ticket, group } = cargo
      const stored = ease(time, tagged, tagged + 0.6)
      lamp.visible = time > building
      lamp.position.copy(group.position).add(new Vector3(0, mix(0.42, 0.1, stored), mix(-0.2, 0.62, stored)))
      lamp.intensity = ease(time, building, building + 1) * mix(2.4, 1.4, stored)
      inside.color.setScalar(1.75 + Math.sin(time * 2.2) * 0.1)
      trail.image.color.setScalar(mix(0.3, 1.35, ease(time, pushed, pushed + 0.5)) - 1.05 * ease(time, tagged, card))
      trail.version.color.setScalar(mix(0.3, 1.5, ease(time, tagged, tagged + 0.6)))
      const go = ease(time, flies + 0.05, card - 0.05)
      ticket.position.lerpVectors(free().add(new Vector3(0, 0.17, 0.3)), kargo.bone('handR').getWorldPosition(caught).add(grasp), go)
      ticket.position.y += Math.sin(go * Math.PI) * 0.45
      ticket.position.z += Math.sin(go * Math.PI) * 0.12
      ticket.rotation.set(-0.12, -0.3 * go + Math.sin(go * Math.PI) * 0.5, Math.sin(go * Math.PI * 2) * -0.3, 'YXZ')
      ticket.scale.setScalar(Math.max(cargo.ticketSize.value, 0.001))
    },
    reset: () => void cargo.group.scale.setScalar(1),
    shots: [
      { ...near, at: 0, takes: 1.3, eye: [-1.95, 1.55, 3.25], look: [-3.95, 1.0, 0.95], fov: 37, focus: [-3.95, 1, 1] },
      { ...near, blur: 14, at: pushed + 0.4, takes: 1.6, eye: [-1.1, 1.95, 2.5], look: [-1.4, 1.32, -2.2], fov: 47, focus: [-1.35, 1, -1.8] },
      ...late,
    ],
    words,
    sounds: [[pushed, 'press'], [building, 'typing', 0.7], [built, 'whoosh'], [built + 0.55, 'thud'], [signed, 'stamp'], [tagged + 0.5, 'shelf'], [flies, 'card']],
  }
}

const tagAct = (show: Show) => runAct(show, good, 0, () => release(show.world, 'backend'), [
  [0, 'It works in dev. Let’s release.'],
  [good.pushed, (world) => `Git tag ${world.runs.at(-1)?.ref ?? ''} starts the same steps again.`],
  [good.built, 'Now scanned and signed.'],
  [good.built + 1.25, 'This is a new build. The image in dev never goes to prod.'],
  // Only while the whole map is in the picture
  [good.tagged + 0.95, 'Merged code goes to dev. Releases take their own lane.'],
  [good.card - 0.95, 'Kargo gives staging the new version.'],
], [{ ...views.map, at: good.tagged - 0.35, takes: 1.3 }, { ...views.pass, at: good.card - 1, takes: 0.9 }])

/** The release runs in staging first. Only what ran there may go to prod. */
function stagingAct(show: Show): Act {
  const { actors } = show.room
  const [argo, second] = actors.operations
  const copy = follower(show, 'staging')
  const long = good.staged - good.synced
  return {
    starts: good.synced,
    cast: [[argo, 0, long + 2], [second, 0, long + 2]],
    script: [
      [0, copy.find],
      [0.3, () => watch(argo, copy.seen)],
      [0.5, () => watch(second, copy.seen)],
      [long + 0.2, () => want(argo, { ...argo.home, look: second.head, smile: 1, nod: 0.12 })],
      [long + 0.4, () => want(second, { ...second.home, look: argo.head, smile: 1 })],
      [long + 1.6, () => home([argo, second])],
    ],
    after: (time) => copy.move(time),
    reset: copy.reset,
    shots: [
      { ...views.gate, at: 0.1, takes: 1.3 },
      { ...views.staging, at: 2.6, takes: 1.1 },
    ],
    words: [[0.1, 'Kyverno checks the signature every time.'], [3.1, 'It has to work in staging before prod.']],
    sounds: [[0.6, 'whoosh', 0.4], [timing.admission / 2, 'pass'], [long, 'label']],
  }
}

/** One pod answers, everybody watches, and then the others follow */
function finaleAct(show: Show): Act {
  const { actors } = show.room
  const { copy, cast, script, shots, words, sounds = [] } = canary(show, good)
  const [argo, second] = actors.operations
  const [kargo, mate] = actors.release
  const [first, author] = actors.developers
  const [answers, tested, all] = [good.answers - good.inProd, good.tested - good.inProd, good.all - good.inProd]
  const field = new Vector3(0.72, 0.5, 2)
  return {
    starts: good.inProd,
    cast: [...cast, [mate, tested, Infinity], [first, tested, Infinity], [author, tested, Infinity], ...[...actors.build, ...actors.security].map((one): Act['cast'][number] => [one, all, Infinity])],
    script: [
      ...script,
      // Nobody dares to say it
      [answers + 5, () => want(argo, { ...argo.home, look: second.head, lean: 0.06, brows: [0.9, -0.5], mouth: [0.6, 0.6, 0], smile: -0.3 })],
      [answers + 5.3, () => want(second, { ...second.home, look: argo.head, lean: 0.06, brows: [1, -0.5], lids: 1.25, right: by(second, -0.04, 0.42, 0.34), smile: -0.2 })],
      [answers + 6.6, () => want(argo, { look: kargo.head })],
      [answers + 6.9, () => want(second, { look: kargo.head })],
      [tested + 1.2, () => relief(argo, second.head)],
      [tested + 1.4, () => relief(second, argo.head)],
      [tested + 2.5, () => want(argo, { ...argo.home, look: field, lean: 0.12, smile: 0.7 })],
      [tested + 2.7, () => want(second, { ...second.home, look: field, lean: 0.12, smile: 0.7 })],
      [tested + 0.6, () => {
        for (const one of [kargo, mate, first, author]) watch(one, field)
      }],
      [all, () => show.shake(0.12)],
      [all + 0.15, () => cheer(second)],
      [all + 0.35, () => cheer(kargo)],
      [all + 0.6, () => cheer(mate)],
      [all + 2.6, () => cheer(author)],
      [all + 2.8, () => cheer(first)],
      [all + 3, () => {
        for (const one of actors.build) cheer(one)
      }],
      [all + 3.25, () => {
        for (const one of actors.security) cheer(one)
      }],
      ...highFive(actors.operations, 'operations', all + 3),
      ...highFive(actors.release, 'release', all + 1.35),
      [all + 5, () => home([...actors.build, ...actors.security, ...actors.developers], 1)],
    ],
    after: (time) => copy.move(time, 1 - ease(time, tested, tested + 1)),
    reset: copy.reset,
    shots: [...shots, { ...views.faces, at: tested + 1.25, takes: cut }, { ...views.prod, at: tested + 2.7, takes: 1 }, { ...views.desk, half: 1, at: all + 0.15, takes: cut }, { ...wide, at: all + 2.7, takes: 1.7 }],
    sounds: [...sounds, [tested, 'found'], [all, 'label'], [all + 0.15, 'cheer'], [all + 1.83, 'clap', 0.7], [all + 3.48, 'clap']],
    words: [
      ...words,
      [answers + 3.25, 'Two checks watch: release-health and test-traffic.'],
      [answers + 5.4, (world) => `Errors in prod: ${Math.round(((world.traffic.at(-1)?.failed ?? 0) / (world.traffic.at(-1)?.requests ?? 1)) * 100)} %.`],
      [tested, 'Both pass, so the other pods follow.'],
      [tested + 3, 'One at a time, so users notice nothing.'],
      [all + 0.1, (world) => `${world.git.prod.backend} runs in prod, because you approved it.`],
    ],
  }
}

export const prodStory = (show: Show, throws: Throws): Story => ({
  acts: [
    tagAct(show), throws(good.card, 'staging', [[throwing + 0.02, 'Argo CD updates staging to match Git.']]), stagingAct(show),
    askAct(show, good.staged + 0.7, good.asks, [[0.1, 'Staging runs it. Prod has to wait.'], [2.7, (world) => `It needs your approval: pull request #${openPullRequest(world)?.pullRequest ?? ''}.`]], 2.6),
    merges(show, throws, good.asks), finaleAct(show),
  ],
  end: good.end, world: quietWorld, rate: good.rate, asks: good.asks,
  shows: [[0, 'developers'], [good.all + 2.7, 'cluster']],
})
