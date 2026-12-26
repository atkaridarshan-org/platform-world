import { writeVersions } from './actions'
import { eachApp, environments, fakeHash, hasCanary, imageOf, pipeline, replicas, services, stepNamed, tell, type App, type Environment, type Pod, type Promotion, type Run, type Service, type World, isBuild, isOver, isRelease, tagOf } from './world'

/** Seconds of platform time. Reality takes minutes. */
/** Shorter than in reality, but long enough for an image to travel through the studio, and for the test of a canary to outlast the start of a pod */
export const timing = { update: 2.6, sync: 1.8, notice: 1.5, selfHeal: 14, admission: 5.5, pulling: 3.2, starting: 1.6, stopping: 1.4, retry: 9, analysis: 13 } as const

const buildStep = stepNamed('Build and push')
const scanStep = stepNamed('Trivy')
const sbomStep = stepNamed('Attach SBOM')
const signStep = stepNamed('Sign image')
const tagStep = stepNamed('Tag image')

function finishStep(world: World, run: Run) {
  const name = `bookstore-${run.service}`
  const image = world.images.find(({ digest }) => digest === run.digest)
  if (run.step === buildStep) {
    run.digest = fakeHash(run.id + 5000, 12)
    world.images.push({ service: run.service, digest: run.digest, tag: null, scanned: false, findings: 0, sbom: false, signedBy: null, parser: run.service === 'backend' ? world.parser : null, faulty: run.faulty, pushed: world.time })
    tell(world, 'registry', 'info', `A new ${name} image is stored, without a version yet.`)
  } else if (image && run.step === scanStep) {
    image.scanned = true
    image.findings = run.id % 4
    tell(world, 'security', 'info', image.findings ? `Trivy reports ${image.findings} known ${image.findings === 1 ? 'vulnerability' : 'vulnerabilities'} in ${name}. It does not stop the image.` : `Trivy finds no known vulnerabilities in ${name}.`)
  } else if (image && run.step === sbomStep) image.sbom = true
  else if (image && run.step === signStep) {
    image.signedBy = 'pipeline'
    tell(world, 'security', 'good', `The pipeline signs the ${name} image.`)
  } else if (image && run.step === tagStep) {
    image.tag = tagOf(run)
    tell(world, 'registry', 'good', `The ${name} image gets its version, ${image.tag}.`)
  }
}

function stepRuns(world: World, delta: number) {
  for (const run of world.runs) {
    let rest = delta
    while (rest > 0 && run.step < pipeline.length) {
      const { seconds } = pipeline[run.step]!
      const left = (1 - run.progress) * seconds
      if (rest < left) {
        run.progress += rest / seconds
        break
      }
      rest -= left
      finishStep(world, run)
      run.step++
      run.progress = 0
    }
  }
}

/** The newest image Kargo may use for an environment: builds of main for dev, releases for staging */
function newest(world: World, service: Service, environment: 'dev' | 'staging') {
  const allowed = environment === 'dev' ? isBuild : isRelease
  return world.images.filter((image) => image.service === service && image.tag !== null && allowed(image.tag) && world.time - image.pushed >= timing.notice).at(-1)?.tag
}

const same = (one: Record<Service, string>, other: Record<Service, string>) => services.every((service) => one[service] === other[service])

function stepKargo(world: World, delta: number) {
  for (const environment of environments) {
    const running = world.promotions.find((promotion) => promotion.environment === environment && !isOver(promotion))
    if (running) stepPromotion(world, running, delta)
    else propose(world, environment)
  }
}

/** Never one that is still needed: a running one, the last one of an environment, or the last that worked there */
function forgetOldest(world: World) {
  const needed = new Set(environments.flatMap((environment) => {
    const own = world.promotions.filter((promotion) => promotion.environment === environment)
    return [own.at(-1), own.findLast(({ step }) => step === 'done')]
  }))
  const oldest = world.promotions.findIndex((promotion) => !needed.has(promotion) && isOver(promotion))
  if (oldest >= 0) world.promotions.splice(oldest, 1)
}

function propose(world: World, environment: Environment) {
  const last = world.promotions.filter((promotion) => promotion.environment === environment).at(-1)
  let versions: Record<Service, string>
  if (environment === 'prod') {
    // Only what has run in staging
    const proven = world.promotions.filter((promotion) => promotion.environment === 'staging' && promotion.step === 'done').at(-1)
    if (!proven) return
    versions = proven.versions
  } else {
    const [frontend, backend] = [newest(world, 'frontend', environment), newest(world, 'backend', environment)]
    if (!frontend || !backend) return
    versions = { frontend, backend }
  }
  // Kargo promotes each set of versions once. What Git says later is up to people.
  if (last && same(last.versions, versions)) return
  world.promotions.push({ id: world.nextId++, environment, versions, step: 'update', since: 0, pullRequest: null })
  if (world.promotions.length > 24) forgetOldest(world)
  tell(world, 'delivery', 'info', `Kargo found new versions for ${environment}.`)
}

function stepPromotion(world: World, promotion: Promotion, delta: number) {
  promotion.since += delta
  const { environment, versions } = promotion
  if (promotion.step === 'update' && promotion.since >= timing.update) {
    promotion.since = 0
    if (environment === 'prod') {
      promotion.step = 'pull-request'
      promotion.pullRequest = world.nextId++
      tell(world, 'delivery', 'waiting', `Kargo opened pull request #${promotion.pullRequest} for prod. It waits for a person.`)
    } else {
      promotion.step = 'sync'
      writeVersions(world, environment, versions, 'Kargo')
      tell(world, 'delivery', 'info', `Kargo wrote the new versions for ${environment} to Git.`)
    }
  } else if (promotion.step === 'sync') {
    const apps = services.map((service) => world.apps[environment][service])
    if (!same(world.git[environment], versions) || apps.some(({ aborted }, index) => aborted === versions[services[index]!])) promotion.step = 'failed'
    else if (apps.every((app, index) => app.synced && app.health === 'Healthy' && app.stable === versions[services[index]!])) {
      promotion.step = 'done'
      tell(world, 'delivery', 'good', `The new versions are healthy in ${environment}.`)
    }
  }
}

function stepArgo(world: World, delta: number) {
  eachApp((environment, service) => {
    const app = world.apps[environment][service]
    const version = world.git[environment][service]
    const count = replicas[environment][service]
    const versionDiffers = app.live.version !== version
    app.synced = !versionDiffers && app.live.replicas === count
    if (app.synced) return void (app.drift = 0)
    app.drift += delta
    if (app.drift < (versionDiffers ? timing.sync : timing.selfHeal)) return
    tell(world, 'delivery', 'info', versionDiffers ? `Argo CD tells the cluster to run bookstore-${service} ${version} in ${environment}.` : `Argo CD undoes the manual change to bookstore-${service} in ${environment}. Git asks for ${count}.`)
    app.live = { version, replicas: count }
    app.synced = true
    app.drift = 0
    if (!versionDiffers) return
    app.aborted = app.refused = app.analysis = null
  })
}

const enter = (pod: Pod, phase: Pod['phase']) => {
  pod.phase = phase
  pod.since = 0
}

function stepPods(world: World, delta: number) {
  for (const pod of world.pods) {
    pod.since += delta
    const { service, environment, version, phase, since } = pod
    if (phase === 'admission' && since >= timing.admission) {
      // Kyverno checks an image when its pod is created
      if (imageOf(world, service, version)?.signedBy === 'pipeline') enter(pod, 'pulling')
      else {
        enter(pod, 'refused')
        const app = world.apps[environment][service]
        // The cluster keeps trying, but it is the same news
        if (app.refused !== version) tell(world, 'cluster', 'bad', `Kyverno refuses bookstore-${service} ${version} in ${environment}: “The image must be signed by the platform’s release pipeline (ci-workflows).”`)
        app.refused = version
      }
    } else if (phase === 'pulling' && since >= timing.pulling) enter(pod, 'starting')
    else if (phase === 'starting' && since >= timing.starting) enter(pod, 'ready')
  }
  world.pods = world.pods.filter(({ phase, since }) => !(phase === 'stopping' && since >= timing.stopping) && !(phase === 'refused' && since >= timing.retry))
}

/** The canary has one pod, and its answers are being judged */
export const isTested = ({ analysis }: App) => analysis !== null && analysis < timing.analysis

/** Moves the test of a canary on. Returns whether the new version may only have one pod. */
function stepCanary(world: World, environment: Environment, service: Service, answering: boolean, delta: number) {
  const app = world.apps[environment][service]
  const { version, replicas: count } = app.live
  if (!hasCanary(environment, service) || version === app.stable || app.aborted === version) return false
  if (!answering) return app.analysis === null || isTested(app)
  if (app.analysis === null) {
    app.analysis = 0
    tell(world, 'operations', 'waiting', `One of ${count} pods runs bookstore-${service} ${version}. Its answers are being watched.`)
  }
  if (!isTested(app)) return false
  app.analysis += delta
  if (imageOf(world, service, version)?.faulty && app.analysis >= timing.analysis * 0.75) {
    app.aborted = version
    app.analysis = null
    world.failedInProd.push(`${service} ${version}`)
    tell(world, 'operations', 'bad', `Requests to bookstore-${service} ${version} fail. The canary stops, and ${app.stable} comes back by itself.`)
  } else if (!isTested(app)) tell(world, 'operations', 'good', `The canary of bookstore-${service} ${version} answers well. The other pods follow.`)
  return true
}

/**
 * Keeps the right pods running, as the chart asks: at most one more than needed, and never fewer.
 * The new and the old version each have a number of pods they should have, so a pod that is lost comes back in the version it had.
 */
function stepWorkloads(world: World, delta: number) {
  eachApp((environment, service) => {
    const app = world.apps[environment][service]
    const { version, replicas: count } = app.live
    const all = world.pods.filter((pod) => pod.environment === environment && pod.service === service && pod.phase !== 'stopping')
    // A pod that was refused for a version nobody wants any more
    for (const pod of all) if (pod.phase === 'refused' && pod.version !== version) enter(pod, 'stopping')
    const pods = all.filter(({ phase }) => phase !== 'stopping')
    const fresh = pods.filter((pod) => pod.version === version)
    const old = pods.filter((pod) => pod.version !== version)
    const ready = pods.filter(({ phase }) => phase === 'ready').length
    const freshReady = fresh.filter(({ phase }) => phase === 'ready').length
    const onlyOne = stepCanary(world, environment, service, freshReady > 0, delta)

    const settled = version === app.stable
    const most = app.aborted === version ? 0 : onlyOne ? 1 : count
    const freshWanted = settled ? count : Math.min(most, freshReady + 1)
    const oldWanted = settled ? 0 : count - Math.min(freshReady, most)

    const create = (which: string) => world.pods.push({ id: fakeHash(world.nextId++, 5), service, environment, version: which, phase: 'admission', since: 0 })
    if (old.length < oldWanted) create(app.stable)
    else if (fresh.length < freshWanted && pods.length <= count) create(version)

    const extra = fresh.length > most ? fresh : old.length > oldWanted ? old : []
    const leaving = extra.find(({ phase }) => phase !== 'ready') ?? (ready > count ? (extra.find((pod) => pod.version !== app.stable) ?? extra.at(-1)) : undefined)
    if (leaving) enter(leaving, 'stopping')

    const complete = old.length === 0 && fresh.length === count && freshReady === count
    if (complete) {
      app.stable = version
      app.analysis = null
    }
    if (app.disturbed && ready >= count) {
      app.disturbed = false
      tell(world, 'cluster', 'good', `The cluster replaced the pod by itself. ${count} of ${count} run again in ${environment}.`)
    }
    app.health = app.aborted === version || app.refused === version ? 'Degraded' : complete ? 'Healthy' : 'Progressing'
  })
}

/** Seconds between two points in the traffic graph */
const sampleEvery = 0.5
/** How many points before and after a failure belong to it */
const around = 16
/** Share of requests that a faulty version fails */
const faultyShare = 0.45

function stepTraffic(world: World) {
  if (world.time - (world.traffic.at(-1)?.time ?? -1) < sampleEvery) return
  const answering = world.pods.filter(({ environment, service, phase }) => environment === 'prod' && service === 'backend' && phase === 'ready')
  const sick = answering.filter(({ version }) => imageOf(world, 'backend', version)?.faulty)
  const requests = 42 + 7 * Math.sin(world.time * 0.21) + 3 * Math.sin(world.time * 1.7)
  world.traffic.push({ time: world.time, requests, failed: answering.length ? (requests * faultyShare * sick.length) / answering.length : requests })
  if (world.traffic.length > 120) world.traffic.shift()
  if (sick[0] && !world.incident) world.incident = { pod: sick[0].id, others: answering.filter((pod) => pod !== sick[0]).map(({ id }) => id), version: sick[0].version, samples: world.traffic.slice(-around), until: 0 }
  else if (world.incident && world.time <= world.incident.until) world.incident.samples.push(world.traffic.at(-1)!)
  if (sick.length) world.incident!.until = world.time + around * sampleEvery
}

const tick = 0.05

/** Moves the platform on. It always advances in equal ticks, so the same actions give the same result at any frame rate. */
export function step(world: World, delta: number) {
  world.owed += delta
  while (world.owed >= tick - 1e-9) {
    world.owed -= tick
    world.time += tick
    stepRuns(world, tick)
    stepKargo(world, tick)
    stepArgo(world, tick)
    stepPods(world, tick)
    stepWorkloads(world, tick)
    stepTraffic(world)
  }
}
