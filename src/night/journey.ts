import { timing } from '../platform/step'
import { pipeline, stepNamed } from '../platform/world'

/**
 * When everything happens on the way of a change, in seconds after the visitor sends it.
 * The platform decides that. The scene only chooses when the merge happens, and how fast platform time runs while Kargo has the card.
 */
const passed = (from: number, to: number) => pipeline.slice(from, to).reduce((sum, { seconds }) => sum + seconds, 0)
const trivy = stepNamed('Trivy')

/** Seconds before the scan at which Build throws the container */
const lead = 1.6
export const merged = 3.6
/** Build starts to build the image, and has it */
export const building = merged + passed(0, stepNamed('Build and push'))
export const built = merged + passed(0, trivy)

/** Security: its scene counts from here, and `beats` are seconds in that scene */
export const security = built - lead
const starts = (name: string) => lead + passed(trivy, stepNamed(name))
export const beats = { land: lead, found: starts('Upload scan'), list: starts('Generate SBOM'), sign: starts('Sign image'), attach: starts('Attach SBOM'), tag: starts('Tag image') } as const

/** Kargo may find the version from here on */
export const tagged = built + passed(trivy, pipeline.length)
/** Release has the card, and does something with it */
export const release = security + beats.tag + 5.9
/** The card is in the GitOps repo */
export const written = release + 2.9
/** Argo CD tells the cluster, and a pod waits at the gate */
export const synced = written + timing.sync
/** Kyverno lets it in, and the cluster fetches the image */
export const admitted = synced + timing.admission
export const pulled = admitted + timing.pulling
/** The new version answers in dev */
export const ready = pulled + timing.starting
export const end = ready + 5

/** How fast platform time runs. Kargo is faster than a hand with a card, so it waits for the hand. */
export const rate = (time: number) => (time >= tagged && time < written ? (timing.update + 0.05) / (written - tagged) : 1)

/** The other stories. Each says when something happens, and how fast platform time runs until then. */
const podStart = timing.admission + timing.pulling + timing.starting
/** Seconds from the hand that throws the card until it stands in the repo, as in `releaseAct` */
export const throwing = written - release
/** Release is glad about the approval before the card flies */
export const glad = 0.95
type Pace = [from: number, to: number, seconds: number][]
/** Fits seconds of the platform into seconds of the story */
const pace = (parts: Pace) => (time: number) => {
  const part = parts.find(([from, to]) => time >= from && time < to)
  return part ? part[2] / (part[1] - part[0]) : 1
}
/** Prod, from the approval on: into Git, through the gate, and one pod answers */
const toProd = (asks: number) => {
  const merges = asks + glad + throwing
  const synced = merges + timing.sync
  return { asks, merges, inProd: synced, admitted: synced + timing.admission / 1.9, answers: synced + podStart / 1.9 }
}

/** A release that works: the known steps go by quickly, and the time belongs to prod */
export const good = (() => {
  const pushed = 1.8
  const run = passed(0, pipeline.length)
  const after = (step: number) => pushed + passed(0, step) / 4
  const tagged = after(pipeline.length)
  // First the two lanes on the screen of Kargo
  const card = tagged + 5.6
  const written = card + throwing
  const synced = written + timing.sync
  const staged = synced + podStart / 2
  const prod = toProd(staged + 5.2)
  const tested = prod.answers + 7.6
  const all = tested + 7
  return {
    pushed, building: after(stepNamed('Build and push')), built: after(trivy), signed: after(stepNamed('Attach SBOM')), tagged, card, written, synced, staged, ...prod, tested, all, end: all + 6,
    rate: pace([[pushed, tagged, run], [tagged, written, timing.update + 0.1], [synced, staged, podStart], [staged, staged + 2.2, timing.update + 0.4], [prod.inProd, prod.answers, podStart], [prod.answers, tested, timing.analysis], [tested, all, podStart * 3 + 1.5]]),
  }
})()

/** A release with a mistake that no check can see. It is approved, and the first pod of prod gets it. */
export const bad = (() => {
  const prod = { inProd: 0, admitted: timing.admission / 2, answers: podStart / 2 }
  const failed = prod.answers + 8.6
  const back = failed + 6.6
  const reverts = back + 6.8
  return { ...prod, failed, back, reverts, end: reverts + 5.4, rate: pace([[prod.inProd, prod.answers, podStart], [prod.answers, failed, timing.analysis * 0.75 + 0.1], [failed, back, podStart + 0.3]]) }
})()

/** Around the pipeline: an image without a signature */
export const sneaky = (() => {
  const shelved = 4.1
  const written = 6.4
  const synced = written + timing.sync
  const refused = synced + timing.admission
  // The cluster tries it again by itself. Before that, somebody signs it.
  const signs = refused + 4.6
  const again = refused + 6.8
  const refusedAgain = again + timing.admission
  const reverts = refusedAgain + 5.2
  return { thrown: 2.5, shelved, card: 4.75, written, synced, refused, signs, again, refusedAgain, reverts, end: reverts + 5, rate: pace([[refused, again, timing.retry + 0.1]]) }
})()

/** Somebody changes the number of pods by hand, and Argo CD undoes it */
export const byHand = (() => {
  const [typed, undone] = [7.4, 16]
  const back = undone + podStart / 2.4
  return { typed, undone, back, git: back + 3.6, end: back + 14, rate: pace([[typed, undone, timing.selfHeal + 0.05], [undone, back, podStart + 0.2]]) }
})()

/** A hole in a package that everybody uses. The fix takes the normal way, which is known by now: once through the steps, and then over the map of Kargo. */
export const patched = (() => {
  const [searches, found, decides, pushed] = [3.9, 8.2, 11, 15]
  const run = passed(0, pipeline.length)
  const after = (step: number) => pushed + passed(0, step) / 7
  const tagged = after(pipeline.length)
  const card = tagged + 1.4
  const fixed = tagged + 3.2
  const releases = fixed + 0.6
  const waits = releases + 5
  const approved = waits + 0.8
  const clean = approved + 8.6
  return {
    searches, found, decides, pushed, building: after(stepNamed('Build and push')), built: after(trivy), signed: after(stepNamed('Attach SBOM')), tagged, card, fixed, releases, waits, approved, clean, end: clean + 4.4,
    rate: pace([
      [pushed, tagged, run], [tagged, fixed, timing.update + timing.sync + podStart + 0.4],
      [releases, waits, run + timing.notice + timing.update * 2 + timing.sync + podStart + 1],
      [approved, clean - 1.5, timing.sync + podStart * 4 + timing.analysis + 3],
    ]),
  }
})()
