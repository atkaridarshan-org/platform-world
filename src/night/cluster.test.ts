import { expect, it, vi } from 'vitest'
import { step } from '../platform/step'
import { build, ways } from './room'
import { mergeChange, quietWorld } from './show'

// Pictures need a browser, and this is only about where things are
const pen = new Proxy({}, { get: (_, name) => () => (name === 'measureText' ? { width: 100 } : { addColorStop() {} }), set: () => true })
vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => pen }) })

const [gate, ahead] = [ways.pull.getPointAt(0.47), ways.pull.getTangentAt(0.47)]

it.each([['lets a signed image in only after the check', true], ['keeps an unsigned image outside', false]])('%s', (_, signed) => {
  const world = quietWorld()
  const { pods } = build(world)
  if (signed) mergeChange(world)
  else {
    world.images.push({ ...world.images[2]!, digest: 'by hand', tag: 'main-0000000', signedBy: null })
    world.git.dev.backend = 'main-0000000'
  }
  const phases = new Set<string>()
  for (let time = 0; time < 45; time += 1 / 60) {
    step(world, 1 / 60)
    pods.step(1 / 60)
    const inside = world.pods.filter((pod) => {
      phases.add(pod.phase)
      if (pod.phase !== 'admission' && pod.phase !== 'refused') return true
      expect(pods.imageAt(pod).clone().sub(gate).dot(ahead)).toBeLessThan(-0.2)
      return false
    })
    // Everybody in the cluster has a place of their own
    const settled = inside.filter(({ phase }) => phase === 'ready' || phase === 'starting')
    for (const one of settled) for (const other of settled) if (one !== other) expect(pods.imageAt(one).distanceTo(pods.imageAt(other))).toBeGreaterThan(0.2)
  }
  expect(phases.has('refused')).toBe(!signed)
  expect(phases.has('stopping')).toBe(signed)
})
