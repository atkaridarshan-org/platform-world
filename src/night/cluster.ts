import { AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, CatmullRomCurve3, Color, DoubleSide, Euler, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, PointLight, Quaternion, type Scene, SRGBColorSpace, Vector3 } from 'three'
import { timing } from '../platform/step'
import { type Environment, environments, type Image, imageOf, type Pod, services, type World } from '../platform/world'
import { clamp, ease, mix, Spring } from './actor'
import { container, Pile, placeOf, shelf, ways } from './room'
import { box, sign, teams, text } from './screens'
import { chunk, drum, glow, hull, paint, place, slab } from './solids'

const island = { x: 0, z: 2.05 }
/** How large an image is on the shelf, at the gate and in the cluster */
const sizes = { shelf: 1.35, gate: 1.15, pad: 0.72 }
const green = teams.operations.colour
const pads: Record<Environment, { x: number; wide: number; columns: number }> = { dev: { x: -1.08, wide: 0.6, columns: 1 }, staging: { x: -0.36, wide: 0.6, columns: 1 }, prod: { x: 0.72, wide: 1.32, columns: 3 } }
const padTop = 0.35
/** Where the pods of an environment stand. More than three rows go on top of the others, as containers do. */
function spotOf(environment: Environment, index: number) {
  const { x, columns } = pads[environment]
  const [layer, row] = [Math.floor(index / (columns * 3)), Math.floor(index / columns) % 3]
  return new Vector3(island.x + x + ((index % columns) - (columns - 1) / 2) * 0.39, padTop + 0.012 + layer * 0.24, island.z - 0.24 + row * 0.225)
}

/** Seconds in a phase at which something happens */
const beat = { leaves: 0.45, arrives: 2.75, scans: 3.05, scanned: 3.95, fits: 5.05, goes: 0.3, hops: 1.65, lands: 2.4 }

/** One picture with all versions and signs, so that they are drawn at once */
const most = 24
const [cardWide, cardHigh, badgeSize, sheetSize] = [320, 80, 128, 1024]
const phases = ['admission', 'pulling', 'starting', 'ready', 'stopping', 'refused', 'failing'] as const
type Sign = (typeof phases)[number]
function papers() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = sheetSize
  const pen = canvas.getContext('2d')!
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 8
  // Every state has its own sign, so nobody needs to tell the colours apart
  const lines: Record<Sign, [colour: string, strokes: number[][]]> = {
    admission: ['#ffb35c', [[-30, 0, -29, 0], [0, 0, 1, 0], [30, 0, 31, 0]]],
    pulling: ['#6fb8ff', [[0, -30, 0, 26], [-24, 4, 0, 28, 24, 4]]],
    starting: ['#ffb35c', [[-14, -26, 26, 0, -14, 26, -14, -26]]],
    ready: ['#37b96c', [[-28, 2, -8, 24, 30, -22]]],
    stopping: ['#7d7fb0', [[-26, 0, 26, 0]]],
    refused: ['#ff3f58', [[-24, -24, 24, 24], [24, -24, -24, 24]]],
    failing: ['#ff3f58', [[0, -30, 0, 6], [0, 30, 0, 31]]],
  }
  phases.forEach((phase, index) => {
    const [colour, strokes] = lines[phase]
    const y = index * badgeSize + 64
    pen.beginPath()
    pen.arc(760, y, 60, 0, Math.PI * 2)
    pen.fillStyle = colour
    pen.fill()
    pen.strokeStyle = '#ffffff'
    pen.lineWidth = 17
    pen.lineCap = pen.lineJoin = 'round'
    for (const [x0, y0, ...rest] of strokes) {
      pen.beginPath()
      pen.moveTo(760 + x0!, y + y0!)
      for (let at = 0; at < rest.length; at += 2) pen.lineTo(760 + rest[at]!, y + rest[at + 1]!)
      pen.stroke()
    }
  })

  const geometry = new BufferGeometry()
  const corners = new BufferAttribute(new Float32Array(most * 2 * 4 * 3), 3)
  const cuts = new BufferAttribute(new Float32Array(most * 2 * 4 * 2), 2)
  geometry.setAttribute('position', corners)
  geometry.setAttribute('uv', cuts)
  geometry.setIndex(Array.from({ length: most * 2 }, (_, quad) => [0, 1, 2, 2, 1, 3].map((corner) => quad * 4 + corner)).flat())
  const mesh = new Mesh(geometry, new MeshBasicMaterial({ map, alphaTest: 0.5, side: DoubleSide }))
  mesh.material.color.setScalar(1.15)
  mesh.frustumCulled = false
  const cut = (quad: number, x: number, y: number, w: number, h: number) => {
    ;[[x, y], [x, y + h], [x + w, y], [x + w, y + h]].forEach(([u, v], corner) => cuts.setXY(quad * 4 + corner, u! / sheetSize, 1 - v! / sheetSize))
    cuts.needsUpdate = true
  }
  const corner = new Vector3()
  const lay = (quad: number, w: number, h: number, matrix: Matrix4) => {
    ;[[-1, 1], [-1, -1], [1, 1], [1, -1]].forEach(([x, y], at) => corners.setXYZ(quad * 4 + at, ...corner.set((x! * w) / 2, (y! * h) / 2, 0).applyMatrix4(matrix).toArray()))
    corners.needsUpdate = true
  }
  return {
    mesh,
    write(row: number, version: string, current: boolean) {
      const [x, y] = [row % 2 ? cardWide : 0, Math.floor(row / 2) * cardHigh]
      box(pen, x, y, cardWide, cardHigh, current ? '#fff4df' : '#8f8bb5', 0)
      box(pen, x, y, 14, cardHigh, current ? '#ff8a3c' : '#5d5e8c', 0)
      text(pen, version, x + cardWide / 2 + 7, y + 55, version.length > 8 ? 42 : 52, { colour: '#2a1a4a', weight: 700, align: 'center' })
      map.needsUpdate = true
      cut(row, x, y, cardWide, cardHigh)
    },
    sign: (row: number, sign: Sign) => cut(most + row, 760 - 64, phases.indexOf(sign) * badgeSize, badgeSize, badgeSize),
    label: (row: number, matrix: Matrix4) => lay(row, 0.33, 0.0825, matrix),
    badge: (row: number, matrix: Matrix4) => lay(most + row, 0.15, 0.15, matrix),
    clear: () => void corners.array.fill(0),
  }
}

/** What the room remembers of a pod */
interface View {
  row: number
  phase?: Pod['phase']
  sign?: Sign
  /** Who had signed its image when the pod was checked */
  signer: Image['signedBy']
  written: string
  /** Its place in the environment, from the moment it is let in */
  spot: number
  squash: Spring
  badge: Spring
  /** Where its image is, and the pod itself */
  image: Vector3
  frame: Vector3
  landed: boolean
}

/** The cluster in the middle of the room: an island with a field for each environment, Kyverno's gate in front of it, and the pods of the world */
export function cluster(scene: Scene, world: World) {
  const total = ways.pull.getLength()
  const gateAt = 0.47
  const [gate, ahead] = [ways.pull.getPointAt(gateAt), ways.pull.getTangentAt(gateAt)]
  const gateFrame = place(gate.x, 0, gate.z, [0, Math.atan2(ahead.x, ahead.z), 0])
  /** How far before the gate a pod waits, and how far the next one stands behind it */
  const [stop, apart] = [0.56, 0.72]
  const above = (share: number, y: number) => ways.pull.getPointAt(share).setY(y)
  /** From the shelf to the gate */
  const fetch = (() => {
    const from = new Vector3(shelf.x, shelf.rows[shelf.free]!, shelf.z).applyMatrix4(placeOf('security'))
    const wait = gateAt - stop / total
    return new CatmullRomCurve3([from, from.clone().add(new Vector3(-0.04, 0.03, 0.5)), above(0.04, 0.86), above(0.14, 0.62), above(wait * 0.72, 0.3), above(wait, 0.06)], false, 'centripetal')
  })()

  const pile = new Pile().from(gateFrame)
  for (const side of [-1, 1]) {
    pile.add(chunk(0.13, 0.82, 0.18, { top: 0.85, edge: 0.025 }), '#4a50a0', side * 0.4, 0.41, 0)
    pile.add(chunk(0.22, 0.08, 0.3, { edge: 0.02 }), '#15152f', side * 0.4, 0.04, 0)
  }
  pile.add(chunk(1, 0.19, 0.22, { edge: 0.035 }), '#4a50a0', 0, 0.9, 0)
  // The lock: an empty place in the shape of the seal
  pile.add(chunk(0.1, 0.1, 0.1, { edge: 0.02 }), '#4a50a0', 0, 1.01, 0)
  pile.add(drum(0.17, 0.17, 0.05, 6), '#15152f', 0, 1.2, 0, [Math.PI / 2, 0, 0])
  // What the bar turns on
  pile.add(chunk(0.1, 0.12, 0.1, { edge: 0.02 }), '#15152f', 0.4, 0.3, -0.13)

  pile.from(place(island.x, 0, island.z))
  const outline = (radius: number, deep: number) => Array.from({ length: 10 }, (_, at) => (at / 10) * Math.PI * 2 + 0.314).map((angle) => [Math.cos(angle) * radius, Math.sin(angle) * deep] as const)
  const plate = (radius: number, deep: number, low: number, high: number) => hull(outline(radius, deep).flatMap(([x, z]) => [new Vector3(x, low, z), new Vector3(x * 0.97, high, z * 0.97)]))
  pile.shine(plate(1.78, 0.98, 0.012, 0.03), green, 1.25, 0, 0, 0)
  pile.add(plate(1.74, 0.94, 0.02, 0.13), '#2f3377', 0, 0, 0)
  for (const environment of environments) {
    const { x, wide } = pads[environment]
    pile.add(chunk(wide, 0.24, 0.72, { edge: 0.022 }), '#20246a', x, 0.23, -0.02)
    pile.shine(slab(wide - 0.05, 0.014, 0.012), environment === 'prod' ? '#ff6fae' : green, 1.3, x, 0.14, 0.345)
    const name = sign(environment, 0.17, { bright: 1.15 })
    name.applyMatrix4(place(island.x + x, 0.25, island.z + 0.345))
    scene.add(name)
  }
  pile.put(scene)
  const name = sign('Kyverno', 0.14, { bright: 1.2 })
  name.applyMatrix4(gateFrame.clone().multiply(place(0, 0.9, 0.117)))
  scene.add(name)
  const shine = new PointLight(green, 1.6, 3.4, 2)
  shine.position.set(island.x, 1.1, island.z)
  scene.add(shine)

  // What moves at the gate
  const moving = new Group()
  moving.applyMatrix4(gateFrame)
  scene.add(moving)
  const lights = glow.clone()
  const strips = new Pile()
  for (const side of [-1, 1]) strips.shine(slab(0.018, 0.62, 0.03), '#ffffff', 1, side * 0.332, 0.42, 0)
  strips.shine(slab(0.66, 0.016, 0.03), '#ffffff', 1, 0, 0.8, 0)
  // The rim of the lock, on both sides
  for (const z of [-0.022, 0.022]) for (let edge = 0; edge < 6; edge++) strips.shine(slab(0.17, 0.016, 0.014), '#ffffff', 1, Math.cos((edge + 0.5) * (Math.PI / 3)) * 0.147, 1.2 + Math.sin((edge + 0.5) * (Math.PI / 3)) * 0.147, z, [0, 0, (edge + 0.5) * (Math.PI / 3) + Math.PI / 2])
  strips.put(moving, lights)
  const bar = new Group()
  bar.position.set(0.4, 0.3, -0.16)
  const stripes = new Pile()
  for (let part = 0; part < 7; part++) stripes.shine(slab(0.105, 0.06, 0.035), part % 2 ? '#fff0e0' : '#ff4a5c', part % 2 ? 0.9 : 1.3, -0.05 - part * 0.105, 0, 0)
  stripes.put(bar)
  moving.add(bar)
  /** The same seal that cosign puts on an image */
  const key = new Group()
  const mark = new Pile().shine(drum(0.128, 0.128, 0.056, 6), '#ffc24d', 1.05, 0, 0, 0, [Math.PI / 2, 0, 0])
  for (const [z, turn] of [[0.03, 0], [-0.03, Math.PI]] as const) {
    const side = place(0, 0, 0, [0, turn, 0])
    mark.from(side).shine(drum(0.098, 0.098, 0.006, 6), '#7d42e0', 1, 0, 0, Math.abs(z), [Math.PI / 2, 0, 0]).shine(slab(0.028, 0.07, 0.008), '#ffffff', 1.5, -0.03, -0.012, 0.036, [0, 0, 0.7]).shine(slab(0.028, 0.12, 0.008), '#ffffff', 1.5, 0.02, 0.006, 0.036, [0, 0, -0.6])
  }
  mark.put(key)
  // A signature of somebody else: a real one, but it has another shape and does not fit
  const other = new Group()
  new Pile().shine(drum(0.15, 0.15, 0.056, 4), '#37d6e6', 1.05, 0, 0, 0, [Math.PI / 2, 0, 0]).shine(drum(0.1, 0.1, 0.066, 4), '#1a5a86', 1, 0, 0, 0, [Math.PI / 2, 0, 0]).put(other)
  const cross = new Group()
  cross.position.y = 1.2
  new Pile().shine(slab(0.055, 0.25, 0.07), '#ff3f58', 1.8, 0, 0, 0, [0, 0, 0.785]).shine(slab(0.055, 0.25, 0.07), '#ff3f58', 1.8, 0, 0, 0, [0, 0, -0.785]).put(cross)
  moving.add(key, other, cross)
  // The light that reads the seal: it hangs at the gate and swings over the roof of the image
  const beam = new Group()
  beam.position.set(0, 0.82, -0.11)
  const fan = new BufferGeometry()
  fan.setAttribute('position', new BufferAttribute(new Float32Array([0, 0, 0, -0.15, -1, 0, 0.15, -1, 0]), 3))
  beam.add(new Mesh(fan, new MeshBasicMaterial({ color: '#ffc24d', transparent: true, opacity: 0.38, blending: AdditiveBlending, depthWrite: false, side: DoubleSide })))
  new Pile().shine(slab(0.3, 0.014, 0.014), '#ffe0a0', 2.4, 0, -1, 0).put(beam)
  moving.add(beam)
  const [opened, fitted, denied] = [new Spring(0, 2, 0.42), new Spring(0, 3.4, 0.4), new Spring(0, 3.4, 0.36)]
  let knock = false

  // The pods: every part is one call for all of them
  const parts = (shape: Pile) => {
    const group = new Group()
    shape.put(group)
    return (group.children as Mesh[]).map(({ geometry, material }) => {
      const mesh = new InstancedMesh(geometry, material, most)
      mesh.castShadow = mesh.receiveShadow = material === paint
      mesh.frustumCulled = false
      mesh.count = 0
      scene.add(mesh)
      return mesh
    })
  }
  const images = services.map((service) => {
    const shape = new Pile()
    container(shape, new Matrix4(), 1, service === 'backend' ? undefined : ['#3f9bff', '#2a68d0', '#7cbcff'])
    return parts(shape) as [InstancedMesh, InstancedMesh]
  })
  const seals = parts(new Pile().shine(drum(0.07, 0.066, 0.02, 6), '#ffc24d', 0.95, 0, 0.24, 0).shine(drum(0.045, 0.045, 0.006, 6), '#7d42e0', 1.2, 0, 0.252, 0))
  const forged = parts(new Pile().shine(drum(0.08, 0.076, 0.02, 4), '#37d6e6', 0.95, 0, 0.24, 0).shine(drum(0.05, 0.05, 0.006, 4), '#1a5a86', 1.2, 0, 0.252, 0))
  // A pod is a frame that waits for its image
  const frame = new Pile().add(slab(0.5, 0.014, 0.27), '#4a50a0', 0, -0.008, 0)
  for (const x of [-1, 1]) for (const z of [-1, 1]) frame.shine(slab(0.09, 0.016, 0.016), green, 1.3, x * 0.21, 0.004, z * 0.135).shine(slab(0.016, 0.016, 0.07), green, 1.3, x * 0.25, 0.004, z * 0.1).shine(slab(0.016, 0.1, 0.016), green, 1.3, x * 0.25, 0.05, z * 0.135)
  const frames = parts(frame)
  const own = [...images.flat(), ...seals, ...forged, ...frames]
  const { mesh: sheet, ...paper } = papers()
  scene.add(sheet)

  // Requests of real users to the backend in prod: small lights that hop from the front onto its pods, one after the other
  const drops = parts(new Pile().shine(chunk(0.045, 0.045, 0.045, { edge: 0.01 }), '#ffffff', 1, 0, 0, 0))
  const requests = Array.from({ length: 16 }, (_, index) => ({ since: -index * 0.11, pod: null as Pod | null, fails: false }))
  let sent = 0
  const [goal, blue, orange, red] = [new Vector3(), new Color('#8fc4ff'), new Color('#ffa03c'), new Color('#ff2f4a')]
  /** Seconds that a request falls, and that its answer is seen */
  const [falls, answers] = [0.95, 0.75]
  function traffic(delta: number) {
    const open = world.pods.filter(({ environment, service, phase }) => environment === 'prod' && service === 'backend' && phase === 'ready')
    for (const [index, one] of requests.entries()) {
      one.since += delta
      if (one.since > falls + answers) {
        one.since -= requests.length * 0.11
        one.pod = null
      }
      if (one.since < 0 || !open.length) continue
      if (!one.pod) {
        // In turn, so that one pod of four gets one request of four
        one.pod = open[sent++ % open.length]!
        const faulty = !!imageOf(world, 'backend', one.pod.version)?.faulty
        // As many as the simulation lets fail: a little less than half
        one.fails = faulty && sent % 9 < 4
      }
      const view = views.get(one.pod.id)
      if (!view) continue
      const fresh = one.pod.version !== world.apps.prod.backend.stable
      const [fall, after] = [Math.min(one.since / falls, 1), Math.max(one.since - falls, 0) / answers]
      goal.copy(view.image).y += 0.2
      const wide = ((index * 7) % 16) / 15 - 0.5
      matrix.makeTranslation(mix(island.x + 0.72 + wide * 1.5, goal.x, fall), mix(0.3, goal.y, fall) + Math.sin(fall * Math.PI) * 0.34 + (one.fails ? Math.sin(after * Math.PI * 0.8) * 0.42 : 0), mix(island.z + 1.5, goal.z, fall))
      const scale = after ? (one.fails ? 1.7 * (1 - after ** 3) : Math.max(1 - after * 4, 0)) : fresh ? 1.25 : 0.9
      matrix.scale(size.setScalar(Math.max(scale, 0.001)))
      for (const part of drops) {
        part.setMatrixAt(part.count, matrix)
        part.setColorAt(part.count, tint.copy(after && one.fails ? red : fresh ? orange : blue).multiplyScalar(after && one.fails ? 2.4 : 1.7))
        part.count++
      }
    }
  }

  const views = new Map<string, View>()
  let generation = -1
  const [matrix, spin, size, tint] = [new Matrix4(), new Quaternion(), new Vector3(), new Color()]
  const angle = new Euler(0, 0, 0, 'YXZ')
  const put = (mesh: InstancedMesh, light?: number) => {
    mesh.setMatrixAt(mesh.count, matrix)
    if (light !== undefined) mesh.setColorAt(mesh.count, tint.setScalar(light))
    mesh.count++
  }
  const heading = (way: Vector3) => Math.atan2(way.x, way.z) + Math.PI / 2

  function meet(pod: Pod): View {
    const taken = new Set([...views.values()].map(({ row }) => row))
    const row = Array.from({ length: most }, (_, at) => at).find((at) => !taken.has(at))!
    const view: View = { row, signer: null, written: '', spot: -1, squash: new Spring(0, 4.2, 0.3), badge: new Spring(pod.since > 1 ? 1 : 0, 3.2, 0.42), image: new Vector3(), frame: new Vector3(), landed: false }
    views.set(pod.id, view)
    return view
  }

  function show(pod: Pod, waiting: number, delta: number) {
    const view = views.get(pod.id) ?? meet(pod)
    const { phase, since, environment, service, version } = pod
    const { row, squash, badge, image, frame } = view
    const current = world.apps[environment][service].live.version === version
    if (view.written !== version + current) paper.write(row, version, current)
    view.written = version + current
    // The one that gives real users errors
    const { requests = 1, failed = 0 } = world.traffic.at(-1) ?? {}
    const fails = phase === 'ready' && environment === 'prod' && failed > requests * 0.02 && !!imageOf(world, service, version)?.faulty
    const says = fails ? 'failing' : phase
    if (phase !== 'refused') view.signer = imageOf(world, service, version)?.signedBy ?? null
    if (view.sign !== says) {
      paper.sign(row, says)
      if (fails) badge.speed = 9
      view.sign = says
    }
    if (view.phase !== phase) {
      badge.speed = view.phase ? 7 : 0
      if (phase === 'ready' && view.phase) squash.speed = 2.6
      view.phase = phase
      view.landed = false
    }
    const lands = phase === 'admission' ? beat.arrives : phase === 'pulling' ? beat.lands : Infinity
    if (!view.landed && since >= lands) {
      view.landed = true
      squash.speed = 1.8
    }
    let turn = 0
    let roll = 0
    let grown = 1
    let scale = sizes.pad
    let light: number
    const atGate = phase === 'admission' || phase === 'refused'
    if (!atGate && view.spot < 0) {
      const used = new Set(world.pods.filter((other) => other !== pod && other.environment === environment).map(({ id }) => views.get(id)?.spot))
      view.spot = 0
      while (used.has(view.spot)) view.spot++
    }
    const wait = gateAt - (stop + waiting * apart) / total
    if (atGate) {
      const share = phase === 'refused' ? 1 : ease(since, beat.leaves, beat.arrives)
      // `ease` can end a hair above 1, where a curve has no point
      const along = Math.min(share * (1 - (waiting * apart) / fetch.getLength()), 1)
      image.copy(fetch.getPointAt(along))
      // An older version stands in another row of the shelf
      if (version === '1.2.0') image.y += (shelf.rows.find((_, row) => row !== shelf.free)! - shelf.rows[shelf.free]!) * (1 - ease(share, 0, 0.3))
      image.y += Math.sin(share * Math.PI * 5) * 0.012
      frame.copy(above(wait, 0.06))
      turn = mix(0, heading(fetch.getTangentAt(Math.max(along, 0.02)).setY(0)), ease(share, 0.12, 0.34))
      roll = -Math.sin(share * Math.PI * 2) * 0.09
      scale = mix(sizes.shelf, sizes.gate, share)
      light = mix(1.35, 1, ease(since, beat.arrives, beat.scans))
      if (phase === 'refused') {
        // The bar pushes it back, and its light goes out
        const push = ease(since, 0, 0.3)
        image.addScaledVector(ahead, -0.1 * push).y += 0.035 * push
        roll = 0.17 * push * (1 + Math.sin(since * 22) * Math.exp(-since * 4))
        light = mix(1, 0.06, ease(since, 0.05, 0.5))
      }
    } else {
      const goal = spotOf(environment, view.spot)
      if (phase === 'pulling') {
        // Along the way until it is beside its field, and then up on it
        const leave = clamp((gate.x - goal.x) / (gate.x + 1.05), 0, 1) * (0.95 - gateAt) + gateAt + 0.05
        const [going, hop] = [ease(since, beat.goes, beat.hops), clamp((since - beat.hops) / (beat.lands - beat.hops), 0, 1)]
        const at = mix(wait, leave, going)
        image.copy(above(at, 0.06 + Math.sin(going * Math.PI) * 0.05)).lerp(goal, hop)
        image.y += hop * (1 - hop) * 1.9
        turn = heading(ways.pull.getTangentAt(at)) * (1 - ease(hop, 0, 1))
        roll = Math.sin(hop * Math.PI) * -0.16
        scale = mix(sizes.gate, sizes.pad, hop)
        light = mix(1, 0.18, ease(since, beat.lands, beat.lands + 0.5))
      } else {
        image.copy(goal)
        if (phase === 'starting') light = 0.18 + ease(since, 0, timing.starting) * 1.1 + Math.max(Math.sin(since * 16), 0) * 0.16
        else if (phase === 'ready') light = mix(2.4, 0.5, ease(since, 0, 4))
        else {
          light = mix(0.5, 0.04, ease(since, 0, 0.35))
          grown = 1 - ease(since, 0.5, timing.stopping - 0.05)
          image.y -= (1 - grown) * 0.12
        }
      }
      frame.copy(image)
    }
    const flat = squash.step(0, delta)
    // The frame opens when the pod is created
    const born = phase === 'admission' ? ease(since, 0, 0.35) + Math.sin(clamp(since / 0.5, 0, 1) * Math.PI) * 0.12 : grown
    matrix.compose(frame, spin.setFromEuler(angle.set(0, atGate ? heading(ways.pull.getTangentAt(wait)) : turn, atGate ? 0 : roll)), size.setScalar(Math.max((atGate ? sizes.gate : scale) * born, 0.001)))
    for (const part of frames) put(part)
    const seen = phase !== 'admission' || since > beat.leaves
    const high = scale * (1 - flat) * grown
    matrix.compose(image, spin.setFromEuler(angle.set(0, turn, roll)), size.set(scale * (1 + flat * 0.45) * grown, high, scale * (1 + flat * 0.45) * grown))
    if (seen && grown > 0.02) {
      const [steel, inside] = images[services.indexOf(service)]!
      put(steel)
      put(inside, light)
      // Only the seal of the pipeline fits the lock
      if (view.signer) for (const part of view.signer === 'pipeline' ? seals : forged) put(part)
      paper.label(row, matrix.clone().multiply(place(0, 0.115, 0.122)))
    }
    // At the gate the lock says how it goes, and the roof stays free for the seal
    const bubble = badge.step(phase === 'admission' && since > 1.3 ? 0 : 1, delta) * grown * mix(1.25, 0.8, clamp((sizes.shelf - scale) / (sizes.shelf - sizes.pad), 0, 1)) * (phase === 'admission' || phase === 'starting' ? 1 + Math.sin(since * 6) * 0.06 : fails ? 1.45 + Math.sin(since * 9) * 0.12 : 1)
    const under = atGate ? frame : image
    matrix.compose(new Vector3(under.x, under.y + 0.23 * (atGate ? sizes.gate : scale) + 0.1, under.z), spin.identity(), size.setScalar(Math.max(bubble, 0.001)))
    paper.badge(row, matrix)
  }

  /** The gate shows what Kyverno does with the first pod in the row */
  function guard(delta: number) {
    const pod = world.pods.find(({ phase, since }) => phase === 'pulling' && since < 2) ?? world.pods.find(({ phase }) => phase === 'refused') ?? world.pods.find(({ phase }) => phase === 'admission')
    const passes = pod?.phase === 'pulling'
    const refused = pod?.phase === 'refused'
    const asks = pod?.phase === 'admission'
    const since = pod?.since ?? 0
    const signer = pod && imageOf(world, pod.service, pod.version)?.signedBy
    const signed = signer === 'pipeline'
    bar.rotation.z = -Math.min(opened.step(passes && since < 1.75 ? 1 : 0, delta), 1.12) * 1.5
    if (refused && !knock) opened.speed = -1.6
    knock = refused

    const read = asks ? ease(since, beat.scans, beat.scanned) : 0
    beam.visible = asks && since > beat.scans - 0.12 && since < beat.scanned + 0.1
    // There and back over the roof, and it stays on the seal
    const sweep = -(stop - 0.11) + (0.24 * Math.cos(read * Math.PI * 2.5)) * (1 - ease(read, 0.75, 1))
    const drop = 0.82 - 0.06 - 0.23 * sizes.gate
    beam.rotation.x = Math.atan2(-sweep, drop)
    beam.scale.set(1, Math.hypot(sweep, drop), 1)

    // The seal is the key: its picture goes from the roof into the lock
    const fits = signed && ((asks && since > beat.scanned) || passes)
    const flown = asks ? ease(since, beat.scanned, beat.fits) : 1
    if (asks && since > beat.fits && since - delta <= beat.fits) fitted.speed = 5
    key.scale.setScalar(Math.max(fitted.step(fits ? mix(0.8, 1, flown) : 0, delta), 0.001))
    key.visible = key.scale.x > 0.02
    if (fits) {
      // Out through the gate and up in front of it, where everybody sees it
      key.position.set(0, mix(0.36, 1.2, flown), mix(-stop, 0, flown) + Math.sin(flown * Math.PI) * 0.6)
      key.rotation.set((1 - flown) * -1.5, Math.sin(flown * Math.PI) * 0.5, 0)
    }
    // It comes up to the lock, turns to find a way in, and falls back
    const tried = signer === 'somebody' && (asks || refused) ? (asks ? ease(since, beat.scanned, beat.scanned + 0.75) : 1 - ease(since, 0, 0.4)) : 0
    other.visible = tried > 0.02
    other.scale.setScalar(Math.max(tried, 0.001))
    other.position.set(0, mix(0.36, 1.2, tried), mix(-stop, 0.14, tried) + Math.sin(tried * Math.PI) * 0.5 + (asks && since > beat.scanned + 0.8 ? Math.abs(Math.sin(since * 11)) * 0.06 : 0))
    other.rotation.set(0, 0, asks && since > beat.scanned + 0.8 ? Math.sin(since * 9) * 0.35 : 0)
    cross.scale.setScalar(Math.max(denied.step(refused ? 1 : 0, delta), 0.001))
    cross.visible = cross.scale.x > 0.02
    const pulse = asks ? 1.1 + Math.sin(since * 7) * 0.5 : 1.3
    lights.color.set(refused ? '#ff3f58' : passes || (asks && signed && since > beat.fits) ? green : asks ? '#ffb35c' : '#7f78d8').multiplyScalar(refused || passes ? 2.2 : asks ? pulse : 0.9)
  }

  /** Brings the pods and the gate up to the moment */
  function step(delta: number) {
    if (generation !== world.generation) {
      generation = world.generation
      views.clear()
      for (const spring of [opened, fitted, denied]) spring.value = spring.speed = 0
    }
    for (const id of views.keys()) if (!world.pods.some((pod) => pod.id === id)) views.delete(id)
    for (const mesh of [...own, ...drops]) mesh.count = 0
    paper.clear()
    let waiting = 0
    // shortcut: a platform with more pods than `most` shows only the first of them, raise it when prod grows
    for (const pod of world.pods.slice(0, most)) show(pod, pod.phase === 'admission' || pod.phase === 'refused' ? waiting++ : 0, delta)
    traffic(delta)
    for (const mesh of [...own, ...drops]) {
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    }
    guard(delta)
  }
  return {
    step,
    /** Where the image of a pod is right now */
    imageAt: (pod: Pod) => views.get(pod.id)!.image,
  }
}
