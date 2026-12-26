import { describe, expect, it } from 'vitest'
import { affected, approve, decline, deletePod, fixParser, merge, openPullRequest, release, revert, scaleByHand, signByHand, sneakIn, stuck } from './actions'
import { isTested, step, timing } from './step'
import { createWorld, eachApp, pipeline, replicas, type Environment, type Service, type World } from './world'

/** Runs until something is true, and fails when it never is */
function until(world: World, done: () => boolean, limit = 120) {
  const end = world.time + limit
  while (!done()) {
    if (world.time > end) throw new Error(`Still waiting after ${limit} s: ${world.happenings.slice(-4).map(({ text }) => text).join(' | ')}`)
    step(world, 0.05)
  }
}
const wait = (world: World, seconds: number, watch = () => {}) => {
  for (let passed = 0; passed < seconds; passed += 0.05) {
    step(world, 0.05)
    watch()
  }
}
const running = (world: World, environment: Environment, service: Service) => world.pods.filter((pod) => pod.environment === environment && pod.service === service && pod.phase === 'ready').map(({ version }) => version)
const settled = (world: World) => {
  let calm = true
  eachApp((environment, service) => (calm &&= world.apps[environment][service].health === 'Healthy' && world.apps[environment][service].synced))
  return calm
}

describe('a quiet platform', () => {
  it('stays exactly as it is', () => {
    const world = createWorld()
    const pods = world.pods.map(({ id }) => id)
    wait(world, 60)
    expect(world.pods.map(({ id }) => id)).toEqual(pods)
    expect([world.happenings, world.promotions, world.commits]).toEqual([[], createWorld().promotions, []])
  })
  it('gives the same result at any frame rate', () => {
    const [smooth, jerky] = [createWorld(), createWorld()]
    for (const world of [smooth, jerky]) merge(world, 'backend')
    for (let frame = 0; frame < 3600; frame++) step(smooth, 1 / 60)
    for (let frame = 0; frame < 600; frame++) step(jerky, 1 / 10)
    wait(smooth, 1)
    wait(jerky, 1)
    expect(jerky.happenings.map(({ text }) => text)).toEqual(smooth.happenings.map(({ text }) => text))
    expect(jerky.pods.map(({ id }) => id)).toEqual(smooth.pods.map(({ id }) => id))
  })
})

describe('a merge', () => {
  it('reaches dev, and nothing else', () => {
    const world = createWorld()
    merge(world, 'backend')
    const tag = `main-${world.runs[0]!.commit}`
    until(world, () => running(world, 'dev', 'backend').join() === tag)
    until(world, () => settled(world))
    wait(world, 30)
    expect(world.git.staging.backend).toBe('1.2.0')
    expect(running(world, 'prod', 'backend')).toEqual(Array(4).fill('1.2.0'))
    expect(world.commits.map(({ author, environment }) => `${author} ${environment}`)).toEqual(['Kargo dev'])
  })
  it('gets a version tag only after the image is scanned and signed', () => {
    const world = createWorld()
    merge(world, 'frontend')
    let seenWithout = false
    wait(world, 40, () => {
      for (const image of world.images) {
        if (image.tag === null) seenWithout = true
        else expect([image.scanned, image.sbom, image.signedBy]).toEqual([true, true, 'pipeline'])
      }
    })
    expect(seenWithout).toBe(true)
  })
  it('never leaves dev without a running pod', () => {
    const world = createWorld()
    merge(world, 'backend')
    wait(world, 60, () => expect(running(world, 'dev', 'backend').length).toBeGreaterThan(0))
  })
  it('can run next to others', () => {
    const world = createWorld()
    for (const service of ['backend', 'frontend', 'backend'] as const) {
      merge(world, service)
      wait(world, 2)
    }
    until(world, () => running(world, 'dev', 'backend').join() === `main-${world.runs[2]!.commit}` && running(world, 'dev', 'frontend').join() === `main-${world.runs[1]!.commit}`)
    until(world, () => settled(world))
  })
})

describe('a release', () => {
  it('waits for a person before prod, however long that takes', () => {
    const world = createWorld()
    release(world, 'backend')
    until(world, () => !!openPullRequest(world))
    expect(running(world, 'staging', 'backend')).toEqual(['1.3.0'])
    wait(world, 200)
    expect(world.git.prod.backend).toBe('1.2.0')
    approve(world)
    until(world, () => running(world, 'prod', 'backend').join() === Array(4).fill('1.3.0').join())
    until(world, () => settled(world) && world.promotions.at(-1)!.step === 'done')
    expect(world.promotions.at(-1)!.environment).toBe('prod')
  })
  it('first runs on one of four pods in prod', () => {
    const world = createWorld()
    release(world, 'backend')
    until(world, () => !!openPullRequest(world))
    approve(world)
    until(world, () => world.apps.prod.backend.analysis !== null)
    expect(running(world, 'prod', 'backend').sort()).toEqual(['1.2.0', '1.2.0', '1.2.0', '1.3.0'])
  })
  it('stays out of prod when the pull request is closed, and is not proposed again', () => {
    const world = createWorld()
    release(world, 'frontend')
    until(world, () => !!openPullRequest(world))
    decline(world)
    wait(world, 60)
    expect(openPullRequest(world)).toBeUndefined()
    expect(world.git.prod.frontend).toBe('1.2.0')
  })
  it('rolls back by itself when it fails, while Git still names it until someone reverts', () => {
    const world = createWorld()
    release(world, 'backend', { faulty: true })
    until(world, () => !!openPullRequest(world))
    expect(running(world, 'staging', 'backend')).toEqual(['1.3.0'])
    approve(world)
    let most = 0
    until(world, () => {
      most = Math.max(most, running(world, 'prod', 'backend').filter((version) => version === '1.3.0').length)
      return world.apps.prod.backend.aborted === '1.3.0' && running(world, 'prod', 'backend').join() === Array(4).fill('1.2.0').join()
    })
    expect(most).toBe(1)
    expect(Math.max(...world.traffic.map(({ failed }) => failed))).toBeGreaterThan(2)
    wait(world, 60)
    expect(world.git.prod.backend).toBe('1.3.0')
    expect(world.apps.prod.backend.health).toBe('Degraded')
    expect(stuck(world)).toEqual([{ environment: 'prod', service: 'backend' }])
    revert(world, 'prod', 'backend')
    until(world, () => settled(world))
    wait(world, 30)
    expect(openPullRequest(world)).toBeUndefined()
    expect(world.traffic.at(-1)!.failed).toBe(0)
    // The next release of either service brings the bad version along again, and the platform remembers it
    release(world, 'frontend')
    until(world, () => !!openPullRequest(world))
    expect(openPullRequest(world)!.versions).toEqual({ frontend: '1.3.0', backend: '1.3.0' })
    expect(world.failedInProd).toEqual(['backend 1.3.0'])
  })
})

describe('after many merges', () => {
  const mergeMany = (world: World) => {
    for (let count = 0; count < 40; count++) {
      merge(world, 'backend')
      wait(world, 12)
    }
  }
  it('proposes nothing that already runs', () => {
    const world = createWorld()
    mergeMany(world)
    expect(world.promotions.length).toBeLessThanOrEqual(24)
    expect(world.promotions.filter(({ environment }) => environment !== 'dev')).toHaveLength(2)
  })
  it('keeps the pull request that waits for a person', () => {
    const world = createWorld()
    release(world, 'backend')
    until(world, () => !!openPullRequest(world))
    const { id } = openPullRequest(world)!
    mergeMany(world)
    expect(openPullRequest(world)!.id).toBe(id)
    decline(world)
    mergeMany(world)
    expect(openPullRequest(world)).toBeUndefined()
  })
})

/** Seconds from a new pod to one that answers */
const podStart = timing.admission + timing.pulling + timing.starting

describe('pods that are lost at a bad moment', () => {
  const lose = (world: World, version: string, count: number) =>
    world.pods.filter((pod) => pod.environment === 'prod' && pod.service === 'backend' && pod.version === version && pod.phase === 'ready').slice(0, count).forEach(({ id }) => deletePod(world, id))

  it('never bring a failing release past its test', () => {
    for (const phase of ['admission', 'pulling', 'starting', 'ready'] as const) {
      for (const count of [1, 2, 3, 4]) {
        const world = createWorld()
        release(world, 'backend', { faulty: true })
        until(world, () => !!openPullRequest(world))
        approve(world)
        until(world, () => world.pods.some((pod) => pod.environment === 'prod' && pod.version === '1.3.0' && pod.phase === phase))
        lose(world, '1.2.0', count)
        const most = () => world.pods.filter((pod) => pod.environment === 'prod' && pod.version === '1.3.0' && pod.phase !== 'stopping').length
        until(world, () => {
          expect(most(), `${count} lost while the canary is in ${phase}`).toBeLessThanOrEqual(1)
          return world.apps.prod.backend.aborted === '1.3.0'
        })
        until(world, () => running(world, 'prod', 'backend').join() === Array(4).fill('1.2.0').join())
      }
    }
  })
  it('are replaced by the old version while the new one is tested', () => {
    const world = createWorld()
    release(world, 'backend')
    until(world, () => !!openPullRequest(world))
    approve(world)
    until(world, () => isTested(world.apps.prod.backend))
    lose(world, '1.2.0', 1)
    until(world, () => running(world, 'prod', 'backend').length === 4, podStart + 1)
    expect(isTested(world.apps.prod.backend)).toBe(true)
    expect(running(world, 'prod', 'backend').filter((version) => version === '1.3.0')).toHaveLength(1)
    until(world, () => running(world, 'prod', 'backend').join() === Array(4).fill('1.3.0').join())
  })
  it('are replaced by the old version while an unsigned one is refused', () => {
    const world = createWorld()
    const [before] = running(world, 'dev', 'backend')
    sneakIn(world)
    until(world, () => world.apps.dev.backend.refused === 'hotfix')
    deletePod(world, world.pods.find(({ environment, service, phase }) => environment === 'dev' && service === 'backend' && phase === 'ready')!.id)
    until(world, () => running(world, 'dev', 'backend').join() === before, podStart + 1)
  })
})

describe('going around the platform', () => {
  it('does not get an unsigned image into dev, and the old pod keeps running', () => {
    const world = createWorld()
    const before = running(world, 'dev', 'backend')
    sneakIn(world)
    let refused = false
    wait(world, 45, () => {
      refused ||= world.apps.dev.backend.refused === 'hotfix'
      if (refused) expect(world.apps.dev.backend.health).toBe('Degraded')
      expect(running(world, 'dev', 'backend')).toEqual(before)
      expect(world.pods.some(({ version, phase }) => version === 'hotfix' && !['admission', 'refused'].includes(phase))).toBe(false)
    })
    expect(world.happenings.filter(({ text }) => text.startsWith('Kyverno refuses'))).toHaveLength(1)
    expect(stuck(world)).toEqual([{ environment: 'dev', service: 'backend' }])
    revert(world, 'dev', 'backend')
    until(world, () => settled(world))
  })
  it('refuses it again after somebody signed it by hand', () => {
    const world = createWorld()
    sneakIn(world)
    until(world, () => world.apps.dev.backend.refused === 'hotfix')
    signByHand(world)
    const first = world.pods.find(({ phase }) => phase === 'refused')!.id
    until(world, () => world.pods.some(({ id, phase }) => id !== first && phase === 'refused'))
    wait(world, 30, () => expect(world.pods.some(({ version, phase }) => version === 'hotfix' && !['admission', 'refused'].includes(phase))).toBe(false))
  })
  it('undoes a change made by hand', () => {
    const world = createWorld()
    const podsOf = () => world.pods.filter((pod) => pod.environment === 'staging' && pod.service === 'frontend' && pod.phase !== 'stopping').map(({ id }) => id)
    const before = podsOf()
    scaleByHand(world, 'staging', 'frontend', 3)
    until(world, () => running(world, 'staging', 'frontend').length > 1)
    until(world, () => settled(world) && running(world, 'staging', 'frontend').length === replicas.staging.frontend)
    // Kubernetes removes the newest pods first
    expect(podsOf()).toEqual(before)
  })
  it('replaces a deleted pod', () => {
    const world = createWorld()
    const { id } = world.pods.find(({ environment, service }) => environment === 'prod' && service === 'frontend')!
    deletePod(world, id)
    until(world, () => settled(world) && running(world, 'prod', 'frontend').length === 2 && !world.pods.some((pod) => pod.id === id))
  })
})

it('gets a bad package out of every environment only with a merge, a release and an approval', () => {
  const world = createWorld()
  expect(affected(world)).toEqual(['dev', 'staging', 'prod'])
  fixParser(world)
  until(world, () => !affected(world).includes('dev'))
  wait(world, 30)
  expect(affected(world)).toEqual(['staging', 'prod'])
  release(world, 'backend')
  until(world, () => !!openPullRequest(world))
  wait(world, 30)
  expect(affected(world)).toEqual(['prod'])
  approve(world)
  until(world, () => affected(world).length === 0)
})

it('survives a visitor who presses everything', () => {
  const world = createWorld()
  const actions = [() => merge(world, 'backend'), () => merge(world, 'frontend'), () => release(world, 'backend'), () => release(world, 'backend', { faulty: true }), () => release(world, 'frontend'), () => sneakIn(world), () => signByHand(world), () => approve(world), () => decline(world), () => scaleByHand(world, 'prod', 'backend', 1), () => deletePod(world, world.pods[3]!.id), () => stuck(world).forEach(({ environment, service }) => revert(world, environment, service))]
  let seed = 11
  for (let round = 0; round < 150; round++) {
    seed = (seed * 48271) % 2147483647
    actions[seed % actions.length]!()
    wait(world, (seed % 7) + 0.5, () => {
      expect(world.pods.filter(({ version, phase }) => version === 'hotfix' && phase === 'ready')).toEqual([])
      expect(world.pods.length).toBeLessThan(40)
    })
  }
  // Left alone and put right, the platform always comes to rest
  until(world, () => {
    if (openPullRequest(world)) approve(world)
    for (const { environment, service } of stuck(world)) revert(world, environment, service)
    return settled(world) && !openPullRequest(world) && world.runs.every(({ step }) => step === pipeline.length)
  }, 400)
})

it('raises the last number for a fix, and the one in the middle for a feature', () => {
  const world = createWorld()
  const tag = (fix: boolean) => {
    release(world, 'backend', { fix })
    return world.runs.at(-1)!.ref
  }
  expect([tag(true), tag(true), tag(false), tag(true)]).toEqual(['v1.2.1', 'v1.2.2', 'v1.3.0', 'v1.3.1'])
})
