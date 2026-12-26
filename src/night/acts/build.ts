import { type BufferGeometry, Color, Euler, Group, InstancedMesh, Matrix4, type MeshBasicMaterial, Quaternion, Vector3 } from 'three'
import { type Actor, clamp, ease, mix, type Point, Spring, Tool } from '../actor'
import { large } from '../cargo'
import { building, merged, security } from '../journey'
import { container, Pile, placeOf } from '../room'
import { board, mono, sign, text } from '../screens'
import { type Act, at, mergeChange, near, type Shot, type Show, top, type Triple, want } from '../show'
import { chunk, dice, glow, paint, painted, place, slab } from '../solids'
import { tagOf } from '../../platform/world'

const d = (x: number, y: number, z: number) => at('developers', x, y, z)
const b = (x: number, y: number, z: number) => at('build', x, y, z)
/** Build has the code */
const caught = 4.42
/** Something heavy meets the desk of Build: the frame, the packages, the walls and the roof */
const lands = { frame: 9.75, packs: 10.3, walls: 11.72, roof: 12.22 } as const
const dropped = 11.02
const flare = new Color('#ff9a55')
const cold = new Color('#4fd8ff')

/** Sorts the parts of a container into piles, so that they are exactly the parts of the finished one */
class Kit extends Pile {
  readonly frame = new Pile()
  readonly walls = [new Pile(), new Pile()] as const
  readonly roof = new Pile()
  override add(shape: BufferGeometry, hex: string, x: number, y: number, z: number) {
    const part = y > 0.2 ? this.roof : y < 0.02 || (Math.abs(x) > 0.2 && Math.abs(z) > 0.09) ? this.frame : this.walls[x < 0 ? 0 : 1]
    part.add(shape, hex, x, y, z)
    return this
  }
}

/** Developers merge a change, and Build makes an image of it. Ends with the image in the hands of the one who throws it to Security. */
export function buildAct(show: Show): Act {
  const { world, room, cargo } = show
  const { scene, actors, trail, duck } = room
  const [author, reviewer] = actors.developers
  const [packer, thrower] = actors.build
  const [trivy, cosign] = actors.security

  // The key that merges, which is as big as the decision
  const cap = new Group()
  const word = sign('Merge', 0.075, { bright: 1.3 })
  word.applyMatrix4(place(0, 0.032, 0, [-Math.PI / 2, 0, 0]))
  cap.add(word)
  new Pile().add(chunk(0.27, 0.06, 0.15, { top: 0.9, edge: 0.012 }), '#7c4dff', 0, 0, 0).put(cap)
  const button = new Group()
  button.applyMatrix4(placeOf('developers').multiply(place(0, top + 0.045, 0.13, [0.5, 0, 0])))
  button.add(cap)
  new Pile().add(chunk(0.32, 0.05, 0.2, { edge: 0.014 }), '#20203a', 0, -0.03, 0).put(button)
  scene.add(button)

  // The change: a few lines of code and the number of the commit
  const change = new Group()
  const page = board(0.2, 0.15, 480)
  const shine = page.mesh.material as MeshBasicMaterial
  shine.color.setScalar(1.35)
  page.mesh.position.z = 0.0125
  const behind = page.mesh.clone()
  behind.position.z *= -1
  behind.rotation.y = Math.PI
  change.add(page.mesh, behind)
  new Pile().shine(chunk(0.214, 0.164, 0.022, { edge: 0.006 }), '#4fd8ff', 1.7, 0, 0, 0).put(change)
  scene.add(change)
  const [spot, turned, seen] = [new Vector3(), new Quaternion(), new Quaternion()]
  const ear = () => packer.bone('head').localToWorld(new Vector3(0.33, 0.24, 0.05))
  const still = b(-0.5, 0.86, 0.12)
  const shown = b(-0.02, 1.0, 0.16)
  /** Where the change is, and when */
  const path: [time: number, where: Point][] = [
    [merged, d(0, 0.62, 0.13)], [3.78, d(0, 1.08, 0.13)], [caught, b(-0.5, 1.02, 0.18)], [4.64, still], [5.95, still], [6.3, shown], [7.3, shown],
    [7.68, ear], [10.36, ear], [10.68, b(-0.06, 1.08, 0.02)], [10.82, b(-0.04, 1.1, 0.02)], [dropped, b(0, 0.87, 0)],
  ]

  // What npm brings
  const roll = dice(31)
  const rests = [...[-0.04, 0.09].flatMap((z) => [-0.25, -0.125, 0, 0.125, 0.25].map((x) => [x, 0, z])), ...[-0.18, -0.05, 0.08, 0.2].map((x) => [x, 1, 0.03]), [-0.07, 2, 0.02], [0.06, 2, 0.04], [0, 3, 0.03]]
    .map(([x, layer, z], index) => ({ x: x! + (roll() - 0.5) * 0.02, y: top + 0.043 + layer! * 0.084, z: z! + (roll() - 0.5) * 0.02, turn: (roll() - 0.5) * 0.7, lands: 4.86 + index * 0.05 }))
  /** The last one does not find the desk */
  const stray = 5.78
  const parcels = new InstancedMesh(painted(chunk(0.105, 0.084, 0.105, { edge: 0.01 }), '#ffffff'), paint, rests.length + 1)
  for (let one = 0; one < parcels.count; one++) parcels.setColorAt(one, new Color(['#e0503c', '#f0a35a', '#d8c3a5', '#c23b57', '#e8854a'][one % 5]))
  parcels.castShadow = parcels.receiveShadow = true
  parcels.frustumCulled = false
  scene.add(parcels)
  const swept = 7.76

  // What the pipeline of the backend really checks: that every module parses
  const ticks = ['index.js', 'models', 'routes'].map((name, index) => {
    const tick = sign(`✓ ${name}`, 0.066, { colour: '#7df0b2', bright: 1.25 })
    tick.applyMatrix4(placeOf('build').multiply(place(0, 1.15 + index * 0.08, 0.14)))
    scene.add(tick)
    return { tick, size: new Spring(0, 4, 0.45), from: 6.5 + index * 0.3 }
  })

  // The container in parts
  const stack = new Group()
  stack.applyMatrix4(placeOf('build'))
  scene.add(stack)
  const kit = new Kit()
  container(kit, new Matrix4(), 0)
  const part = (pile: Pile, shine?: MeshBasicMaterial) => {
    const group = new Group()
    group.scale.setScalar(large)
    pile.put(group, shine)
    stack.add(group)
    return group
  }
  const warm = glow.clone()
  const neat = new Pile().shine(slab(0.4, 0.19, 0.18), '#a8430c', 1, 0, 0.11, 0)
  for (let x = 0; x < 6; x++) for (let y = 0; y < 3; y++) for (let z = 0; z < 3; z++) neat.shine(chunk(0.063, 0.061, 0.059, { edge: 0.006 }), ['#ff8420', '#ff7416', '#ff9636'][(x + y * 2 + z) % 3]!, 1, (x - 2.5) * 0.068, 0.047 + y * 0.065, (z - 1) * 0.063)
  const [frame, packs, wallL, wallR, roof] = [part(kit.frame), part(neat, warm), part(kit.walls[0]), part(kit.walls[1]), part(kit.roof)] as const
  /** From behind the desk up between the two, over the desk, and then down with all its weight */
  const carry = (one: Group, time: number, [from, over, down]: Triple, high: number, aside = 0) => {
    one.visible = time > from && time < lands.roof
    const [up, fall] = [ease(time, from, over), clamp((time - over) / (down - over), 0, 1) ** 2.4]
    one.position.set(aside * (1 - ease(time, over - 0.22, over + 0.04)), mix(mix(0.14, top + high, up), top, fall), mix(mix(-0.52, 0.06, ease(time, mix(from, over, 0.35), over)), 0, fall))
    const since = time - down
    if (since > 0) one.position.y += Math.abs(Math.sin(since * 13)) * 0.035 * Math.exp(-since * 9)
    one.rotation.z = Math.sin(up * Math.PI) * 0.05 * (1 - fall)
    one.updateWorldMatrix(true, false)
  }
  /** A point on a part, in metres */
  const on = (one: Group, x: number, y: number, z: number) => () => one.localToWorld(new Vector3(x, y, z).divideScalar(large))

  // For the login: who you are, and no key
  const pass = glow.clone()
  const badge = new Tool(scene, placeOf('build').multiply(place(0.8, 0.4, -0.12)), thrower.bone('handR'), new Vector3(0, 0.1, 0.03), new Quaternion().setFromEuler(new Euler(0, 0.3, 0)))
  new Pile().add(chunk(0.13, 0.17, 0.014, { edge: 0.005 }), '#77729c', 0, 0, 0).add(chunk(0.055, 0.06, 0.006, { edge: 0.002 }), '#5b8cff', 0, 0.025, 0.009).put(badge.mesh)
  new Pile().shine(slab(0.1, 0.045, 0.006), '#ffffff', 1, 0, -0.045, 0.009).put(badge.mesh, pass)
  show.tools.push(badge)

  const hop = { high: 0, speed: 0, turn: 0 }
  const [ground, facing] = [duck.position.y, duck.rotation.y]
  const press = new Spring(0, 7, 0.4)

  let time = 0
  const looks = { author: author.head, reviewer: reviewer.head, packer: packer.head, thrower: thrower.head }
  const duckAt = () => duck.position.clone().add(new Vector3(0, 0.1, 0))
  const changeAt = () => change.position
  const heap = b(0, 0.72, 0.05)
  /** Both hands on something at one side of it */
  const both = (one: Group, side: number, y: number): Pick<Actor['goals'], 'left' | 'right'> => {
    const [far, close] = [on(one, side * 0.26, y, 0.15), on(one, side * 0.27, y, -0.13)]
    return side < 0 ? { left: close, right: far } : { left: far, right: close }
  }
  /** The desk of Build feels it, and so does everybody at it */
  const thud = (strength: number) => {
    show.shake(strength * 0.6)
    packer.jolt(strength * 0.7)
    thrower.jolt(strength * 0.7)
  }

  /** Who does what, and when */
  const script: [time: number, act: () => void][] = [
    // One writes the last line, the other comes to read it
    [0, () => {
      want(author, { ...author.home, lean: 0.14, brows: [-0.3, 0.2] })
      want(reviewer, reviewer.home)
    }],
    [0.5, () => want(reviewer, { look: d(-0.5, 0.75, 0.2), brows: [0.4, 0] })],
    [0.7, () => want(reviewer, { seat: [0.46, -0.29, -0.55], lean: 0.2, right: null, left: d(0.2, 0.62, 0.02) })],
    [1.0, () => want(author, { look: looks.reviewer, seat: [-0.52, -0.31, 0.4], lean: -0.02, left: d(-0.68, 0.63, 0.05), right: d(-0.3, 0.63, 0.04), brows: [0.6, -0.3], lids: 1.15, smile: 0 })],
    // A pause that is a little too long
    [1.35, () => want(reviewer, { lids: 0.6, brows: [-0.5, 0.35], mouth: [0.7, 0.9, 0.12], smile: -0.3, cock: 0.14 })],
    [1.85, () => want(reviewer, { look: looks.author, lids: 1, brows: [0.6, 0], nod: 0.16, smile: 0.9, mouth: [1, 1, 0], cock: 0 })],
    [2.05, () => want(reviewer, { nod: -0.04 })],
    [2.1, () => want(author, { smile: 0.9, brows: [0.8, 0] })],
    [2.2, () => want(reviewer, { nod: 0.12 })],
    // Then both ask the duck
    [2.45, () => want(author, { look: duckAt, brows: [0.3, 0.1], lean: 0.12, smile: 0.2 })],
    [2.62, () => want(reviewer, { look: duckAt, nod: 0, lean: 0.24, brows: [0.3, 0.1], smile: 0.2 })],
    // Nobody objects. High up, a breath, and down with everything.
    [2.96, () => want(author, { seat: [-0.44, -0.27, 0.05], look: d(0, 0.68, 0.13), right: d(-0.12, 1.0, 0.02), lean: 0.02, rise: 0.06, brows: [-0.4, 0.4], mouth: [0.7, 0.9, 0], smile: 0 })],
    [3.2, () => {
      want(author, { right: d(-0.05, 1.26, 0.0), rise: 0.17, lean: -0.08, tilt: -0.05 })
      want(reviewer, { look: looks.author, brows: [0.9, -0.2], lids: 1.2, lean: 0.06, seat: [0.74, -0.33, -0.35], left: d(0.5, 0.63, 0) })
      want(packer, packer.home)
      want(thrower, thrower.home)
    }],
    [merged - 0.12, () => want(author, { right: d(0, 0.685, 0.13), grip: true, lean: 0.24, nod: -0.16, rise: 0.02, tilt: 0.06, lids: 0.4, mouth: [1.2, 1.3, 0] })],
    [merged, () => {
      const run = mergeChange(world)
      cargo.write(tagOf(run))
      page.draw(run.commit, (pen, w, h) => {
        pen.fillStyle = '#0c2a40'
        pen.fillRect(0, 0, w, h)
        text(pen, run.commit, w * 0.08, h * 0.27, h * 0.2, { font: mono, colour: '#dff8ff', weight: 700 })
        for (const [y, wide, colour] of [[0.42, 0.72, '#7df0b2'], [0.6, 0.5, '#ff93a8'], [0.78, 0.82, '#7df0b2']] as const) {
          pen.fillStyle = colour
          pen.fillRect(w * 0.08, h * y, w * wide, h * 0.09)
        }
      })
      press.speed = 9
      show.shake(0.55)
      hop.speed = 1.55
      author.jolt(0.25)
      reviewer.jolt(0.75)
      want(reviewer, { look: changeAt, brows: [1.1, -0.2], lids: 1.35, mouth: [0.7, 2.2, 0], smile: 0, seat: [0.95, -0.38, -0.3], left: d(0.7, 0.9, 0), right: d(1.08, 0.86, 0) })
    }],
    [merged + 0.16, () => want(author, { grip: false, nod: 0, look: changeAt, right: d(-0.1, 0.9, 0.12), lean: 0.1, tilt: 0, lids: 1.25, brows: [0.9, 0], mouth: [1, 1.5, 0], smile: 0.8 })],
    [3.98, () => {
      want(author, { right: d(-0.12, 1.06, 0.1) })
      want(reviewer, { seat: [0.5, -0.42, 0.4], left: null, right: null, lean: -0.04 })
    }],
    [4.5, () => {
      want(author, { ...author.home, look: looks.reviewer, smile: 1 })
      want(reviewer, { ...reviewer.home, look: looks.author, smile: 1, brows: [0.5, 0] })
    }],

    // Build: the eyes find it, the hands go up, and it is heavier than it looks
    [3.72, () => want(packer, { look: changeAt, brows: [0.8, 0], lids: 1.25 })],
    [3.86, () => want(packer, { left: b(-0.68, 0.98, 0.14), right: b(-0.32, 0.98, 0.14), lean: 0.16, rise: 0.08, mouth: [0.7, 1.9, 0] })],
    [3.95, () => want(thrower, { look: changeAt, brows: [0.6, 0] })],
    [caught - 0.02, () => {
      want(packer, { left: () => change.localToWorld(new Vector3(-0.1, -0.02, 0)), right: () => change.localToWorld(new Vector3(0.1, -0.02, 0)), grip: true, lean: -0.04, rise: -0.03, lids: 0.4 })
      packer.jolt(0.3)
    }],
    [caught + 0.26, () => want(packer, { rise: 0, lids: 1, mouth: [1, 1, 0], smile: 0.7, brows: [0.4, 0], lean: 0.06 })],
    // npm ci: one key, and then a lot of parcels
    [4.5, () => want(thrower, { look: b(0.56, 0.68, 0.1), right: b(0.66, 0.8, 0.04) })],
    [4.62, () => want(thrower, { right: b(0.64, 0.63, 0.07), nod: 0.08 })],
    [4.74, () => {
      want(thrower, { nod: 0, look: b(0.02, 1.7, 0.1), brows: [0.8, 0], lean: -0.04, right: null, lids: 1.2 })
      want(packer, { look: b(0, 1.7, 0.1), brows: [0.9, -0.2], lids: 1.25 })
    }],
    [4.88, () => {
      want(thrower, { look: heap, lean: -0.1, seat: [0.62, -0.33, -0.2], left: b(0.4, 0.96, 0.02), mouth: [0.8, 1.6, 0] })
      want(packer, { look: heap, lean: -0.1, seat: [-0.62, -0.33, 0.2], mouth: [0.7, 2, 0] })
      thud(0.35)
    }],
    [5.15, () => thud(0.25)],
    [5.4, () => thud(0.2)],
    [5.55, () => {
      want(thrower, { look: looks.packer, left: null, brows: [0.4, 0], lids: 1, mouth: [1, 1, 0], smile: 0.5 })
      want(packer, { look: looks.thrower, lean: 0.02, brows: [0.7, -0.3], lids: 1, mouth: [0.8, 1, 0] })
    }],
    [stray, () => {
      packer.jolt(0.7)
      want(packer, { nod: 0.1, rise: -0.05, lids: 0.75, brows: [-0.4, -0.2], mouth: [0.8, 0.8, 0], smile: -0.5 })
      want(thrower, { brows: [1, -0.1], lids: 1.2, smile: 1 })
    }],
    // Does every file parse?
    [6.02, () => want(packer, { seat: [-0.57, -0.29, 0.45], nod: 0, look: changeAt, lean: 0.16, tilt: 0.1, rise: 0.02, cock: 0.15, lids: 1, brows: [0, 0], smile: 0.1 })],
    [6.16, () => want(thrower, { seat: [0.57, -0.29, -0.45], look: changeAt, lean: 0.2, brows: [-0.5, 0.35], lids: 0.7, smile: 0, mouth: [0.7, 0.9, 0], left: b(0.24, 0.92, 0.2) })],
    ...[0, 1, 2].flatMap((index): [number, () => void][] => {
      const goes = 6.4 + index * 0.3
      return [
        [goes, () => want(thrower, { left: b(0.15, 1.04 - index * 0.035, 0.22), nod: 0.06 })],
        [goes + 0.14, () => want(thrower, { left: b(0.21, 1.02 - index * 0.035, 0.2), nod: 0 })],
      ]
    }),
    [7.16, () => {
      want(thrower, { look: looks.packer, lids: 1, brows: [0.6, 0], smile: 0.8, left: null, lean: 0.08, nod: 0.12 })
      want(packer, { look: looks.thrower, smile: 0.7, tilt: 0, cock: 0 })
    }],
    // The change goes behind the ear, like a pencil. The next job begins on a clean machine.
    [7.3, () => want(packer, { left: null, right: () => change.localToWorld(new Vector3(0.05, -0.09, 0)), lean: 0.02, rise: 0 })],
    [7.32, () => want(thrower, { nod: 0, look: heap, seat: [0.5, -0.3, -0.35], left: b(0.02, 0.78, -0.16), right: b(0.4, 0.78, -0.16), lean: 0.02, brows: [-0.3, 0.3] })],
    [7.72, () => {
      want(thrower, { left: b(0.0, 0.7, 0.14), right: b(0.3, 0.7, 0.14), lean: 0.32, nod: -0.12, rise: 0.05, mouth: [1.2, 1.2, 0], lids: 0.6 })
      want(packer, { grip: false, right: null, look: heap, brows: [0.8, -0.2], lids: 1.2 })
      show.shake(0.25)
    }],
    [8.06, () => want(thrower, { ...thrower.home, look: b(0.2, 0.3, 1), smile: 0.8, brows: [0.5, 0] })],
    [8.1, () => want(packer, { look: b(0, 0.3, 1), lean: 0.2 })],
    // Who are you? A badge, and no password.
    [8.3, () => want(thrower, { look: b(0.85, 0.7, 0.1), right: b(0.82, 0.55, -0.12), lean: 0.1, tilt: 0.1, brows: [0, 0] })],
    [8.5, () => void (badge.held = 1)],
    [8.56, () => want(thrower, { look: b(1.4, 1.2, 0.7), right: b(0.86, 0.94, 0.02), lean: 0.04, tilt: 0, brows: [0.5, 0], smile: 0.4 })],
    [8.86, () => want(thrower, { right: b(0.88, 1.0, 0.05), nod: 0.06, smile: 1 })],
    [9.1, () => want(thrower, { look: looks.packer, right: b(0.82, 0.55, -0.12), nod: 0 })],
    [9.32, () => void (badge.held = 0)],
    // The frame. The desk trembles.
    [8.62, () => want(packer, { look: b(-0.1, 0.5, 0), seat: [-0.64, -0.31, 0.45], ...both(frame, -1, 0.1), lean: 0.12, brows: [-0.3, 0.3] })],
    [8.95, () => want(packer, { grip: true })],
    [building + 0.02, () => want(packer, { look: () => frame.localToWorld(new Vector3(0, 0.1, 0.1)), seat: [-0.68, -0.3, 0.45], lean: -0.02, rise: 0.05, mouth: [1.2, 1.1, 0], smile: -0.3 })],
    [lands.frame - 0.2, () => want(packer, { lean: 0.3, rise: 0, lids: 0.5 })],
    [lands.frame, () => thud(0.7)],
    [lands.frame + 0.14, () => want(packer, { grip: false, left: null, right: null, lean: 0.06, lids: 1, mouth: [1, 1, 0], smile: 0.7, look: heap, seat: [-0.58, -0.31, 0.3] })],
    // The packages, only those that the app needs when it runs
    [9.36, () => want(thrower, { look: b(0.1, 0.5, 0), seat: [0.7, -0.31, -0.45], ...both(packs, 1, 0.12), lean: 0.12 })],
    [9.6, () => want(thrower, { grip: true, brows: [-0.4, 0.4] })],
    [9.86, () => want(thrower, { look: () => packs.localToWorld(new Vector3(0, 0.12, 0.1)), seat: [0.7, -0.3, -0.45], lean: -0.04, rise: 0.05, smile: -0.2, mouth: [1.2, 1, 0] })],
    [9.95, () => want(packer, { look: () => packs.localToWorld(new Vector3(0, 0.12, 0.1)), brows: [0.7, 0], seat: [-0.72, -0.35, 0.35], lean: -0.05 })],
    [lands.packs - 0.18, () => want(thrower, { lean: 0.3, rise: 0, lids: 0.5 })],
    [lands.packs, () => thud(0.55)],
    [lands.packs + 0.14, () => want(thrower, { grip: false, left: null, right: null, lean: 0.04, lids: 1, smile: 0.7, mouth: [1, 1, 0], brows: [0.4, 0], look: looks.packer, seat: [0.6, -0.31, -0.3] })],
    // And then the reason for all of this
    [10.18, () => want(packer, { right: ear, look: b(-0.2, 1.1, 0.3), brows: [0.6, 0], smile: 0.4 })],
    [10.36, () => want(packer, { grip: true, right: () => change.localToWorld(new Vector3(-0.1, -0.04, 0)), look: changeAt, lean: 0.16, seat: [-0.5, -0.29, 0.45] })],
    [10.6, () => want(thrower, { look: changeAt, brows: [0.7, 0], lids: 1.2, lean: 0.12 })],
    [10.86, () => want(packer, { grip: false, right: b(-0.2, 1.06, 0.05), mouth: [0.8, 1.7, 0], lids: 1.25 })],
    [dropped, () => {
      show.shake(0.2)
      want(packer, { right: null, lean: -0.04, lids: 0.6, seat: [-0.6, -0.31, 0.5] })
      want(thrower, { lean: -0.04, lids: 0.6, mouth: [0.8, 1.7, 0] })
    }],
    // The walls, one from each side
    [11.06, () => {
      want(packer, { look: b(-0.1, 0.5, 0), ...both(wallL, -1, 0.2), seat: [-0.7, -0.31, 0.45], lids: 1 })
      want(thrower, { look: b(0.1, 0.5, 0), ...both(wallR, 1, 0.2), seat: [0.7, -0.31, -0.45], lids: 1, mouth: [1, 1, 0] })
    }],
    [11.22, () => {
      want(packer, { grip: true, rise: 0.05, look: looks.thrower })
      want(thrower, { grip: true, rise: 0.05, look: looks.packer })
    }],
    [lands.walls - 0.14, () => {
      want(packer, { lean: 0.24, rise: 0, lids: 0.5, seat: [-0.66, -0.31, 0.45] })
      want(thrower, { lean: 0.24, rise: 0, lids: 0.5, seat: [0.66, -0.31, -0.45] })
    }],
    [lands.walls, () => thud(0.5)],
    [lands.walls + 0.08, () => {
      want(packer, { grip: false, left: null, right: null, lean: 0, lids: 1, look: () => roof.localToWorld(new Vector3(0, 0.22, 0)), brows: [0.6, 0] })
      want(thrower, { ...both(roof, 1, 0.29), look: () => roof.localToWorld(new Vector3(0, 0.22, 0)), lean: 0.02, rise: 0.12, lids: 1, brows: [-0.4, 0.4], mouth: [1.2, 1.1, 0] })
    }],
    // And the roof
    [lands.roof - 0.13, () => want(thrower, { lean: 0.32, rise: 0.02, lids: 0.45 })],
    [lands.roof, () => {
      thud(1)
      cargo.squash.speed = 6
      cargo.group.visible = true
      want(packer, { lids: 1.3, mouth: [0.8, 2, 0], look: cargo.middle })
      want(cosign, { ...cosign.home, look: cargo.middle, brows: [0.5, 0] })
      want(trivy, trivy.home)
    }],
    // Up with it, and a look to Security
    [lands.roof + 0.2, () => want(thrower, { grip: false, seat: [0.44, -0.33, -0.2], left: cargo.on(-0.3, 0.12, 0.02), right: cargo.on(0.3, 0.12, 0.02), look: cargo.middle, lean: 0.1, rise: -0.03, lids: 1, smile: 0.8, mouth: [1, 1, 0], brows: [0.2, 0.1] })],
    [lands.roof + 0.24, () => want(packer, { smile: 1, mouth: [1, 1, 0], lids: 1, brows: [0.7, 0], seat: [-0.62, -0.31, 0.3] })],
    [12.62, () => want(thrower, { grip: true, lean: 0.02, rise: 0.05, brows: [-0.4, 0.4], mouth: [1.2, 1, 0] })],
    [12.78, () => want(cosign, cosign.home)],
    [12.86, () => want(thrower, { seat: [0.56, -0.31, 0] })],
    [13.1, () => want(thrower, { look: cosign.head, brows: [0.4, 0], mouth: [1, 1, 0], smile: 0.6, rise: 0, lean: 0.02 })],
    [13.2, () => want(packer, { look: looks.thrower, seat: packer.home.seat })],
  ]

  function moveChange() {
    change.visible = time > merged && time < dropped + 0.2
    if (!change.visible) return
    const next = path.findIndex(([when]) => when > time)
    const [[from, a], [to, z]] = next < 0 ? [path.at(-1)!, path.at(-1)!] : [path[next - 1]!, path[next]!]
    const read = (point: Point) => (point instanceof Vector3 ? point : point())
    const flies = to === caught
    const linear = clamp((time - from) / Math.max(to - from, 0.001), 0, 1)
    const share = flies ? linear : ease(time, from, to)
    spot.copy(read(a)).lerp(read(z), share)
    if (flies) spot.y += linear * (1 - linear) * 2.4
    change.position.copy(spot)
    // It turns over once in the air. Behind the ear it still looks at the visitor.
    turned.setFromEuler(new Euler(flies ? linear * Math.PI * 2 : 0, mix(0.72, 0.3, flies ? linear : Number(time >= caught)), flies ? Math.sin(linear * Math.PI) * 0.5 : 0, 'YXZ'))
    const worn = ease(time, 7.3, 7.68) * (1 - ease(time, 10.36, 10.68))
    if (worn) turned.multiply(seen.setFromEuler(new Euler(0, 0.35 * worn, -0.4 * worn)))
    // Into the packages it goes flat
    turned.multiply(new Quaternion().setFromEuler(new Euler(-ease(time, 10.7, dropped) * 1.45, 0, 0)))
    change.quaternion.copy(turned)
    change.scale.setScalar(Math.max(ease(time, merged, 3.74) * (1 - ease(time, dropped, dropped + 0.18)), 0.001))
    change.updateMatrixWorld()
  }

  const [matrix, size, turn] = [new Matrix4(), new Vector3(), new Quaternion()]
  function moveParcels() {
    parcels.visible = time > 4.3 && time < 8.8
    if (!parcels.visible) return
    const fall = (left: number) => 3.2 * left + 4.9 * left * left
    rests.forEach((rest, index) => {
      const left = rest.lands - time
      const gone = time - swept - (0.16 - rest.z) * 0.35
      spot.set(rest.x, rest.y + (left > 0 ? fall(left) : Math.abs(Math.sin(left * 14)) * 0.05 * Math.exp(left * 9)), rest.z)
      if (gone > 0) spot.set(rest.x * (1 + gone * 1.3), Math.max(rest.y + gone * 0.9 - 4.9 * gone * gone, 0.05), rest.z + Math.min(gone, 0.62) * 2.3)
      const spin = Math.max(left, 0) * 5 + clamp(gone, 0, 0.62) * (5 + (index % 4))
      turn.setFromEuler(new Euler(spin, rest.turn, spin * 0.4))
      size.setScalar(left > 0.5 ? 0 : 1 - ease(gone, 0.62, 0.86))
      parcels.setMatrixAt(index, matrix.compose(spot, turn, size).premultiply(placeOf('build')))
    })
    // On the head it stays until the head bends
    const head = packer.bone('head')
    const [left, gone] = [stray - time, Math.max(time - 6.2, 0)]
    head.localToWorld(spot.set(0.01, 0.645, -0.02))
    spot.add(b(-gone * 0.95, 0, -gone * 0.25).sub(b(0, 0, 0)))
    spot.y += left > 0 ? fall(left) : gone * 0.5 - 4.9 * gone * gone + (gone ? 0 : Math.abs(Math.sin(left * 14)) * 0.05 * Math.exp(left * 9))
    head.getWorldQuaternion(turn).multiply(new Quaternion().setFromEuler(new Euler(Math.max(left, 0) * 5, 0.4, gone * 5)))
    size.setScalar(left > 0.5 || spot.y < 0.1 ? 0 : 1)
    parcels.setMatrixAt(rests.length, matrix.compose(spot, turn, size))
    parcels.instanceMatrix.needsUpdate = true
  }

  function moveParts() {
    carry(frame, time, [8.8, 9.42, lands.frame], 0.24)
    carry(packs, time, [9.5, 10.02, lands.packs], 0.35)
    carry(wallL, time, [11.12, 11.54, lands.walls], 0.3, -0.12)
    carry(wallR, time, [11.12, 11.54, lands.walls], 0.3, 0.12)
    carry(roof, time, [lands.walls + 0.04, 12.08, lands.roof], 0.12)
    // The finished one comes up from the desk and goes to where Security expects it
    const { group } = cargo
    const [up, over] = [ease(time, 12.62, 13.1), ease(time, 12.78, 13.36)]
    group.position.copy(b(over * 0.6, mix(top, 0.86, up) + Math.sin(up * Math.PI) * 0.05, mix(0, 0.15, over)))
    cargo.pose(mix(0.3, 0.26, over), Math.sin(over * Math.PI) * 0.06)
  }

  const view = (team: 'developers' | 'build', time: number, takes: number, eye: Triple, look: Triple, { fov = 41, sharp = -0.1 } = {}): Shot => {
    const focus = at(team, look[0], look[1], sharp).toArray()
    return { ...near, at: time, takes, eye: at(team, ...eye).toArray(), look: at(team, ...look).toArray(), fov, focus }
  }

  return {
    starts: 0,
    cast: [[author, 0, 6.2], [reviewer, 0, 6.2], [packer, 3.2, security], [thrower, 3.2, security], [trivy, lands.roof, security], [cosign, lands.roof, security]],
    script,
    before(now, delta) {
      time = now
      moveParts()
      moveChange()
      cap.position.y = -Math.max(press.step(0, delta), -0.05) * 0.16
      if (hop.high > 0 || hop.speed > 0) {
        hop.speed -= 9 * delta
        hop.high += hop.speed * delta
        hop.turn += delta * 1.6
        if (hop.high < 0) {
          hop.high = 0
          hop.speed = hop.speed < -0.3 ? -hop.speed * 0.4 : 0
        }
        duck.position.y = ground + hop.high
        duck.rotation.y = facing + hop.turn
      }
      for (const { tick, size, from } of ticks) {
        tick.scale.setScalar(Math.max(size.step(time > from && time < 7.4 ? 1 : 0, delta), 0.001))
        tick.visible = tick.scale.x > 0.01
      }
      const allowed = ease(time, 8.88, 8.98)
      pass.color.setRGB(mix(0.35, 0.4, allowed), mix(0.35, 2.2, allowed), mix(0.5, 1, allowed))
    },
    after(now) {
      time = now
      moveChange()
      moveParcels()
      // The code burns blue. In the packages it becomes warm.
      const { lamp, inside, squash, group } = cargo
      const lit = ease(time, 9.9, lands.packs)
      const flash = time > dropped ? Math.exp(-(time - dropped) * 4) : 0
      const worn = ease(time, 7.3, 7.68) * (1 - ease(time, 10.3, 10.6))
      const [begun, whole] = [ease(time, merged, 3.75), time > lands.roof]
      lamp.visible = time > merged
      lamp.color.lerpColors(cold, flare, whole ? 1 : ease(time, 9.7, dropped + 0.1))
      inside.color.setScalar(1.75 + Math.max(squash.value, 0) * 6)
      warm.color.setScalar(mix(0.75, 1.75, ease(time, dropped - 0.04, dropped + 0.12)) + flash * 1.6)
      if (whole) lamp.position.copy(group.position).add(new Vector3(0, 0.4, -0.22))
      else lamp.position.copy(change.visible ? change.position : b(0, 1, 0)).add(new Vector3(0.06, 0.12, 0.26)).lerp(b(0, 1.12, 0.02), lit)
      lamp.intensity = begun * mix(mix(0.5 - worn * 0.42, 0.9, lit), 2.5, ease(time, dropped, dropped + 0.1)) + flash * 2.5 + (whole ? Math.max(squash.value, 0) * 8 : 0)
      trail.image.color.setScalar(mix(0.3, 1.35, ease(time, merged, caught)))
    },
    reset() {
      time = 0
      pass.color.setRGB(0.35, 0.35, 0.5)
      badge.held = 0
      hop.high = hop.speed = hop.turn = press.value = press.speed = 0
      duck.position.y = ground
      duck.rotation.y = facing
      cap.position.y = 0
      for (const { size, tick } of ticks) {
        size.value = size.speed = 0
        tick.visible = false
      }
      for (const one of [change, parcels, frame, packs, wallL, wallR, roof]) one.visible = false
      cargo.lamp.color.copy(flare)
    },
    shots: [
      view('developers', 0, 2, [-0.5, 1.5, 2.15], [0.06, 0.9, -0.3]),
      view('developers', 2.4, 1.1, [-0.62, 1.52, 1.95], [0.1, 0.9, -0.3], { fov: 42 }),
      view('developers', 3.72, 0.55, [0.5, 1.66, 2.75], [0.75, 1.1, -0.5]),
      view('build', 3.86, 0.8, [-0.2, 1.5, 2.25], [-0.04, 0.94, -0.3]),
      view('build', 5.95, 1.1, [-0.05, 1.4, 1.85], [0, 0.92, -0.3], { sharp: 0.02 }),
      // The whole screen as well, where the steps light up
      view('build', 7.2, 1.2, [0.1, 1.8, 3.6], [0.02, 1.62, -0.6], { fov: 36 }),
      view('build', 9.9, 1.3, [0.02, 1.62, 2.0], [0, 0.86, -0.25]),
      view('build', 11.1, 1.2, [-0.2, 1.46, 2.05], [0.06, 0.9, -0.3]),
    ],
    sounds: [
      [0.3, 'typing', 0.7], [merged, 'press'], [merged + 0.12, 'squeak'], [merged + 0.5, 'whoosh', 0.6], [6.05, 'found'],
      [lands.frame, 'thud', 0.8], [lands.packs, 'thud', 0.6], [lands.walls, 'thud', 0.7], [lands.roof, 'thud'],
    ],
    words: [
      [0, 'A small change for the bookstore.'],
      [1.8, 'All checks pass. The duck agrees.'],
      [merged, 'Merged! Now Build gets the code.'],
      [6.05, 'First, is the code valid?'],
      [7.55, 'No password for AWS is stored.'],
      [building, 'It all goes into one package, an image.'],
      [11.4, 'Packed. It runs without admin rights.'],
    ],
  }
}
