import { expect, it } from 'vitest'
import { step } from '../platform/step'
import { pipeline, tagOf } from '../platform/world'
import { admitted, beats, building, built, merged, pulled, rate, ready, security, synced, tagged, written } from './journey'
import { mergeChange, quietWorld } from './show'

it('says of every moment what the platform does then', () => {
  const world = quietWorld()
  let time = 0
  const go = (until: number) => {
    for (; time < until; time += 1 / 120) step(world, rate(time) / 120)
  }
  go(merged)
  const run = mergeChange(world)
  const running = (at: number, name: string) => {
    go(at + 0.1)
    expect(pipeline[run.step]?.name).toMatch(new RegExp(`^${name}`))
  }
  running(building, 'Build and push')
  running(built, 'Trivy')
  running(security + beats.found, 'Upload scan')
  // Three flags stand on the container
  expect(world.images.find(({ digest }) => digest === run.digest)!.findings).toBe(3)
  running(security + beats.list, 'Generate SBOM')
  running(security + beats.sign, 'Sign image')
  running(security + beats.attach, 'Attach SBOM')
  running(security + beats.tag, 'Tag image')

  const version = tagOf(run)
  const inGit = () => world.git.dev.backend === version
  const pod = () => world.pods.find((one) => one.version === version && one.environment === 'dev')
  go(tagged - 0.1)
  expect(world.promotions.some(({ step }) => step === 'update')).toBe(false)
  go(written - 0.2)
  expect(inGit()).toBe(false)
  go(written + 0.2)
  expect(inGit()).toBe(true)
  expect(pod()).toBeUndefined()
  for (const [at, phase] of [[synced, 'admission'], [admitted, 'pulling'], [pulled, 'starting'], [ready, 'ready']] as const) {
    go(at + 0.25)
    expect(pod()!.phase).toBe(phase)
  }
})
