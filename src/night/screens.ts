import { CanvasTexture, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace } from 'three'
import { affected } from '../platform/actions'
import { clockOf, linesShown, observed } from '../platform/logs'
import { isTested, timing } from '../platform/step'
import { badParser, environments, goodParser, isBuild, isRelease, pipeline, replicas, stepNamed, type World } from '../platform/world'
import type { Words } from './clear'

export type Team = 'developers' | 'build' | 'security' | 'release' | 'operations'
export const teams: Record<Team, { name: string; tools: string; colour: string }> = {
  developers: { name: 'Developers', tools: 'bookstore-backend', colour: '#38c6d9' },
  build: { name: 'Build', tools: 'GitHub Actions', colour: '#5b8cff' },
  security: { name: 'Security', tools: 'Trivy · Syft · cosign', colour: '#b07bff' },
  release: { name: 'Release', tools: 'Kargo', colour: '#ff6fae' },
  operations: { name: 'Operations', tools: 'Argo CD · Kyverno · EKS', colour: '#5fd38a' },
}
/** What the screen of Operations says it shows, when somebody opened it */
const dashboards = { metrics: 'Metrics · Service overview', logs: 'Logs explorer' }
const sans = '"Helvetica Neue", Inter, Arial, sans-serif'
const mono = 'ui-monospace, Menlo, monospace'
const [bright, soft, faint, tile, warm] = ['#f3f1ff', '#9d9cc9', '#5d5e8c', '#141733', '#ffb35c']

type Pen = CanvasRenderingContext2D
/** What a visitor opened from Backstage, and the line of the log they chose */
export interface Opened { tool: 'runs' | 'metrics' | 'logs' | 'kargo' | null; errors: boolean; line: string | null }
type Draw = (pen: Pen, w: number, h: number, world: World, opened: Opened) => void
const text = (pen: Pen, words: string, x: number, y: number, size: number, { colour = bright, weight = 600, font = sans, align = 'left' as CanvasTextAlign } = {}) => {
  pen.font = `${weight} ${size}px ${font}`
  pen.fillStyle = colour
  pen.textAlign = align
  pen.fillText(words, x, y)
}
const box = (pen: Pen, x: number, y: number, w: number, h: number, colour: string, round = 18) => {
  pen.fillStyle = colour
  pen.beginPath()
  pen.roundRect(x, y, w, h, round)
  pen.fill()
}
const dot = (pen: Pen, x: number, y: number, radius: number, colour: string) => {
  pen.fillStyle = colour
  pen.beginPath()
  pen.arc(x, y, radius, 0, Math.PI * 2)
  pen.fill()
}

const running = (world: World) => world.runs.at(-1)

/** What Kargo moves versions between: where it finds them, and the environments. Two lanes that never meet. */
export const stages = ['builds', 'dev', 'releases', 'staging', 'prod'] as const
export type Stage = (typeof stages)[number]
/** Where each one is on the screen of Release: x, y, width and height */
const tiles: Record<Stage, [number, number, number, number]> = { builds: [40, 178, 280, 246], dev: [420, 178, 280, 246], releases: [40, 480, 280, 246], staging: [420, 480, 280, 246], prod: [800, 480, 280, 246] }
/** The stage at a point of that screen, from 0 to 1, or the nearest one, so that a click between them finds one too */
export function stageAt(across: number, down: number): Stage {
  const far = (stage: Stage) => Math.hypot(tiles[stage][0] + tiles[stage][2] / 2 - across * 1120, tiles[stage][1] + tiles[stage][3] / 2 - down * 770)
  return stages.reduce((best, stage) => (far(stage) < far(best) ? stage : best))
}
/** What a stage says: the version of the backend, and what happens to it */
export function stageNow(world: World, stage: Stage) {
  if (stage === 'builds' || stage === 'releases') {
    const newest = world.images.findLast(({ service, tag }) => service === 'backend' && tag !== null && (stage === 'builds' ? isBuild : isRelease)(tag))
    return { version: newest?.tag ?? '', state: 'newest image', asks: false }
  }
  const { aborted, refused, live } = world.apps[stage].backend
  if (aborted === live.version) return { version: live.version, state: 'failed checks', asks: false }
  if (refused === live.version) return { version: live.version, state: 'refused', asks: false }
  const { step, versions } = world.promotions.findLast(({ environment }) => environment === stage)!
  const comes = step === 'pull-request' || step === 'update'
  return { version: comes ? versions.backend : world.git[stage].backend, state: step === 'pull-request' ? 'waits for you' : comes ? 'arrives' : step === 'sync' ? 'updating' : 'runs', asks: step === 'pull-request' }
}
/** Where the graph is on the screen of Metrics, and the lines on that of Logs */
const graph = { top: 352, high: 390 }
const rows = { top: 184, high: 80 }
export const inGraph = (down: number) => down * 770 > graph.top
export const rowAt = (down: number) => Math.floor((down * 770 - rows.top) / rows.high)

/** The dashboard of a service: is it healthy? */
function metrics(pen: Pen, w: number, world: World) {
  const { samples, ready, requests, failed, median, incident } = observed(world)
  const numbers: [string, string, string][] = [['Ready pods', `${ready}`, '#5fd38a'], ['Requests', `${requests}`, bright], ['Failed', `${failed}`, failed ? '#ff5d6c' : '#5fd38a'], ['Response time', `${median} ms`, bright]]
  numbers.forEach(([name, value, colour], index) => {
    const x = 40 + index * 264
    box(pen, x, 172, 248, 160, tile, 18)
    text(pen, name, x + 22, 218, 30, { colour: soft, weight: 500 })
    text(pen, value, x + 22, 298, 62, { colour })
  })
  box(pen, 40, graph.top, w - 80, graph.high, tile, 18)
  text(pen, 'prod: requests per second', 66, graph.top + 50, 34, { colour: soft, weight: 500 })
  text(pen, 'failed', w - 66, graph.top + 50, 34, { colour: '#ff7f8c', align: 'right' })
  text(pen, 'answered', w - 180, graph.top + 50, 34, { colour: '#5fd38a', align: 'right' })
  const [low, wide] = [graph.top + graph.high - 56, (w - 132) / Math.max(samples.length, 1)]
  samples.forEach(({ requests, failed }, index) => {
    const [all, bad] = [requests * 4.4, failed * 4.4]
    box(pen, 66 + index * wide, low - all, wide - 4, all - bad, '#3f9f6c', 0)
    if (bad) box(pen, 66 + index * wide, low - bad, wide - 4, bad, '#ff4a5c', 0)
  })
  if (samples.length) {
    text(pen, clockOf(samples[0]!.time), 66, low + 38, 28, { colour: soft, weight: 500 })
    text(pen, clockOf(samples.at(-1)!.time), w - 66, low + 38, 28, { colour: soft, align: 'right', weight: 500 })
  }
  if (incident) text(pen, `${incident.version} answers in one pod`, w / 2, low + 38, 28, { colour: warm, align: 'center', weight: 500 })
}

function logs(pen: Pen, w: number, world: World, errors: boolean, chosen: string | null) {
  linesShown(world, errors).forEach(({ id, time, level, pod, msg, path, status }, index) => {
    const y = rows.top + index * rows.high
    const bad = level === 'error' || status === 500
    box(pen, 40, y, w - 80, rows.high - 10, id === chosen ? '#5a1f35' : tile, 12)
    text(pen, clockOf(time), 60, y + 46, 30, { font: mono, colour: soft, weight: 500 })
    text(pen, pod, 226, y + 46, 30, { font: mono, colour: pod === world.incident?.pod ? warm : soft, weight: 500 })
    text(pen, level === 'error' ? msg : `GET ${path!.length > 24 ? `${path!.slice(0, 22)}…` : path}`, 346, y + 46, 34, { colour: bad ? '#ff93a8' : bright, weight: 500 })
    text(pen, level === 'error' ? 'error' : `${status}`, w - 64, y + 46, 34, { colour: bad ? '#ff93a8' : '#5fd38a', align: 'right' })
  })
}

const draws: Record<Team, Draw> = {
  developers(pen, w, _h, world) {
    const run = running(world)
    text(pen, run?.title ?? 'Ready for the next change', 56, 230, 50)
    text(pen, `bookstore-${run?.service ?? 'backend'}`, 56, 290, 36, { colour: soft, weight: 500 })
    ;['const books = await list()', '+ const stock = await count(books)', '- return books', '+ return withStock(books, stock)'].forEach((line, index) => {
      const added = line.startsWith('+')
      if (line[1] === ' ') box(pen, 40, 338 + index * 74, w - 80, 66, added ? '#123a35' : '#43203a', 10)
      text(pen, line, 60, 384 + index * 74, 36, { font: mono, colour: added ? '#7df0b2' : line.startsWith('-') ? '#ff93a8' : soft, weight: 500 })
    })
    box(pen, w - 300, 662, 244, 66, run ? '#7c4dff' : '#2a2e5c', 33)
    text(pen, run ? (run.ref === 'main' ? 'Merged' : 'Tagged') : 'Open', w - 178, 708, 36, { align: 'center' })
  },
  build(pen, w, _h, world) {
    const at = running(world)?.step ?? -1
    const names = ['Check the code', 'Log in to AWS', 'Build and push', 'Trivy scan', 'Generate SBOM', 'Sign image', 'Attach SBOM', 'Tag image']
    // Four short steps are not on the screen, and count for the one next to them
    const begins = ['Check out', 'Set up QEMU', 'Build and push', 'Trivy', 'Generate SBOM', 'Sign image', 'Attach SBOM', 'Tag image'].map(stepNamed)
    names.forEach((name, index) => {
      const next = begins[index + 1] ?? pipeline.length
      const [done, now] = [at >= next, at >= begins[index]! && at < next]
      const y = 168 + index * 73
      if (now) box(pen, 40, y, w - 80, 68, '#25306e', 16)
      dot(pen, 86, y + 34, 15, done ? '#5fd38a' : now ? warm : '#2c3060')
      text(pen, name, 130, y + 48, 40, { colour: done ? soft : now ? bright : faint, weight: now ? 700 : 500 })
      if (done) text(pen, 'done', w - 66, y + 46, 32, { colour: '#5fd38a', align: 'right' })
      if (now) text(pen, 'running', w - 66, y + 46, 32, { colour: warm, align: 'right' })
    })
  },
  security(pen, w, _h, world) {
    if (world.searched !== null) {
      // Somebody asks every SBOM the same question
      text(pen, 'Who has tiny-parser?', 56, 226, 54)
      text(pen, 'Invented example', w - 56, 222, 34, { colour: warm, align: 'right', weight: 500 })
      const seen = (world.time - world.searched) / 1.05
      const bad = affected(world)
      environments.forEach((environment, index) => {
        const y = 262 + index * 122
        const known = seen > index + 0.7
        const { stable, live } = world.apps[environment].backend
        const hit = bad.includes(environment)
        box(pen, 40, y, w - 80, 108, known ? (hit ? '#5a1f35' : '#123a35') : seen > index ? '#3a2769' : tile, 20)
        text(pen, environment, 74, y + 70, 50)
        text(pen, hit ? stable : live.version, 290, y + 68, 36, { font: mono, colour: soft, weight: 500 })
        text(pen, known ? (hit ? `✕ ${badParser}, bad` : `✓ ${goodParser}, fixed`) : seen > index ? 'reads the SBOM …' : 'waits', w - 74, y + 69, 44, { align: 'right', colour: known ? (hit ? '#ff93a8' : '#5fd38a') : warm, weight: 600 })
      })
      text(pen, 'The frontend does not use it.', 56, 690, 38, { colour: seen > 3.7 ? soft : 'transparent', weight: 500 })
      return
    }
    const run = running(world)
    const image = world.images.find(({ digest }) => digest === run?.digest)
    text(pen, `bookstore-${run?.service ?? 'backend'}`, 56, 226, 50)
    text(pen, image ? `sha256:${image.digest}` : 'no image yet', 56, 282, 34, { colour: soft, font: mono, weight: 500 })
    const at = pipeline[run?.step ?? 0]?.name
    const listed = (run?.step ?? 0) > stepNamed('Generate SBOM')
    const lines: [string, string, boolean][] = [
      ['Trivy', image?.scanned ? `${image.findings} known, reported` : at?.startsWith('Trivy') ? 'scanning …' : 'waits', !!image?.scanned],
      ['Syft', listed ? 'contents listed' : at?.startsWith('Generate SBOM') ? 'listing …' : 'waits', listed],
      ['cosign', image?.sbom ? 'image and list signed' : image?.signedBy ? 'signed, no stored key' : at?.startsWith('Sign image') ? 'signing …' : 'waits', !!image?.signedBy],
    ]
    lines.forEach(([tool, state, done], index) => {
      const y = 330 + index * 134
      const now = !done && lines.slice(0, index).every((line) => line[2])
      box(pen, 40, y, w - 80, 116, now ? '#3a2769' : tile, 20)
      text(pen, tool, 74, y + 76, 56, { colour: done || now ? bright : faint })
      text(pen, state, w - 74, y + 75, 46, { align: 'right', colour: done ? '#5fd38a' : now ? warm : faint, weight: 500 })
    })
  },
  release(pen, _w, _h, world) {
    for (const stage of stages) {
      const [x, y, wide, high] = tiles[stage]
      const { version, state, asks } = stageNow(world, stage)
      const source = stage === 'builds' || stage === 'releases'
      box(pen, x, y, wide, high, asks ? '#5a1f4a' : source ? '#3b2a63' : tile, 20)
      text(pen, stage, x + 26, y + 72, 54, { colour: asks ? '#ff9cc8' : bright })
      pen.font = `600 40px ${mono}`
      text(pen, version, x + 26, y + 144, 40 * Math.min(1, (wide - 48) / pen.measureText(version).width), { font: mono })
      text(pen, state, x + 26, y + 204, 34, { colour: asks || state !== 'runs' && !source ? warm : soft, weight: 500 })
    }
    for (const [from, to] of [['builds', 'dev'], ['releases', 'staging'], ['staging', 'prod']] as const) {
      const [x, y, wide, high] = tiles[from]
      const [left, right, middle] = [x + wide, tiles[to][0], y + high / 2]
      pen.strokeStyle = '#6a5ab8'
      pen.lineWidth = 9
      pen.lineCap = pen.lineJoin = 'round'
      pen.beginPath()
      for (const [px, py] of [[left + 14, middle], [right - 14, middle], [right - 30, middle - 16], [right - 14, middle], [right - 30, middle + 16]] as const) pen.lineTo(px, py)
      pen.stroke()
      // The freight on its way. In front of prod it stands still.
      const way = world.promotions.findLast(({ environment }) => environment === to)
      if (!way) continue
      const half = to === 'prod' ? 0.5 : 0
      const share = way.step === 'update' ? (way.since / timing.update) * (half || 2) : way.step === 'pull-request' ? 0.5 : half && way.step === 'sync' ? 0.5 + way.since / 2 : 1
      if (share >= 1) continue
      const at = left - 60 + (right - left + 120) * share
      box(pen, at - 42, middle - 34, 84, 68, '#fff4df', 12)
      box(pen, at - 32, middle - 19, 64, 38, '#ff8420', 6)
      for (const rib of [-14, 0, 14]) box(pen, at + rib - 2, middle - 19, 4, 38, '#b54a10', 0)
    }
    text(pen, 'goes no further', 800, 314, 38, { colour: soft, weight: 500 })
  },
  operations(pen, w, _h, world, { tool, errors, line }) {
    if (tool === 'metrics') return metrics(pen, w, world)
    if (tool === 'logs') return logs(pen, w, world, errors, line)
    const samples = world.traffic.slice(-40)
    const chart = (name: string, value: string, y: number, high: number, most: number, of: (sample: World['traffic'][number]) => number, colour: string) => {
      box(pen, 40, y, w - 80, high, tile, 20)
      text(pen, name, 72, y + 56, 36, { colour: soft, weight: 500 })
      text(pen, value, w - 72, y + 66, 54, { align: 'right', colour })
      const points = samples.map((sample, index) => [72 + (index / Math.max(samples.length - 1, 1)) * (w - 144), y + high - 26 - Math.min(of(sample) / most, 1) * (high - 110)] as const)
      if (!points.length) return
      pen.beginPath()
      points.forEach(([x, at], index) => (index ? pen.lineTo(x, at) : pen.moveTo(x, at)))
      pen.strokeStyle = colour
      pen.lineWidth = 7
      pen.lineJoin = 'round'
      pen.stroke()
      pen.lineTo(points.at(-1)![0], y + high - 18)
      pen.lineTo(72, y + high - 18)
      pen.fillStyle = `${colour}2e`
      pen.fill()
    }
    const last = samples.at(-1)
    const failing = last && last.requests ? (last.failed / last.requests) * 100 : 0
    chart('prod: requests per second', `${Math.round(last?.requests ?? 0)}`, 176, 236, 70, ({ requests }) => requests, '#6fb8ff')
    chart('prod: errors', `${Math.round(failing)} %`, 430, 158, 0.3, ({ requests, failed }) => (requests ? failed / requests : 0), failing > 1 ? '#ff5d6c' : '#5fd38a')
    const app = world.apps.prod.backend
    const stopped = app.aborted === app.live.version
    if (app.analysis !== null || stopped) {
      // The two checks that watch the first pod
      const passed = !stopped && !isTested(app)
      for (const [index, name] of ['release-health', 'test-traffic'].entries()) {
        const [bad, x, wide] = [!index && (stopped || failing > 1), 40 + index * 530, 510]
        box(pen, x, 606, wide, 136, bad ? '#5a1f35' : tile, 20)
        text(pen, name, x + 30, 662, 44)
        text(pen, bad ? '✕ sees failing requests' : stopped ? 'stopped' : passed ? '✓ passed' : 'watches …', x + 30, 716, 38, { colour: bad ? '#ff93a8' : passed ? '#5fd38a' : stopped ? soft : warm, weight: 500 })
      }
      return
    }
    const { live, synced } = app
    if (!synced && live.replicas !== replicas.prod.backend) {
      // Somebody changed the number of pods by hand
      box(pen, 40, 606, w - 80, 136, '#4a2f14', 20)
      text(pen, 'prod differs from Git', 72, 662, 44, { colour: warm })
      text(pen, `The cluster is told ${live.replicas} pods, and Git says ${replicas.prod.backend}.`, 72, 716, 38, { colour: bright, weight: 500 })
      return
    }
    environments.forEach((environment, index) => {
      const pods = world.pods.filter((pod) => pod.environment === environment)
      const x = [56, 316, 610][index]!
      text(pen, environment, x, 668, 36, { colour: soft, weight: 500 })
      pods.forEach((pod, at) => box(pen, x + at * 52, 690, 42, 42, pod.phase === 'ready' ? '#5fd38a' : pod.phase === 'refused' ? '#ff5d6c' : warm, 9))
    })
  },
}

/** A big dark screen that shows what its team is working on. `draw` brings it up to date. */
export function screen(team: Team, width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = 1120
  canvas.height = Math.round((1120 * height) / width)
  const pen = canvas.getContext('2d')!
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 8
  const mesh = new Mesh(new PlaneGeometry(width, height), new MeshBasicMaterial({ map }))
  const { name, tools, colour } = teams[team]
  const metre = width / canvas.width
  pen.font = `700 60px ${sans}`
  const nameEnds = 104 + pen.measureText(name).width
  pen.font = `500 34px ${sans}`
  const toolsBegin = canvas.width - 56 - pen.measureText(tools).width
  const part = (left: number, bottom: number, right: number, top: number): Words['box'] => [left * metre - width / 2, height / 2 - bottom * metre, right * metre - width / 2, height / 2 - top * metre]
  mesh.userData.words = [
    { name: `the title ${name}`, box: part(48, 122, nameEnds, 54) },
    { name: `the title ${tools}`, box: part(toolsBegin, 112, canvas.width - 56, 72) },
    { name: team, box: part(0, canvas.height, canvas.width, 0), whole: true },
  ] satisfies Words[]
  return {
    mesh,
    draw(world: World, opened: Opened) {
      const { width: w, height: h } = canvas
      const ground = pen.createLinearGradient(0, 0, 0, h)
      ground.addColorStop(0, '#0d1030')
      ground.addColorStop(1, '#080a1e')
      pen.fillStyle = ground
      pen.fillRect(0, 0, w, h)
      dot(pen, 66, 86, 18, colour)
      text(pen, name, 104, 106, 60, { weight: 700 })
      text(pen, team === 'operations' && opened.tool && opened.tool in dashboards ? dashboards[opened.tool as keyof typeof dashboards] : tools, w - 56, 102, 34, { colour: soft, align: 'right', weight: 500 })
      pen.fillStyle = '#262a55'
      pen.fillRect(40, 146, w - 80, 3)
      draws[team](pen, w, h, world, opened)
      map.needsUpdate = true
    },
  }
}

/** Words on something in the room */
export function sign(words: string, high: number, { colour = '#f3f1ff', weight = 700, bright: shine = 1 } = {}) {
  const canvas = document.createElement('canvas')
  const pen = canvas.getContext('2d')!
  pen.font = `${weight} 96px ${sans}`
  canvas.width = Math.ceil(pen.measureText(words).width) + 24
  canvas.height = 128
  text(pen, words, 12, 96, 96, { colour, weight })
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 8
  const mesh = new Mesh(new PlaneGeometry((canvas.width / canvas.height) * high, high), new MeshBasicMaterial({ map, transparent: true, alphaTest: 0.35 }))
  ;(mesh.material as MeshBasicMaterial).color.setScalar(shine)
  // Those on small things move with them
  const half = ((canvas.width / canvas.height) * high) / 2
  if (high >= 0.14) mesh.userData.words = [{ name: `the sign ${words}`, box: [-half, -high * 0.36, half, high * 0.36] }] satisfies Words[]
  return mesh
}

/** A card with words, for example a version. Lit by itself, so it can be read in the dark. */
export function card(lines: string[], width: number, height: number, { ground = '#fff4df', ink = '#2a1a4a', stripe = '#ff8a3c' } = {}) {
  const canvas = document.createElement('canvas')
  canvas.width = 640
  canvas.height = Math.round((640 * height) / width)
  const pen = canvas.getContext('2d')!
  const { width: w, height: h } = canvas
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 8
  const write = (lines: string[]) => {
    box(pen, 0, 0, w, h, ground, 0)
    box(pen, 0, 0, w * 0.05, h, stripe, 0)
    const size = (h * 0.72) / lines.length
    lines.forEach((line, index) => {
      pen.font = `700 ${size}px ${sans}`
      text(pen, line, w * 0.525, h * 0.14 + size * (index + 0.85), size * Math.min(1, (w * 0.86) / pen.measureText(line).width), { colour: ink, weight: 700, align: 'center' })
    })
    map.needsUpdate = true
  }
  write(lines)
  const mesh = new Mesh(new PlaneGeometry(width, height), new MeshBasicMaterial({ map }))
  // Writes something else on it
  mesh.userData.write = write
  return mesh
}

/** A picture that can be drawn anew */
export function board(width: number, height: number, pixels = 640) {
  const canvas = document.createElement('canvas')
  canvas.width = pixels
  canvas.height = Math.round((pixels * height) / width)
  const pen = canvas.getContext('2d')!
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 8
  const mesh = new Mesh(new PlaneGeometry(width, height), new MeshBasicMaterial({ map, transparent: true }))
  let shown = ''
  return {
    mesh,
    /** Draws only when the key is another one */
    draw(key: string, show: (pen: Pen, w: number, h: number) => void) {
      if (key === shown) return
      shown = key
      pen.clearRect(0, 0, canvas.width, canvas.height)
      show(pen, canvas.width, canvas.height)
      map.needsUpdate = true
    },
  }
}
export { box, text, mono }
