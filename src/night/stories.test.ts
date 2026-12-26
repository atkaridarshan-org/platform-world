import { expect, it, vi } from 'vitest'
import { affected, openPullRequest, stuck } from '../platform/actions'
import { linesShown, observed, requestOf } from '../platform/logs'
import { isTested } from '../platform/step'
import { bad, byHand, good, patched, sneaky } from './journey'
import { createStage } from './stage'
import { type StoryId, storyIds } from './stories'

// Pictures need a browser, and this is only about what happens when
const pen = new Proxy({}, { get: (_, name) => () => (name === 'measureText' ? { width: 100 } : { addColorStop() {} }), set: () => true })
vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => pen }) })

const stage = createStage()
const { world } = stage
function begin(id: StoryId) {
  stage.begin(id)
  return (until: number) => {
    while (stage.time()! < until && !stage.asked()) stage.advance(1 / 60)
  }
}
const inProd = () => world.pods.filter(({ environment, service, phase }) => environment === 'prod' && service === 'backend' && phase === 'ready').map(({ version }) => version).sort()
const failing = () => world.traffic.at(-1)!.failed

it('releases to prod only after the approval, first to one pod and then to all', () => {
  const go = begin('release')
  go(good.staged + 0.3)
  expect(world.apps.staging.backend.stable).toBe('1.3.0')
  go(good.end)
  expect(stage.time()).toBeCloseTo(good.asks, 1)
  // However long the visitor takes
  stage.advance(30)
  expect(stage.time()).toBeCloseTo(good.asks, 1)
  expect(world.git.prod.backend).toBe('1.2.0')
  stage.agree()
  go(good.merges - 0.1)
  expect(world.git.prod.backend).toBe('1.2.0')
  go(good.merges + 0.1)
  expect(world.git.prod.backend).toBe('1.3.0')
  go(good.answers + 0.6)
  expect(inProd()).toEqual(['1.2.0', '1.2.0', '1.2.0', '1.3.0'])
  go(good.tested - 0.3)
  expect(isTested(world.apps.prod.backend)).toBe(true)
  go(good.tested + 0.3)
  expect(isTested(world.apps.prod.backend)).toBe(false)
  go(good.all)
  expect(inProd()).toEqual(Array(4).fill('1.3.0'))
  expect(failing()).toBe(0)
})

it('stops a bad release at one pod, and brings the old version back', () => {
  const go = begin('bug')
  // Approved before the story begins, so nobody is asked again
  expect([stage.asks(), world.git.prod.backend]).toEqual([undefined, '1.3.0'])
  expect(inProd()).toEqual(Array(4).fill('1.2.0'))
  go(bad.answers + 0.9)
  expect(failing()).toBeGreaterThan(2)
  go(bad.failed - 0.3)
  expect(world.apps.prod.backend.aborted).toBe(null)
  go(bad.failed + 0.1)
  expect(world.apps.prod.backend.aborted).toBe('1.3.0')
  go(bad.back + 0.6)
  expect(failing()).toBe(0)
  expect(inProd()).toEqual(Array(4).fill('1.2.0'))
  expect(stuck(world)).toHaveLength(1)
  go(bad.end)
  expect(stuck(world)).toHaveLength(0)
  expect(world.git.prod.backend).toBe('1.2.0')
})

it('keeps an unsigned image out, and the old version runs on', () => {
  const go = begin('unsigned')
  const old = world.apps.dev.backend.stable
  go(sneaky.refused - 0.2)
  expect(world.apps.dev.backend.refused).toBe(null)
  go(sneaky.refused + 0.2)
  expect(world.apps.dev.backend.refused).toBe('hotfix')
  // Then it gets a signature, but not the one of the pipeline
  const signer = () => world.images.find(({ tag }) => tag === 'hotfix')!.signedBy
  expect(signer()).toBe(null)
  const pods = () => world.pods.filter(({ version }) => version === 'hotfix').map(({ phase }) => phase)
  go(sneaky.again + 0.2)
  expect([signer(), ...pods()]).toEqual(['somebody', 'admission'])
  go(sneaky.refusedAgain - 0.2)
  expect(pods()).toEqual(['admission'])
  go(sneaky.refusedAgain + 0.2)
  expect(pods()).toEqual(['refused'])
  go(sneaky.end)
  expect(world.git.dev.backend).toBe(old)
  expect(world.apps.dev.backend.health).toBe('Healthy')
  expect(world.pods.every(({ version }) => version !== 'hotfix')).toBe(true)
})

it('finds a bad package everywhere, and gets it out with a merge, a patch release and an approval', () => {
  const go = begin('hole')
  go(patched.found)
  expect(affected(world)).toEqual(['dev', 'staging', 'prod'])
  go(patched.tagged)
  expect(affected(world)).toEqual(['dev', 'staging', 'prod'])
  go(patched.fixed + 0.3)
  expect(affected(world)).toEqual(['staging', 'prod'])
  const said = stage.words().find(([, text]) => typeof text === 'string' && text.includes('1.2.1'))![0]
  go(said)
  expect(world.images.some(({ tag }) => tag === '1.2.1')).toBe(true)
  go(patched.waits)
  expect(affected(world)).toEqual(['prod'])
  expect(openPullRequest(world)!.versions.backend).toBe('1.2.1')
  go(patched.approved - 0.1)
  expect(affected(world)).toEqual(['prod'])
  // The words wait for what they are about
  expect(stage.log.at(-1)).toContain('1.2.1')
  expect(stage.log.join()).not.toContain('you approved')
  go(patched.approved + 0.1)
  expect(stage.log.at(-1)).toContain('you approved')
  expect(openPullRequest(world)).toBeUndefined()
  go(patched.clean - 0.2)
  expect(affected(world)).toEqual([])
  go(patched.end)
  expect(world.apps.prod.backend.stable).toBe('1.2.1')
})

it('brings the pods back that somebody stopped by hand, and leaves Git alone', () => {
  const go = begin('hand')
  const git = structuredClone(world.git)
  go(byHand.typed + 1)
  expect(inProd()).toHaveLength(2)
  go(byHand.undone - 0.1)
  expect([world.apps.prod.backend.synced, world.apps.prod.backend.live.replicas]).toEqual([false, 2])
  go(byHand.undone + 0.1)
  expect([world.apps.prod.backend.synced, world.apps.prod.backend.live.replicas]).toEqual([true, 4])
  go(byHand.back + 0.1)
  expect(inProd()).toEqual(Array(4).fill('1.2.0'))
  expect(world.git).toEqual(git)
  expect(failing()).toBe(0)
})

it('keeps what was measured when the bad release failed, so that somebody can find out why', () => {
  const go = begin('bug')
  go(bad.end)
  stage.advance(120)
  const { incident, worst, samples, errors, failed } = observed(world)
  expect(incident!.version).toBe('1.3.0')
  // One pod of four, and not all of its requests
  expect(worst).toBeCloseTo(0.1125, 3)
  expect(failed).toBeGreaterThan(20)
  // The graph begins and ends with nothing wrong
  expect([samples[0]!.failed, samples.at(-1)!.failed]).toEqual([0, 0])
  // Every error comes from the pod with the new version
  expect(new Set(errors.map(({ pod }) => pod))).toEqual(new Set([incident!.pod]))
  expect(linesShown(world, true).length).toBeGreaterThan(3)
  for (const line of linesShown(world, true)) expect(requestOf(world, line)).toMatchObject({ method: 'GET', path: '/api/books', status: 500 })
  begin('change')
  expect(observed(world).incident).toBe(null)
})

it.each(storyIds)('%s leaves every line on the screen long enough to be read', (id) => {
  const go = begin(id)
  go(stage.asks() ?? 1)
  // This one stays until the visitor decides
  const asking = stage.words().findLast(([from]) => stage.asked() && from <= stage.time()!)?.[1]
  stage.agree()
  const lines = stage.words().map(([from, text]) => [from, typeof text === 'string' ? text : text(world)] as const)
  const waits = typeof asking === 'function' ? asking(world) : asking
  const short = lines.slice(0, -1).map(([from, text], index) => ({ text, each: (lines[index + 1]![0] - from) / text.split(' ').length })).filter(({ text, each }) => text !== '…' && text !== waits && each < 0.22)
  expect(short).toEqual([])
}, 20000)
