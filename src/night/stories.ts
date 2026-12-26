import type { World } from '../platform/world'
import { bugStory } from './acts/bug'
import { buildAct } from './acts/build'
import { handStory } from './acts/hand'
import { holeStory } from './acts/hole'
import { operationsAct } from './acts/operations'
import { prodStory } from './acts/prod'
import { releaseActs } from './acts/release'
import { securityAct } from './acts/security'
import { sneakStory } from './acts/sneak'
import * as journey from './journey'
import type { ExcerptName } from './page/excerpts'
import type { Place } from './places'
import { type Act, quietWorld, type Show } from './show'

export const storyIds = ['change', 'release', 'bug', 'unsigned', 'hole', 'hand'] as const
export type StoryId = (typeof storyIds)[number]
/** How the portal sorts them */
export const groups: [name: string, ids: StoryId[]][] = [['Ship', ['change', 'release', 'bug']], ['Protect', ['unsigned', 'hole']], ['Run', ['hand']]]
/** What a visitor can choose, and what they have seen after it */
export const offers: Record<StoryId, { title: string; before: string; after: string }> = {
  change: { title: 'Ship a change', before: 'Merge a small change and follow it into dev.', after: 'Your change runs in dev. Nobody had to deploy it.' },
  release: { title: 'Release to prod', before: 'Give a version to real users. You approve it.', after: 'Your release runs in prod, because you approved it.' },
  bug: { title: 'Release a bug', before: 'A mistake that only real users trigger.', after: 'The bad version reached one pod of four in prod, and the old one came back by itself.' },
  unsigned: { title: 'Skip the pipeline', before: 'Push an image by hand. Does it get in?', after: 'The image from outside never ran, and the old version never stopped.' },
  hole: { title: 'A new vulnerability', before: 'An invented bad package. Where does it run?', after: 'The bad package is gone from dev, staging and prod.' },
  hand: { title: 'A change by hand', before: 'Somebody goes around Git. Does it last?', after: 'Argo CD brought both pods back, because Git still says four.' },
}
/** Why it is like that, for those who ask. `at` is the moment in the story from which the question makes sense, and `rule` is the excerpt that shows it. */
export const whys: Record<StoryId, { at: number; says: string; rule: ExcerptName }> = {
  change: { at: journey.security + journey.beats.sign, says: 'One shared pipeline signs for every service, so one rule in the cluster is enough for all of them. It has no stored key: the signature carries the name of the pipeline.', rule: 'signature' },
  release: { at: journey.good.staged + 0.7, says: 'Prod takes its versions only from staging, so nothing gets there that did not run in staging first.', rule: 'sources' },
  bug: { at: journey.bad.failed, says: 'Only one pod was replaced, and the others never stopped. So going back is quick.', rule: 'canary' },
  unsigned: { at: journey.sneaky.refused, says: 'The rule asks who signed an image, not only whether it is signed. Anybody can sign, but only as themselves.', rule: 'admission' },
  hole: { at: journey.patched.found, says: 'The scan reports and never blocks, so people decide what to fix and when. The search here is an example: the real docs show how to read an SBOM, but no routine for it.', rule: 'scan' },
  hand: { at: journey.byHand.undone, says: 'Argo CD keeps what it manages as Git describes it. So a change made by hand does not last, and everything can be traced to a file.', rule: 'argocd' },
}

export interface Story {
  acts: Act[]
  end: number
  /** The platform as it is when the story begins */
  world(): World
  /** How fast platform time runs */
  rate(time: number): number
  /** From here on nothing goes on until the visitor approves */
  asks?: number
  /** What a phone shows from a moment on while others see the whole room */
  shows: [from: number, place: Place][]
}

export function createStories(show: Show): Record<StoryId, Story> {
  const throws = releaseActs(show)
  return {
    change: {
      acts: [buildAct(show), securityAct(show), throws(journey.release, 'dev', [[0.95, 'So Kargo writes it into Git.'], [journey.throwing + 0.02, 'Argo CD makes the cluster match Git.']]), operationsAct(show)],
      end: journey.end, world: quietWorld, rate: journey.rate,
      // First the joy of those who wrote it, and then where it runs
      shows: [[0, 'developers'], [journey.ready, 'developers'], [journey.ready + 3.6, 'cluster']],
    },
    release: prodStory(show, throws),
    bug: bugStory(show),
    unsigned: sneakStory(show),
    hole: holeStory(show),
    hand: handStory(show),
  }
}
