/** The state of the whole platform. Rooms only read it; the actions in `actions.ts` and `step` change it. */

export const services = ['frontend', 'backend'] as const
export type Service = (typeof services)[number]
export const environments = ['dev', 'staging', 'prod'] as const
export type Environment = (typeof environments)[number]

export interface Image {
  service: Service
  digest: string
  /** Null until the last step of the pipeline, or until someone tags it by hand */
  tag: string | null
  scanned: boolean
  /** Known vulnerabilities Trivy reported. They never stop an image. */
  findings: number
  /** The list of contents is attached to it */
  sbom: boolean
  /** Whose signature it has. Anybody can sign, but the cluster runs only what the pipeline signed. */
  signedBy: 'pipeline' | 'somebody' | null
  /** The version of tiny-parser inside, an invented package. Only the backend uses it. */
  parser: string | null
  /** Has a mistake that only real traffic shows */
  faulty: boolean
  /** When it was pushed, in seconds of platform time */
  pushed: number
}

export interface Run {
  id: number
  service: Service
  /** `main` or a Git tag such as `v1.3.0` */
  ref: string
  title: string
  commit: string
  faulty: boolean
  /** Index in `pipeline` of the running step, or its length when the run is done */
  step: number
  /** 0 to 1 within that step */
  progress: number
  digest: string | null
  started: number
}

type PromotionStep = 'update' | 'pull-request' | 'sync' | 'done' | 'failed' | 'closed'
export interface Promotion {
  id: number
  environment: Environment
  versions: Record<Service, string>
  step: PromotionStep
  /** Seconds in this step */
  since: number
  /** Only for prod: the pull request that waits for a person */
  pullRequest: number | null
}

export interface Commit {
  id: string
  time: number
  author: 'Kargo' | 'You'
  message: string
  environment: Environment
}

type PodPhase = 'admission' | 'refused' | 'pulling' | 'starting' | 'ready' | 'stopping'
export interface Pod {
  id: string
  service: Service
  environment: Environment
  version: string
  phase: PodPhase
  /** Seconds in this phase */
  since: number
}

export interface App {
  /** What the cluster was told to run. Argo CD copies it from Git. */
  live: { version: string; replicas: number }
  synced: boolean
  health: 'Healthy' | 'Progressing' | 'Degraded'
  /** Seconds the cluster has differed from Git */
  drift: number
  /** The last version that ran on every pod */
  stable: string
  /** A canary that failed. It is not tried again until Git names another version. */
  aborted: string | null
  /** Seconds the canary's traffic was tested. It stays at its end while the other pods follow, so ask `isTested` whether the test still runs. */
  analysis: number | null
  /** The version Kyverno refused, for as long as the cluster is told to run it */
  refused: string | null
  /** A pod was deleted by hand and is not replaced yet */
  disturbed: boolean
}

export type Room = 'developers' | 'ci' | 'security' | 'registry' | 'delivery' | 'cluster' | 'operations'
interface Happening {
  id: number
  time: number
  room: Room
  kind: 'info' | 'good' | 'bad' | 'waiting'
  text: string
}

export interface Sample {
  time: number
  requests: number
  failed: number
}

export interface Incident {
  /** The pod with the bad version, and those that answered next to it */
  pod: string
  others: string[]
  version: string
  /** From shortly before the first failed request until shortly after the last one */
  samples: Sample[]
  until: number
}

export interface World {
  /** Another number after every start over, so that views know that everything they remember is gone */
  generation: number
  time: number
  /** Time that has passed but is shorter than a tick */
  owed: number
  nextId: number
  runs: Run[]
  images: Image[]
  git: Record<Environment, Record<Service, string>>
  commits: Commit[]
  promotions: Promotion[]
  apps: Record<Environment, Record<Service, App>>
  pods: Pod[]
  /** Newest last */
  happenings: Happening[]
  /** Requests and failures per second in prod, newest last */
  traffic: Sample[]
  /** What was measured around the last release that failed for users. It stays, so that somebody can look for the cause later. */
  incident: Incident | null
  /** The latest release of each service, as `1.<minor>.<patch>` */
  latest: Record<Service, { minor: number; patch: number }>
  /** Versions that failed their test in prod, as `backend 1.3.0` */
  failedInProd: string[]
  /** The version of tiny-parser that the code of the backend asks for */
  parser: string
  /** When somebody began to look for the package in the SBOMs, in seconds of platform time */
  searched: number | null
}

interface PipelineStep {
  job: 'install' | 'publish'
  name: string
  seconds: number
}
/** The real steps in their real order. The seconds are invented and much shorter. */
export const pipeline: PipelineStep[] = [
  { job: 'install', name: 'Check out the code', seconds: 0.8 },
  { job: 'install', name: 'npm ci', seconds: 1.6 },
  { job: 'install', name: 'Check the code', seconds: 1.4 },
  { job: 'publish', name: 'Set up QEMU and Buildx', seconds: 0.8 },
  { job: 'publish', name: 'Log in to AWS (OIDC, no stored keys)', seconds: 1 },
  { job: 'publish', name: 'Build and push', seconds: 6 },
  { job: 'publish', name: 'Trivy scan', seconds: 3 },
  { job: 'publish', name: 'Upload scan to the Security tab', seconds: 0.8 },
  { job: 'publish', name: 'Generate SBOM (Syft)', seconds: 1.8 },
  { job: 'publish', name: 'Sign image (keyless, GitHub OIDC)', seconds: 5.6 },
  { job: 'publish', name: 'Attach SBOM attestation', seconds: 2.6 },
  { job: 'publish', name: 'Tag image', seconds: 2.2 },
]
export const stepNamed = (name: string) => pipeline.findIndex((step) => step.name.startsWith(name))

/** How many pods Git asks for. The canary of the prod backend needs four. */
export const replicas: Record<Environment, Record<Service, number>> = {
  dev: { frontend: 1, backend: 1 },
  staging: { frontend: 1, backend: 1 },
  prod: { frontend: 2, backend: 4 },
}
export const hasCanary = (environment: Environment, service: Service) => environment === 'prod' && service === 'backend'

export const eachApp = (visit: (environment: Environment, service: Service) => void) => environments.forEach((environment) => services.forEach((service) => visit(environment, service)))

/** Invented, but always the same for the same number */
export const fakeHash = (seed: number, length: number) => {
  let state = (seed * 2654435761 + 1013904223) >>> 0
  let text = ''
  while (text.length < length) {
    state = (Math.imul(state ^ (state >>> 15), 2246822519) + 3266489917) >>> 0
    text += state.toString(16).padStart(8, '0')
  }
  return text.slice(0, length)
}

export function tell(world: World, room: Room, kind: Happening['kind'], text: string) {
  world.happenings.push({ id: world.nextId++, time: world.time, room, kind, text })
  if (world.happenings.length > 60) world.happenings.shift()
}

/** The version with the invented security hole, and the one without it */
export const [badParser, goodParser] = ['1.4.1', '1.4.2']
export const imageOf = (world: World, service: Service, tag: string) => world.images.find((image) => image.service === service && image.tag === tag)

/** Whether nothing more happens in a promotion */
export const isOver = ({ step }: Promotion) => step === 'done' || step === 'failed' || step === 'closed'

/** The tag that the image of a run gets */
export const tagOf = ({ ref, commit }: Pick<Run, 'ref' | 'commit'>) => (ref === 'main' ? `main-${commit}` : ref.slice(1))
export const isBuild = (tag: string) => /^main-[0-9a-f]+$/.test(tag)
export const isRelease = (tag: string) => /^\d+\.\d+\.\d+$/.test(tag)

export function createWorld(): World {
  const world: World = {
    generation: 0,
    time: 0,
    owed: 0,
    nextId: 100,
    runs: [],
    images: [],
    git: {} as World['git'],
    commits: [],
    promotions: [],
    apps: {} as World['apps'],
    pods: [],
    happenings: [],
    traffic: [],
    incident: null,
    latest: { frontend: { minor: 2, patch: 0 }, backend: { minor: 2, patch: 0 } },
    failedInProd: [],
    parser: badParser,
    searched: null,
  }
  const builds: Record<Service, string> = { frontend: `main-${fakeHash(1, 7)}`, backend: `main-${fakeHash(2, 7)}` }
  for (const service of services) {
    for (const tag of [builds[service], '1.2.0']) {
      world.images.push({ service, digest: fakeHash(world.nextId++, 12), tag, scanned: true, findings: service === 'backend' ? 3 : 2, sbom: true, signedBy: 'pipeline', parser: service === 'backend' ? badParser : null, faulty: false, pushed: 0 })
    }
  }
  for (const environment of environments) {
    const versions = environment === 'dev' ? { ...builds } : { frontend: '1.2.0', backend: '1.2.0' }
    // What runs now came through Kargo too, so it is not proposed again
    world.promotions.push({ id: world.nextId++, environment, versions, step: 'done', since: 0, pullRequest: null })
    world.git[environment] = {} as Record<Service, string>
    world.apps[environment] = {} as Record<Service, App>
    for (const service of services) {
      const version = versions[service]
      const count = replicas[environment][service]
      world.git[environment][service] = version
      world.apps[environment][service] = { live: { version, replicas: count }, synced: true, health: 'Healthy', drift: 0, stable: version, aborted: null, analysis: null, refused: null, disturbed: false }
      for (let pod = 0; pod < count; pod++) world.pods.push({ id: fakeHash(world.nextId++, 5), service, environment, version, phase: 'ready', since: 0 })
    }
  }
  return world
}
