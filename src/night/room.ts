import { type BufferGeometry, CatmullRomCurve3, Color, DirectionalLight, Group, HemisphereLight, Matrix4, Mesh, type MeshBasicMaterial, MeshStandardMaterial, type Object3D, PlaneGeometry, PointLight, Scene, Vector3 } from 'three'
import { environments, replicas, services, type World } from '../platform/world'
import { Actor } from './actor'
import { cluster } from './cluster'
import type { Looks } from './figure'
import { board, box, card, mono, type Opened, screen, sign, type Team, teams, text } from './screens'
import { chunk, dice, drum, glow, hull, joined, paint, painted, place, slab } from './solids'

type Turn = [number, number, number]
/** Collects what stands still, so that it is drawn at once */
export class Pile {
  private readonly dull: BufferGeometry[] = []
  private readonly bright: BufferGeometry[] = []
  private seed = 1
  place = new Matrix4()
  /** Everything that follows stands in this place */
  from(base: Matrix4) {
    this.place = base
    return this
  }
  add(shape: BufferGeometry, hex: string, x: number, y: number, z: number, turn?: Turn, vary = 0.05) {
    this.dull.push(painted(shape, hex, { vary, seed: this.seed++ }).applyMatrix4(place(x, y, z, turn)).applyMatrix4(this.place))
    return this
  }
  shine(shape: BufferGeometry, hex: string, bright: number, x: number, y: number, z: number, turn?: Turn) {
    this.bright.push(painted(shape, hex, { bright, vary: 0, seed: this.seed++ }).applyMatrix4(place(x, y, z, turn)).applyMatrix4(this.place))
    return this
  }
  put(parent: Object3D, shine: MeshBasicMaterial = glow) {
    if (this.dull.length) {
      const solid = new Mesh(joined(this.dull), paint)
      solid.castShadow = solid.receiveShadow = true
      parent.add(solid)
    }
    if (this.bright.length) parent.add(new Mesh(joined(this.bright), shine))
  }
}

/** Where each team works: x, z and how far it turns towards the middle */
export const stations: Record<Team, [x: number, z: number, turn: number]> = {
  developers: [-4.15, 1.1, 0.72],
  build: [-2.7, -1.4, 0.3],
  security: [0, -2.15, 0],
  release: [2.7, -1.4, -0.3],
  operations: [4.15, 1.1, -0.72],
}
export const placeOf = (team: Team) => {
  const [x, z, turn] = stations[team]
  return place(x, 0, z, [0, turn, 0])
}
const back = -5
const [navy, purple, steel, wood] = ['#1d1f47', '#2f2660', '#3a3f78', '#5a4390']

const people: { team: Team; x: number; looks: Looks }[] = [
  { team: 'developers', x: -0.56, looks: { skin: '#e9b08c', hair: 'bun', hairColour: '#7a3422', clothes: 'hoodie', colour: '#38b8cc', glasses: true, seed: 3 } },
  { team: 'developers', x: 0.56, looks: { skin: '#8d5a3e', hair: 'flat', hairColour: '#1e1722', clothes: 'jumper', colour: '#2f8fb8', under: '#f0c987', seed: 9 } },
  { team: 'build', x: -0.56, looks: { skin: '#f0bd98', hair: 'beanie', hairColour: '#a5522a', clothes: 'vest', colour: '#4a72e8', under: '#d8d5ea', beard: true, wide: 1.1, seed: 5 } },
  { team: 'build', x: 0.56, looks: { skin: '#c98a62', hair: 'tail', hairColour: '#2b1c2a', clothes: 'hoodie', colour: '#5b8cff', headset: true, seed: 12 } },
  { team: 'security', x: -0.6, looks: { skin: '#f3c9ab', hair: 'curls', hairColour: '#8a4a2c', clothes: 'coat', colour: '#8a5be0', glasses: false, seed: 21 } },
  { team: 'security', x: 0.6, looks: { skin: '#c08a66', hair: 'scarf', hairColour: '#2a1a22', clothes: 'coat', colour: '#6d49c9', under: '#f3dcc0', glasses: true, seed: 26 } },
  { team: 'release', x: -0.56, looks: { skin: '#f3c7a4', hair: 'swept', hairColour: '#e0a63e', clothes: 'shirt', colour: '#e2508f', under: '#efe6f2', seed: 33 } },
  { team: 'release', x: 0.56, looks: { skin: '#7a4a35', hair: 'bob', hairColour: '#241b35', clothes: 'jumper', colour: '#ff6fae', under: '#fff0dc', seed: 38 } },
  { team: 'operations', x: -0.56, looks: { skin: '#e2a47c', hair: 'bald', hairColour: '#3b2a33', clothes: 'vest', colour: '#3fa968', under: '#22305c', beard: true, headset: true, wide: 1.12, seed: 44 } },
  { team: 'operations', x: 0.56, looks: { skin: '#f0b994', hair: 'bob', hairColour: '#8b2f4c', clothes: 'hoodie', colour: '#5fd38a', seed: 47 } },
]

/** An image: a shipping container that glows from inside. `bright` is how much. */
export function container(pile: Pile, matrix: Matrix4, bright: number, [inside, steel, frame] = ['#ff8420', '#e8571c', '#ffa04d']) {
  const [w, h, d] = [0.44, 0.23, 0.22]
  const before = pile.place
  pile.from(before.clone().multiply(matrix))
  pile.shine(slab(w - 0.03, h - 0.03, d - 0.03), inside, bright, 0, h / 2, 0)
  for (let rib = 0; rib < 8; rib++) {
    const x = -w / 2 + 0.05 + rib * 0.0486
    for (const side of [-1, 1]) pile.add(slab(0.028, h - 0.04, 0.016), steel, x, h / 2, side * (d / 2 - 0.008))
    pile.add(slab(0.034, 0.012, d - 0.03), steel, x, h - 0.006, 0)
  }
  for (const side of [-1, 1]) for (const door of [-1, 1]) {
    pile.add(slab(0.014, h - 0.05, 0.08), steel, side * (w / 2 - 0.008), h / 2, door * 0.045)
    pile.add(slab(0.012, h - 0.06, 0.012), frame, side * (w / 2 + 0.002), h / 2, door * 0.025)
  }
  for (const x of [-1, 1]) for (const z of [-1, 1]) pile.add(slab(0.03, h, 0.03), frame, x * (w / 2 - 0.013), h / 2, z * (d / 2 - 0.013))
  for (const y of [0.012, h - 0.012]) {
    for (const z of [-1, 1]) pile.add(slab(w, 0.026, 0.028), frame, 0, y, z * (d / 2 - 0.013))
    for (const x of [-1, 1]) pile.add(slab(0.028, 0.026, d), frame, x * (w / 2 - 0.013), y, 0)
  }
  pile.from(before)
}

function desk(pile: Pile, colour: string, seats: readonly number[], team: Team) {
  const [w, d, y] = [2.35, 0.72, 0.58]
  const roll = dice(team.length * 13)
  pile.add(chunk(w, 0.07, d, { edge: 0.018 }), wood, 0, y - 0.035, 0.22, undefined, 0.03)
  pile.add(chunk(w - 0.16, 0.4, 0.06, { edge: 0.015 }), navy, 0, 0.32, 0.46)
  for (const side of [-1, 1]) pile.add(chunk(0.09, 0.5, d - 0.1, { edge: 0.016 }), steel, side * (w / 2 - 0.08), 0.26, 0.22)
  pile.shine(slab(w - 0.2, 0.018, 0.012), colour, 1.7, 0, 0.13, 0.495)
  for (const x of seats) {
    // A laptop with its back to the visitor
    pile.add(chunk(0.4, 0.022, 0.24, { edge: 0.006 }), '#4b508c', x, y + 0.012, 0.16)
    pile.shine(slab(0.34, 0.004, 0.13), '#6f86ff', 0.55, x, y + 0.024, 0.13)
    pile.add(chunk(0.4, 0.23, 0.018, { edge: 0.006 }), '#4b508c', x, y + 0.115, 0.305, [0.22, 0, 0])
    pile.shine(drum(0.026, 0.026, 0.004, 6), colour, 1.8, x, y + 0.12, 0.319, [Math.PI / 2 + 0.22, 0, 0])
  }
  // Mugs, papers and what else lies around
  const mug = (x: number, z: number, hex: string) => {
    pile.add(drum(0.042, 0.05, 0.1, 8), hex, x, y + 0.05, z)
    pile.add(slab(0.012, 0.05, 0.035), hex, x + 0.055, y + 0.05, z)
  }
  if (team !== 'security') mug(seats[0]! + 0.32, 0.36, '#f0ddc8')
  for (let sheet = 0; sheet < 3; sheet++) pile.add(slab(0.17, 0.006, 0.23), '#cfcbe6', w / 2 - 0.22 + roll() * 0.03, y + 0.005 + sheet * 0.007, 0.28, [0, roll() * 0.5 - 0.2, 0])
}

export const mugShape = (hex: string) => new Pile().add(drum(0.042, 0.05, 0.1, 8), hex, 0, 0.05, 0).add(slab(0.012, 0.05, 0.035), hex, 0.055, 0.05, 0)
function chair() {
  const pile = new Pile()
  pile.add(chunk(0.44, 0.07, 0.42, { edge: 0.02 }), purple, 0, 0.3, -0.02)
  pile.add(chunk(0.42, 0.5, 0.07, { top: 0.88, edge: 0.022 }), purple, 0, 0.62, -0.25, [-0.12, 0, 0])
  pile.add(drum(0.04, 0.04, 0.24, 6), '#15152f', 0, 0.15, -0.02)
  for (let foot = 0; foot < 5; foot++) pile.add(slab(0.22, 0.03, 0.04), '#15152f', Math.cos(foot * 1.257) * 0.11, 0.035, -0.02 - Math.sin(foot * 1.257) * 0.11, [0, foot * 1.257, 0])
  const group = new Group()
  pile.put(group)
  return group.children[0] as Mesh
}

/** A lamp whose light falls on one face */
function lamp(pile: Pile, x: number, side: number) {
  const y = 0.58
  pile.add(drum(0.085, 0.07, 0.03, 8), '#6a5ab8', x, y + 0.015, 0.36)
  pile.add(slab(0.022, 0.3, 0.022), '#6a5ab8', x, y + 0.16, 0.36, [0, 0, side * 0.12])
  pile.add(drum(0.105, 0.05, 0.12, 8), '#6a5ab8', x + side * 0.03, y + 0.33, 0.35, [0, 0, side * 0.5])
  pile.shine(drum(0.09, 0.09, 0.012, 8), '#ffb45e', 4, x + side * 0.058, y + 0.275, 0.35, [0, 0, side * 0.5])
}

function plant(pile: Pile, x: number, z: number, size: number, seed: number) {
  const roll = dice(seed)
  pile.add(chunk(0.34 * size, 0.34 * size, 0.34 * size, { top: 1.25, edge: 0.04 }), '#4c3f8f', x, 0.17 * size, z)
  for (let leaf = 0; leaf < 13; leaf++) {
    const [angle, out] = [leaf * 2.4, 0.35 + roll() * 0.55]
    const tall = (0.75 + roll() * 0.5) * size
    pile.add(hull([new Vector3(0, 0, 0), new Vector3(0.09 * size, tall * 0.55, 0.02), new Vector3(-0.09 * size, tall * 0.55, 0.02), new Vector3(0, tall * 0.5, -0.03), new Vector3(0, tall, 0.12 * size)]), ['#1f6f6a', '#27807a', '#2a5f86'][leaf % 3]!, x, 0.32 * size, z, [out, angle, 0], 0.12)
  }
}

/** Night outside: dark houses with lit windows, far away */
function city(scene: Scene) {
  const roll = dice(77)
  const pile = new Pile()
  const sky = new PlaneGeometry(70, 26, 1, 6)
  const shades = [new Color('#0a0c3a'), new Color('#1220a0')]
  const values: number[] = []
  for (let point = 0; point < sky.getAttribute('position').count; point++) values.push(...shades[0]!.clone().lerp(shades[1]!, 1 - Math.min(Math.max((sky.getAttribute('position').getY(point) + 13) / 26, 0), 1)).multiplyScalar(0.42).toArray())
  sky.setAttribute('color', new PlaneGeometry(70, 26, 1, 6).getAttribute('position').clone())
  sky.getAttribute('color').array.set(values)
  const heaven = new Mesh(sky, glow)
  heaven.position.set(0, 9, -34)
  scene.add(heaven)
  for (let house = 0; house < 30; house++) {
    const z = -14 - (house % 3) * 6
    const x = -21 + house * 1.45 + roll() * 0.8
    const [w, h] = [1.6 + roll() * 1.7, 3.5 + roll() * 6.5 + (house % 3) * 1.5]
    pile.shine(slab(w, h, 0.5), ['#0b0d2c', '#0d1036', '#101445'][house % 3]!, 1, x, h / 2 - 2, z)
    const warm = roll() > 0.25
    for (let row = 0; row < h / 0.42 - 1; row++) for (let column = 0; column < w / 0.3 - 1; column++) {
      if (roll() < 0.6) continue
      pile.shine(slab(0.13, 0.17, 0.02), warm ? '#ffc56b' : '#9db4ff', 0.12 + roll() * 0.3, x - w / 2 + 0.25 + column * 0.3, row * 0.42 - 1.7, z + 0.3)
    }
  }
  for (let star = 0; star < 90; star++) pile.shine(slab(0.05, 0.05, 0.01), '#cfd6ff', 0.2 + roll() * 0.4, -30 + roll() * 60, 5 + roll() * 13, -33)
  pile.put(scene)
}

function hall(scene: Scene) {
  const pile = new Pile()
  const roll = dice(5)
  // The windows go from wall to wall
  for (let post = -5; post <= 5; post++) pile.add(chunk(0.12, 5.4, 0.16, { edge: 0.02 }), '#14153a', post * 1.9, 2.7, back)
  for (const y of [0.1, 3.35, 5.2]) pile.add(chunk(19.2, y < 1 ? 0.4 : 0.12, 0.18, { edge: 0.02 }), '#14153a', 0, y, back)
  for (const side of [-1, 1]) {
    pile.add(slab(0.2, 5.4, 9), '#1b1840', side * 8.6, 2.7, -0.7)
    for (let panel = 0; panel < 6; panel++) pile.add(chunk(0.1, 4.6, 1.2, { edge: 0.03 }), '#251f55', side * 8.48, 2.5, -4.3 + panel * 1.35)
    plant(pile, side * 7.4, -4.1, 1.3, side + 4)
  }
  plant(pile, -1.42, -4.3, 1, 12)
  plant(pile, 1.42, -4.3, 1.05, 15)
  plant(pile, -7.2, 2.3, 1.15, 19)
  // Lamps that hang from the ceiling are not lit, only their rims are
  for (const x of [-4.2, 0, 4.2]) {
    pile.add(slab(0.02, 1.2, 0.02), '#0d0d26', x, 4.9, -0.8)
    pile.add(drum(0.42, 0.16, 0.24, 8), '#2b2560', x, 4.25, -0.8)
    pile.shine(drum(0.36, 0.36, 0.012, 8), '#8d6bff', 1.3, x, 4.125, -0.8)
  }
  pile.put(scene)
  // The floor: large plates that shine a little
  const plates: BufferGeometry[] = []
  // The rows in front of the desks are only in the picture of a tall window
  for (const [from, to] of [[-5, 5], [5, 13]] as const) for (let x = -8; x < 8; x++) for (let z = from; z < to; z++) plates.push(painted(chunk(1.1, 0.06, 1.1, { edge: 0.012 }), roll() > 0.5 ? '#33275a' : '#3b2c5e', { vary: 0.02, seed: x * 31 + z }).applyMatrix4(place(x * 1.12 + 0.56, -0.03, z * 1.12 + 0.6)))
  const floor = new Mesh(joined(plates), new MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.42, metalness: 0.1 }))
  floor.receiveShadow = true
  scene.add(floor)
}

const front = (team: Team, x = 0, z = 1.02) => new Vector3(x, 0, z).applyMatrix4(placeOf(team))
const curve = (points: Vector3[]) => new CatmullRomCurve3(points, false, 'centripetal')
/** Where the registry stands, beside Security, and where a new image goes in it */
export const shelf = { x: 1.53, z: -0.3, wide: 0.66, rows: [0.2, 0.54, 0.88, 1.22], free: 2 }
export const ways = {
  /** The image goes from team to team, and ends on the shelf */
  image: curve([front('developers', 0.2), front('build', -0.4, 1.12), front('security', -0.7), front('security', 0.7), new Vector3(1.52, 0, -1.75)]),
  /** Only its version goes on: to Release, into Git, and to Operations, who look there */
  version: curve([new Vector3(1.78, 0, -1.85), front('release', -0.4, 1.0), front('release', 0.6, 1.05), new Vector3(2.2, 0, 1.75), new Vector3(2.85, 0, 2.15), front('operations', 0.1, 1.05)]),
  /** And then the cluster fetches the image from the shelf, through the gate */
  pull: curve([new Vector3(1.42, 0, -1.4), new Vector3(1.4, 0, -0.5), new Vector3(0.95, 0, 0.35), new Vector3(-0.1, 0, 0.72), new Vector3(-1.05, 0, 1.0)]),
}
export type Way = keyof typeof ways

/** Arrows on the floor. The brightness of each way can change. */
function trails(scene: Scene) {
  const colours = { image: '#ff9a3c', version: '#ff7fc0', pull: '#ffb46a' }
  return Object.fromEntries((Object.keys(ways) as Way[]).map((name) => {
    const pile = new Pile()
    const way = ways[name]
    const [total, gap] = [way.getLength(), name === 'version' ? 0.21 : 0.27]
    for (let step = 0; step * gap < total; step++) {
      const [point, ahead] = [way.getPointAt((step * gap) / total), way.getTangentAt((step * gap) / total)]
      const big = name === 'version' ? 0.62 : 1
      const arrow = hull([-1, 1].flatMap((y) => [new Vector3(-0.1 * big, y * 0.004, -0.04), new Vector3(0.1 * big, y * 0.004, -0.04), new Vector3(-0.1 * big, y * 0.004, -0.085), new Vector3(0.1 * big, y * 0.004, -0.085), new Vector3(0, y * 0.004, 0.085 * big)]))
      pile.shine(arrow, colours[name], 1, point.x, 0.012, point.z, [0, Math.atan2(ahead.x, ahead.z), 0])
    }
    const material = glow.clone()
    material.color.setScalar(0.3)
    pile.put(scene, material)
    return [name, material]
  })) as Record<Way, MeshBasicMaterial>
}

/** Amazon ECR: open on the side of Security, so that somebody can push an image in */
function registry(scene: Scene, world: World) {
  const pile = new Pile().from(placeOf('security').multiply(place(shelf.x, 0, shelf.z)))
  const { wide, rows } = shelf
  for (const x of [-1, 1]) for (const z of [-1, 1]) pile.add(chunk(0.035, 1.66, 0.035, { edge: 0.006 }), '#5b62b8', x * (wide / 2 - 0.018), 0.83, z * 0.17)
  for (const y of [...rows, 1.6]) {
    pile.add(chunk(wide, 0.03, 0.38, { edge: 0.008 }), '#454b9c', 0, y - 0.015, 0)
    pile.shine(slab(wide - 0.06, 0.008, 0.008), '#ffb46a', 1.1, 0, y - 0.03, 0.19)
  }
  pile.add(chunk(wide + 0.04, 0.22, 0.4, { edge: 0.03 }), '#2f3377', 0, 1.72, 0)
  // What dev and prod run of the backend, and one of the frontend
  const old = world.images.filter(({ service, tag }) => tag !== null && (service === 'backend' || tag === '1.2.0')).reverse()
  rows.filter((_, index) => index !== shelf.free).forEach((y, index) => {
    const image = old[index]!
    container(pile, place(-0.0, y, 0).multiply(new Matrix4().makeScale(1.2, 1.05, 1.2)), 0.5, image.service === 'backend' ? undefined : ['#3f9bff', '#2a68d0', '#7cbcff'])
    const label = card([image.tag!], 0.3, 0.075)
    label.applyMatrix4(placeOf('security').multiply(place(shelf.x, y + 0.13, shelf.z + 0.142)))
    ;(label.material as MeshBasicMaterial).color.setScalar(0.62)
    scene.add(label)
  })
  pile.put(scene)
  const name = sign('ECR', 0.2, { bright: 1.25, colour: '#ffd9a8' })
  name.applyMatrix4(placeOf('security').multiply(place(shelf.x, 1.72, shelf.z + 0.203)))
  scene.add(name)
}

/** The GitOps repo: a board that says which version each environment should run */
export const repo = { x: 2.35, z: 2.45, turn: -0.12 }
function gitops(scene: Scene) {
  const stand = new Group()
  stand.applyMatrix4(place(repo.x, 0, repo.z, [0, repo.turn, 0]).scale(new Vector3(0.9, 0.9, 0.9)))
  scene.add(stand)
  const pile = new Pile()
  pile.add(chunk(0.92, 1.12, 0.12, { edge: 0.035 }), '#4b3a9a', 0, 0.98, 0)
  pile.add(chunk(0.5, 0.42, 0.16, { top: 0.8, edge: 0.03 }), '#2f2660', 0, 0.21, 0)
  pile.shine(slab(0.86, 0.014, 0.012), '#ff7fc0', 1.4, 0, 0.43, 0.064)
  // A branch that leaves the line and comes back, as every Git user draws it
  for (const [x, y] of [[-0.12, 1.66], [-0.12, 1.86], [0.12, 1.8]] as const) pile.shine(drum(0.038, 0.038, 0.03, 8), '#ff9cd0', 1.5, x, y, 0, [Math.PI / 2, 0, 0])
  pile.add(slab(0.022, 0.3, 0.022), '#ff7fc0', -0.12, 1.7, 0)
  pile.add(slab(0.022, 0.25, 0.022), '#ff7fc0', 0, 1.74, 0, [0, 0, -1.05])
  pile.put(stand)
  const face = board(0.82, 1.0)
  face.mesh.applyMatrix4(place(0, 0.99, 0.0625))
  face.mesh.userData.words = [{ name: 'the title GitOps repo', box: [-0.28, 0.375, 0.28, 0.47] }]
  // Operations sit behind it, and read it as well
  const back = face.mesh.clone()
  back.applyMatrix4(place(0, 0, 0, [0, Math.PI, 0]))
  stand.add(face.mesh, back)
  const draw = (world: World) =>
    face.draw(JSON.stringify(world.git), (pen, w, h) => {
      text(pen, 'GitOps repo', w / 2, h * 0.115, h * 0.1, { align: 'center', weight: 700 })
      environments.forEach((environment, index) => {
        const y = h * (0.165 + index * 0.278)
        box(pen, w * 0.03, y, w * 0.94, h * 0.255, '#1a1546', 18)
        text(pen, environment, w * 0.08, y + h * 0.085, h * 0.07, { colour: '#cfc6ff' })
        const pods = replicas[environment].backend
        text(pen, pods === 1 ? '1 pod' : `${pods} pods`, w * 0.92, y + h * 0.083, h * 0.056, { colour: '#cfc6ff', align: 'right', weight: 500 })
        services.forEach((service, line) => {
          box(pen, w * (0.08 + line * 0.44), y + h * 0.115, w * 0.41, h * 0.115, service === 'backend' ? '#ffdcb8' : '#cfe4ff', 10)
          text(pen, world.git[environment][service].replace('main-', ''), w * (0.285 + line * 0.44), y + h * 0.19, h * 0.056, { colour: '#1c1440', align: 'center', font: mono })
        })
      })
    })
  /** `slot` is where the version of the backend stands on it, in the line of an environment */
  return { stand, draw, slot: (line: number) => new Vector3(0.185, 1.153 - line * 0.278, 0.075) }
}

/** Who owns what: a sign and a bar of light over the screens of each team */
function owners(scene: Scene) {
  const pile = new Pile()
  const over = (team: Team, colour: string) => pile.from(placeOf(team)).shine(slab(2.62, 0.03, 0.03), colour, 1.25, 0, 3.06, -1.3)
  over('developers', '#4fdcec')
  for (const team of ['build', 'security', 'release', 'operations'] as const) over(team, '#a98bff')
  pile.put(scene)
  for (const [words, team, colour] of [['bookstore-team', 'developers', '#8cecf6'], ['platform-team', 'security', '#cbb8ff']] as const) {
    const name = sign(words, 0.36, { colour, bright: 1.25 })
    name.applyMatrix4(placeOf(team).multiply(place(0, 3.3, -1.29)))
    scene.add(name)
  }
}

/** Builds the room. What moves in it is handed out. */
export function build(world: World) {
  const scene = new Scene()
  scene.background = new Color('#04051a')
  city(scene)
  hall(scene)
  const trail = trails(scene)
  registry(scene, world)
  const plan = gitops(scene)
  owners(scene)
  const pods = cluster(scene, world)

  const actors = {} as Record<Team, [Actor, Actor]>
  const duck = new Group()
  const button = { group: new Group(), light: glow.clone() }
  const screens = (Object.keys(stations) as Team[]).map((team) => {
    const matrix = placeOf(team)
    const pile = new Pile().from(matrix)
    const { colour, name } = teams[team]
    const own = people.filter((one) => one.team === team)
    const seats = own.map(({ x }) => x)
    desk(pile, colour, seats, team)
    // The big screen behind them
    const [w, h] = [2.5, 1.72]
    pile.add(chunk(w + 0.12, h + 0.12, 0.09, { edge: 0.03 }), '#191a45', 0, 2.05, -1.32)
    for (const side of [-1, 1]) pile.add(chunk(0.09, 1.3, 0.09, { edge: 0.02 }), '#191a45', side * 0.85, 0.65, -1.36)
    pile.shine(slab(w + 0.02, 0.016, 0.02), colour, 1.5, 0, 1.165, -1.27)
    const wall = screen(team, w, h)
    wall.mesh.applyMatrix4(matrix.clone().multiply(place(0, 2.05, -1.268)))
    scene.add(wall.mesh)
    const label = sign(name, 0.17, { bright: 1.05 })
    label.applyMatrix4(matrix.clone().multiply(place(0, 0.33, 0.493)))
    scene.add(label)
    if (team !== 'security') for (const [index, x] of seats.entries()) {
      const side = index ? -1 : 1
      lamp(pile, x - side * 0.36, side)
      const light = new PointLight('#ff9d55', 1.7, 2.6, 2)
      light.position.set(x - side * 0.56, 0.95, 0.26).applyMatrix4(matrix)
      scene.add(light)
    }
    // The screen throws its light on hair and shoulders
    const shine = new PointLight(colour, 2.6, 4.2, 2)
    shine.position.set(0, 1.75, -0.95).applyMatrix4(matrix)
    scene.add(shine)
    if (team === 'developers') {
      // Somebody to talk to about bugs
      duck.applyMatrix4(matrix.clone().multiply(place(0, 0.58, 0.42)))
      new Pile().add(chunk(0.11, 0.075, 0.14, { top: 0.8, edge: 0.022 }), '#ffd23f', 0, 0.04, 0).add(chunk(0.08, 0.08, 0.08, { edge: 0.022 }), '#ffd23f', 0, 0.11, 0.035).add(chunk(0.045, 0.018, 0.04, { edge: 0.004 }), '#ff7a2a', 0, 0.1, 0.085).put(duck)
      scene.add(duck)
    }
    if (team === 'release') {
      // The button for prod, which waits for the visitor
      pile.add(chunk(0.3, 0.06, 0.3, { edge: 0.016 }), '#ffd77a', 0, 0.61, 0.3)
      button.group.applyMatrix4(matrix.clone().multiply(place(0, 0.665, 0.3)))
      new Pile().shine(drum(0.1, 0.085, 0.06, 8), '#ff3f7e', 1.5, 0, 0, 0).put(button.group, button.light)
      scene.add(button.group)
    }
    pile.put(scene)
    actors[team] = own.map(({ x, looks }) => new Actor(scene, matrix, looks, x, chair(), new Vector3(x, 0.72, 0.24).applyMatrix4(matrix))) as [Actor, Actor]
    return wall
  })

  // Dust in the air
  const dust: BufferGeometry[] = []
  const roll = dice(99)
  for (let speck = 0; speck < 70; speck++) dust.push(painted(chunk(0.011, 0.011, 0.011, { edge: 0.003 }), '#ffb870', { bright: 0.3 + roll() * 0.7, vary: 0 }).applyMatrix4(place(-6 + roll() * 12, 0.5 + roll() * 2.6, -3.6 + roll() * 7.5)))
  scene.add(new Mesh(joined(dust), glow))

  // Night: blue from the windows, violet from the room. Little red in both, or the shaded side of a face turns pink.
  const sky = new HemisphereLight('#5650b4', '#3c2474', 1.2)
  scene.add(sky)
  const moon = new DirectionalLight('#6470e6', 1.4)
  moon.position.set(-5, 8, -7)
  moon.castShadow = true
  moon.shadow.mapSize.set(2048, 2048)
  Object.assign(moon.shadow.camera, { left: -10, right: 10, top: 8, bottom: -8, near: 1, far: 26 })
  moon.shadow.bias = -0.0006
  moon.shadow.normalBias = 0.02
  scene.add(moon, moon.target)
  const fill = new DirectionalLight('#6a48dc', 0.7)
  fill.position.set(5, 4, 9)
  scene.add(fill)

  // Something broke: the cool light of the room turns red, and the lamps on the desks stay warm
  const lights = [[sky.color, '#a82a4c'], [sky.groundColor, '#5a1238'], [fill.color, '#ff2f4f']].map(([light, red]) => ({ light: light as Color, calm: (light as Color).clone(), red: new Color(red) }))

  let next = 0
  let turn = false
  /** What the visitor opened on the screen of Operations */
  const opened: Opened = { tool: null, errors: false, line: null }
  const release = Object.keys(stations).indexOf('release')
  return {
    scene, actors, trail, duck, pods, plan, button, opened,
    /** 0 is an ordinary night, and 1 is an alarm */
    alarm(share: number) {
      for (const { light, calm, red } of lights) light.lerpColors(calm, red, share)
      fill.intensity = 0.7 + share * 1.1
    },
    /** Brings the screens up to date, one with each call, because each is a large picture */
    draw() {
      plan.draw(world)
      // While freight moves on the map, every second picture is the map, so that it does not jump
      const moves = world.promotions.some(({ step, environment, since }) => step === 'update' || (environment === 'prod' && step === 'sync' && since < 1.2))
      screens[(turn = !turn) && moves ? release : next++ % screens.length]!.draw(world, opened)
    },
    drawAll() {
      plan.draw(world)
      for (const one of screens) one.draw(world, opened)
    },
  }
}
