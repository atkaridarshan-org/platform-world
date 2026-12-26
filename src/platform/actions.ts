import { badParser, environments, fakeHash, goodParser, imageOf, tell, type Environment, type Service, type World } from './world'

const changes: Record<Service, string[]> = {
  backend: ['Return the stock count with every book', 'Sort books by title', 'Refuse a book without an author', 'Answer faster when the list is long'],
  frontend: ['Show the stock count on every card', 'Add a search field', 'Make the book form work on phones', 'Warn before a book is deleted'],
}

function startRun(world: World, service: Service, ref: string, title: string, faulty: boolean) {
  const id = world.nextId++
  world.runs.push({ id, service, ref, title, commit: fakeHash(id, 7), faulty, step: 0, progress: 0, digest: null, started: world.time })
}

/** The title of the next pull request of a service */
export const nextChange = (world: World, service: Service) => changes[service][world.runs.filter((run) => run.service === service && run.ref === 'main').length % changes[service].length]!

export function merge(world: World, service: Service) {
  const title = nextChange(world, service)
  tell(world, 'developers', 'info', `“${title}” is merged to main in bookstore-${service}.`)
  startRun(world, service, 'main', title, false)
}

/** Developers move the backend to the version of tiny-parser without the hole */
export function fixParser(world: World) {
  world.parser = goodParser
  const title = `Update tiny-parser to ${goodParser}`
  tell(world, 'developers', 'info', `“${title}” is merged to main in bookstore-backend.`)
  startRun(world, 'backend', 'main', title, false)
}

/** Somebody at Security looks for the package in the SBOM of every image that runs */
export function searchSboms(world: World) {
  world.searched = world.time
  tell(world, 'security', 'waiting', 'Somebody looks for tiny-parser in the lists of contents.')
}
/** Where the backend still runs with the bad version. A pod counts as soon as it answers. */
export const affected = (world: World) =>
  environments.filter((environment) => world.pods.some((pod) => pod.environment === environment && pod.phase === 'ready' && imageOf(world, pod.service, pod.version)?.parser === badParser))

/** Pushes a Git tag. A fix raises the last number, and a feature the one in the middle. A faulty release passes every step, and only real traffic shows the mistake. */
export function release(world: World, service: Service, { fix = false, faulty = false } = {}) {
  const last = world.latest[service]
  const { minor, patch } = (world.latest[service] = fix ? { ...last, patch: last.patch + 1 } : { minor: last.minor + 1, patch: 0 })
  const version = `v1.${minor}.${patch}`
  tell(world, 'developers', 'info', `Git tag ${version} is pushed in bookstore-${service}.`)
  startRun(world, service, version, `Release ${version}`, faulty)
}

/** The pull request to prod that waits for a person, if there is one */
export const openPullRequest = (world: World) => world.promotions.find(({ step }) => step === 'pull-request')

export function approve(world: World) {
  const promotion = openPullRequest(world)
  if (!promotion) return
  tell(world, 'delivery', 'good', `You merged pull request #${promotion.pullRequest}. That is the approval for prod.`)
  writeVersions(world, promotion.environment, promotion.versions, 'Kargo')
  promotion.step = 'sync'
  promotion.since = 0
}

export function decline(world: World) {
  const promotion = openPullRequest(world)
  if (!promotion) return
  tell(world, 'delivery', 'info', `You closed pull request #${promotion.pullRequest}. Prod stays as it is.`)
  promotion.step = 'closed'
}

export function writeVersions(world: World, environment: Environment, versions: Record<Service, string>, author: 'Kargo' | 'You', message = `deploy backend ${versions.backend} and frontend ${versions.frontend} to ${environment}`) {
  world.git[environment] = { ...versions }
  world.commits.push({ id: fakeHash(world.nextId++, 7), time: world.time, author, message, environment })
  if (world.commits.length > 30) world.commits.shift()
}

/** Someone goes around the pipeline: an image pushed by hand, and its name written into Git */
export function sneakIn(world: World) {
  const service = 'backend'
  const tag = 'hotfix'
  if (!imageOf(world, service, tag)) {
    world.images.push({ service, digest: fakeHash(world.nextId++, 12), tag, scanned: false, findings: 0, sbom: false, signedBy: null, parser: world.parser, faulty: false, pushed: world.time })
  }
  tell(world, 'registry', 'bad', 'Someone pushed the image “hotfix” by hand. It was never scanned or signed.')
  writeVersions(world, 'dev', { ...world.git.dev, [service]: tag }, 'You', 'use my hotfix in dev')
}

/** The one who pushed it signs it as well, with a name of their own */
export function signByHand(world: World) {
  const image = imageOf(world, 'backend', 'hotfix')
  if (!image) return
  image.signedBy = 'somebody'
  tell(world, 'security', 'bad', 'Somebody signed the image “hotfix” in their own name.')
}

/** Changes the number of pods directly in the cluster, without Git */
export function scaleByHand(world: World, environment: Environment, service: Service, count: number) {
  world.apps[environment][service].live.replicas = count
  tell(world, 'cluster', 'info', `Someone changed bookstore-${service} in ${environment} to ${count} ${count === 1 ? 'pod' : 'pods'} by hand.`)
}

export function deletePod(world: World, id: string) {
  const pod = world.pods.find((pod) => pod.id === id)
  if (!pod || pod.phase === 'stopping' || pod.phase === 'refused') return
  pod.phase = 'stopping'
  pod.since = 0
  world.apps[pod.environment][pod.service].disturbed = true
  tell(world, 'cluster', 'info', `You deleted a bookstore-${pod.service} pod in ${pod.environment}.`)
}

/** Apps where Git names a version that the cluster could not keep */
export const stuck = (world: World) =>
  environments.flatMap((environment) =>
    (['frontend', 'backend'] as const).filter((service) => {
      const { aborted, stable } = world.apps[environment][service]
      const wanted = world.git[environment][service]
      return wanted !== stable && (aborted === wanted || imageOf(world, service, wanted)?.signedBy !== 'pipeline')
    }).map((service) => ({ environment, service })),
  )

/** Puts the last version that worked back into Git */
export function revert(world: World, environment: Environment, service: Service) {
  const { stable } = world.apps[environment][service]
  tell(world, 'delivery', 'good', `You changed Git back to ${stable} for bookstore-${service} in ${environment}.`)
  writeVersions(world, environment, { ...world.git[environment], [service]: stable }, 'You', `revert ${service} to ${stable} in ${environment}`)
}
