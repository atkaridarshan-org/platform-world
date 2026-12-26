import { openPullRequest } from '../../platform/actions'
import { environments, pipeline, replicas, services, type Environment, type World } from '../../platform/world'

const some = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`
const list = (parts: string[]) => (parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : (parts[0] ?? ''))
const running = (world: World) => world.runs.filter(({ step }) => step < pipeline.length)

/** Requests in prod just now */
function trafficNow(world: World) {
  const { requests = 0, failed = 0 } = world.traffic.at(-1) ?? {}
  return { requests: Math.round(requests), failed: Math.round(failed), share: requests ? failed / requests : 0 }
}

export function trafficLine(world: World) {
  if (!world.traffic.length) return 'Nothing is measured yet.'
  const { requests, failed } = trafficNow(world)
  return `Prod answers about ${requests} requests per second${failed ? `, and ${failed} of them fail` : ', and none fail'}.`
}

export function pipelineLines(world: World) {
  const runs = running(world)
  const last = world.runs.at(-1)
  if (runs.length) return runs.map((run) => `bookstore-${run.service}, “${run.title}”: step ${run.step + 1} of ${pipeline.length}, ${pipeline[run.step]!.name}.`)
  return [last ? `No pipeline is running. The last one was for “${last.title}” in bookstore-${last.service}.` : 'No pipeline is running. A merge or a Git tag starts one.']
}

export function imageLine(image: World['images'][number]) {
  const checks = [image.scanned ? `scanned, ${image.findings ? some(image.findings, 'known vulnerability', 'known vulnerabilities') : 'no known vulnerabilities'}` : 'not scanned', image.signedBy === 'pipeline' ? 'signed by the pipeline' : image.signedBy ? 'signed by somebody else' : 'not signed']
  return `bookstore-${image.service} ${image.tag ?? 'without a version'}: ${checks.join(', ')}.`
}

export function gitLine(world: World, environment: Environment) {
  const { frontend, backend } = world.git[environment]
  const behind = services.filter((service) => !world.apps[environment][service].synced)
  return `${environment}: Git names frontend ${frontend} and backend ${backend}. ${behind.length ? `The cluster still differs for the ${list(behind)}.` : 'The cluster was told the same.'}`
}

export function podsLine(world: World, environment: Environment) {
  return `${environment}: ${list(services.map((service) => {
    const pods = world.pods.filter((pod) => pod.environment === environment && pod.service === service)
    const versions = [...new Set(pods.filter(({ phase }) => phase === 'ready').map(({ version }) => version))]
    return `${service} ${versions.join(' and ') || 'is down'} with ${pods.filter(({ phase }) => phase === 'ready').length} of ${replicas[environment][service]} pods ready`
  }))}.`
}

export function pullRequestLine(world: World) {
  const open = openPullRequest(world)
  return open ? `Pull request #${open.pullRequest} would bring frontend ${open.versions.frontend} and backend ${open.versions.backend} to prod. It waits for you.` : 'No pull request to prod is open.'
}

/** Versions the cluster was told to run and Kyverno refused. The refused pod itself comes and goes, because the cluster keeps trying. */
export const refusedIn = (world: World) =>
  environments.flatMap((environment) => services.map((service) => ({ environment, service, version: world.apps[environment][service].refused }))).filter(({ version }) => version)
