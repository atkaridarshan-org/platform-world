import { fakeHash, type Sample, type World } from './world'

/** One line of the backend's log, in the format that every service uses */
export interface LogLine {
  id: string
  time: number
  pod: string
  level: 'info' | 'error'
  msg: string
  /** Of a finished request */
  method?: 'GET'
  path?: string
  status?: number
  durationMs?: number
  /** The message of an error */
  err?: string
}

/** Invented, as is the mistake itself */
const mistake = "Cannot read properties of undefined (reading 'count')"

/** The time of the platform as a clock on the wall */
export const clockOf = (time: number) => [20 + Math.floor(time / 3600), Math.floor(time / 60) % 60, Math.floor(time) % 60].map((part) => String(part).padStart(2, '0')).join(':')

/** A few of the many lines that were written while `samples` were measured. The bad version fails the list of all books, and still answers for a single one. */
function linesOf(samples: Sample[], good: string[], sick?: string): LogLine[] {
  return samples.flatMap(({ time, failed }, index) => {
    const seed = Math.round(time * 20)
    const answered = (pod: string, status: number, path: string): LogLine => ({ id: `${seed}-${pod}-${status}`, time, pod, level: 'info', msg: 'request completed', method: 'GET', path, status, durationMs: 4 + (seed % 9) })
    const one = `/api/books/${fakeHash(seed, 24)}`
    const lines = good.length ? [answered(good[index % good.length]!, 200, index % 2 ? one : '/api/books')] : []
    if (!failed || !sick) return lines
    // The backend writes why it failed, and then one line for the request, as for every request
    return [...lines, ...(index % 2 ? [answered(sick, 200, one)] : [{ id: `${seed}-${sick}-error`, time, pod: sick, level: 'error' as const, msg: 'Failed to fetch books', err: mistake }, answered(sick, 500, '/api/books')])]
  })
}

/** What Metrics and Logs show: the last failure, or what happens now */
export function observed(world: World) {
  const { incident } = world
  const pods = world.pods.filter(({ environment, service, phase }) => environment === 'prod' && service === 'backend' && phase === 'ready')
  const samples = incident?.samples ?? world.traffic.slice(-40)
  const requests = samples.reduce((sum, sample) => sum + sample.requests, 0)
  const failed = samples.reduce((sum, sample) => sum + sample.failed, 0)
  const lines = incident ? linesOf(samples, incident.others.slice(0, 3), incident.pod) : linesOf(samples.slice(-14), pods.map(({ id }) => id))
  const errors = lines.filter(({ level }) => level === 'error')
  const times = lines.flatMap(({ durationMs }) => durationMs ?? []).sort((one, other) => one - other)
  return { incident, samples, ready: pods.length, requests: Math.round(requests / 2), failed: Math.round(failed / 2), worst: Math.max(...samples.map((sample) => sample.failed / sample.requests), 0), lines, errors, median: times[times.length >> 1] ?? 0 }
}

/** As many as fit on a screen: the first errors, or what was written just before and after the first one */
export function linesShown(world: World, onlyErrors: boolean) {
  const { lines, errors } = observed(world)
  if (onlyErrors) return errors.slice(0, 7)
  const first = Math.max(lines.findIndex(({ level }) => level === 'error') - 3, 0)
  return errors.length ? lines.slice(first, first + 7) : lines.slice(-7)
}
/** The line of the request that belongs to an error: the next one of the same pod */
export const requestOf = (world: World, error: LogLine) => observed(world).lines.find(({ pod, time, status }) => pod === error.pod && time === error.time && status === 500)
