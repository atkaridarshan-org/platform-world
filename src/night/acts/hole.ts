import { Group, Vector3 } from 'three'
import { approve, fixParser, release, searchSboms } from '../../platform/actions'
import { badParser, tagOf } from '../../platform/world'
import { ease } from '../actor'
import { patched } from '../journey'
import { by, cheer, highFive, home, watch } from '../moves'
import { card } from '../screens'
import { type Act, at, near, quietWorld, type Show, want, wide } from '../show'
import type { Story } from '../stories'
import { runAct, views } from './prod'

const sec = (x: number, y: number, z: number) => at('security', x, y, z)
const dev = (x: number, y: number, z: number) => at('developers', x, y, z)

/** Bad news about a package. Security ask the SBOMs where it runs, and a person decides what happens. */
function newsAct(show: Show): Act {
  const { world, room } = show
  const { actors } = room
  const [trivy, cosign] = actors.security
  const [first, author] = actors.developers
  const { searches, found, decides, pushed } = patched
  const news = new Group()
  const page = card(['NEWS', `tiny-parser ${badParser}`, 'has a security hole', '(invented example)'], 0.52, 0.34, { stripe: '#ff3f58' })
  news.add(page)
  room.scene.add(news)
  const paper = () => news.position
  const wall = sec(0, 2, -1.25)
  return {
    starts: 0,
    cast: [[trivy, 0, Infinity], [cosign, 0, Infinity], [first, decides - 0.6, Infinity], [author, decides - 0.6, Infinity]],
    script: [
      [0.35, () => want(cosign, { look: paper, brows: [0.9, 0], lids: 1.2 })],
      [0.6, () => want(trivy, { look: paper, brows: [0.6, 0] })],
      [1.3, () => {
        cosign.jolt(0.5)
        want(cosign, { left: sec(0.34, 0.98, 0.16), lean: 0.2, brows: [1.1, -0.4], lids: 1.35, mouth: [0.7, 1.9, 0], smile: -0.5 })
      }],
      [1.7, () => want(trivy, { lean: 0.22, brows: [0.9, -0.4], lids: 1.3, mouth: [0.7, 1.2, 0], smile: -0.4 })],
      [2.7, () => want(trivy, { look: cosign.head })],
      [2.9, () => want(cosign, { look: trivy.head, left: null })],
      // Not a guess: they ask the lists
      [searches - 0.5, () => want(cosign, { look: sec(0.6, 0.68, 0.14), lean: 0.2, brows: [-0.3, 0.3], mouth: [1, 1, 0], lids: 1, smile: 0 })],
      [searches, () => {
        searchSboms(world)
        cosign.jolt(0.15)
      }],
      [searches + 0.5, () => want(trivy, { ...trivy.home, seat: [-0.62, -0.2, 2.2], look: wall, brows: [0.6, 0] })],
      [searches + 0.8, () => want(cosign, { ...cosign.home, seat: [0.62, -0.2, -2.2], look: wall, brows: [0.6, 0] })],
      [found + 0.4, () => {
        trivy.jolt(0.4)
        want(trivy, { left: by(trivy, -0.29, 0.6, 0.12), brows: [1.1, -0.5], lids: 1.3 })
      }],
      [decides - 0.7, () => want(trivy, { ...trivy.home, look: cosign.head, brows: [0.3, -0.3] })],
      [decides - 0.5, () => want(cosign, { ...cosign.home, look: trivy.head, brows: [0.2, 0.2] })],
      [decides + 0.4, () => want(cosign, { nod: 0.16 })],
      [decides + 0.9, () => want(cosign, { nod: 0, look: dev(0, 1, 0), left: sec(0.1, 1.08, 0.34), lean: 0.2, mouth: [1, 1.6, 0] })],
      [decides + 1.3, () => want(first, { ...first.home, look: cosign.head, brows: [0.8, 0], lids: 1.2 })],
      [decides + 1.6, () => want(author, { ...author.home, look: cosign.head, brows: [0.7, 0] })],
      [decides + 2.4, () => want(first, { nod: 0.14, smile: 0.5 })],
      [pushed - 0.9, () => home([trivy, cosign], 0.2)],
    ],
    after(time) {
      const away = ease(time, searches - 0.2, searches + 0.4)
      const size = ease(time, 0.1, 0.55) * (1 - away)
      news.visible = size > 0.01
      news.scale.setScalar(Math.max(size * (1 + Math.max(0, 1 - Math.abs(time - 0.6) / 0.2) * 0.08), 0.001))
      news.position.copy(sec(0, 1.1 + (1 - ease(time, 0.1, 0.9)) * 0.7, 0.12))
      news.rotation.set(-0.08, 0, Math.sin(time * 1.6) * 0.02)
    },
    reset: () => void (news.visible = false),
    shots: [
      { ...near, at: 0, takes: 1.1, eye: [0.02, 1.32, 0.05], look: [0, 1.06, -2.3], fov: 41, focus: [0, 1.05, -2.0], half: 0.95 },
      { ...views.search, at: searches + 0.3, takes: 1.1 },
      { ...near, at: decides - 0.15, takes: 1, eye: [0.02, 1.32, -0.05], look: [0, 1.0, -2.3], fov: 40, focus: [0, 1, -2.2], half: 0.95 },
      { ...near, at: decides + 2.25, takes: 1, eye: [-1.95, 1.55, 3.25], look: [-3.95, 1.0, 0.95], fov: 37, focus: [-3.95, 1, 1] },
    ],
    sounds: [[0.2, 'whoosh', 0.6], [1.1, 'alarm', 0.4], [searches - 0.3, 'typing'], [found, 'found'], [found + 0.13, 'found'], [found + 0.26, 'found']],
    words: [
      [0, 'News: a package called tiny-parser has a security hole.'],
      [searches - 0.4, 'Security: “Do we run it? The SBOMs know.”', trivy],
      [found, '“Found: the backend, in dev, staging and prod.”', trivy],
      [decides, 'Nothing stops by itself. A person decides.'],
    ],
  }
}

/** The screen of Kargo shows the fix on its way: a build for dev, and then a release for staging and prod */
function mapAct(show: Show): Act {
  const { world, room, cargo } = show
  const { actors, trail } = room
  const [, author] = actors.developers
  const [kargo, mate] = actors.release
  const [fixed, releases, waits, approved] = [patched.fixed, patched.releases, patched.waits, patched.approved].map((time) => time - patched.card) as [number, number, number, number]
  return {
    starts: patched.card,
    cast: [[author, releases, releases + 2], [kargo, 0, approved + 1], [mate, 0, approved + 1]],
    script: [
      [0.2, () => {
        for (const [one, side] of [[kargo, -1], [mate, 1]] as const) want(one, { ...one.home, seat: [side * 0.62, -0.2, side * -2.2], look: at('release', side * 0.3, 1.9, -1.25), brows: [0.6, 0] })
      }],
      [releases, () => {
        release(world, 'backend', { fix: true })
        cargo.write(tagOf(world.runs.at(-1)!))
        author.jolt(0.3)
      }],
      [approved, () => approve(world)],
      [approved + 0.2, () => home([kargo, mate], 0.8)],
    ],
    after(time) {
      cargo.lamp.intensity *= 0.98
      cargo.ticket.scale.setScalar(Math.max(1 - ease(time, 0, 0.4), 0.001))
      trail.version.color.setScalar(0.6)
    },
    reset() {},
    shots: [],
    words: [
      [fixed, 'Dev has the fix. Now a release for prod.'],
      [releases + 3, 'A fix raises the last number: 1.2.1.'],
      [approved + 0.05, 'Staging works, so you approved it for prod.'],
    ],
    sounds: [[fixed, 'label', 0.7], [releases, 'press'], [waits, 'label', 0.7], [approved, 'press']],
  }
}

/** Prod changes pod by pod, and Security ask the same question again */
function cleanAct(show: Show): Act {
  const { actors } = show.room
  const [trivy, cosign] = actors.security
  const [first, author] = actors.developers
  const [argo, second] = actors.operations
  const field = new Vector3(0.72, 0.5, 2)
  const starts = patched.approved + 0.3
  const clean = patched.clean - starts
  return {
    starts,
    cast: [[argo, 0, Infinity], [second, 0, Infinity], [trivy, 1, Infinity], [cosign, 1, Infinity], [first, clean, Infinity], [author, clean, Infinity]],
    script: [
      [0.2, () => watch(argo, field)],
      [0.4, () => watch(second, field)],
      [1, () => watch(trivy, field)],
      [1.2, () => watch(cosign, field)],
      [4.6, () => want(trivy, { ...trivy.home, seat: [-0.62, -0.2, 2.2], look: sec(0, 2, -1.25), brows: [0.6, 0] })],
      [4.8, () => want(cosign, { ...cosign.home, seat: [0.62, -0.2, -2.2], look: sec(0, 2, -1.25), brows: [0.6, 0] })],
      ...highFive(actors.security, 'security', clean + 1),
      [clean + 1.4, () => cheer(author)],
      [clean + 1.6, () => cheer(first)],
      [clean + 1.9, () => cheer(second)],
      [clean + 3.6, () => home(Object.values(actors).flat())],
    ],
    after() {
      show.cargo.lamp.intensity *= 0.98
      show.room.trail.version.color.setScalar(0.3)
    },
    reset() {},
    shots: [{ ...views.prod, at: 1.3, takes: 1.1 }, { ...views.search, at: 5.4, takes: 1.3 }, { ...wide, at: clean + 2, takes: 1.6 }],
    words: [[2.5, 'Prod gets the fix pod by pod, with the same checks.'], [clean, 'Checked again: the bad version is gone.']],
    sounds: [[0.5, 'whoosh', 0.4], [clean, 'label'], [clean + 1.4, 'cheer'], [clean + 1.48, 'clap']],
  }
}

export const holeStory = (show: Show): Story => ({
  acts: [
    newsAct(show),
    runAct(show, patched, patched.pushed - 1.8, () => fixParser(show.world), [
      [0.2, 'The developers update the package and merge.'],
      [2.5, 'Same pipeline: build, scan, sign.'],
      [patched.tagged - patched.pushed + 1.9, 'Kargo brings it to dev.'],
    ], [{ ...views.map, at: patched.tagged - patched.pushed + 1.7, takes: 1.2 }]),
    mapAct(show), cleanAct(show),
  ],
  end: patched.end, world: quietWorld, rate: patched.rate,
  shows: [[0, 'security'], [patched.clean + 2, 'cluster']],
})
