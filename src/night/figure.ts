import { Bone, BufferAttribute, type BufferGeometry, Group, type Material, Matrix4, Mesh, MeshBasicMaterial, Raycaster, Skeleton, SkinnedMesh, Vector3 } from 'three'
import { chunk, dice, drum, glow, hull, joined, paint, painted, place, slab } from './solids'

type Hair = 'swept' | 'bun' | 'bob' | 'curls' | 'cap' | 'beanie' | 'flat' | 'tail' | 'bald' | 'scarf'
type Clothes = 'hoodie' | 'shirt' | 'coat' | 'vest' | 'jumper'
export interface Looks {
  skin: string
  hair: Hair
  hairColour: string
  clothes: Clothes
  /** The colour of the team */
  colour: string
  under?: string
  trousers?: string
  glasses?: boolean
  beard?: boolean
  headset?: boolean
  /** Wider or narrower than most */
  wide?: number
  seed: number
}

const joints = ['hips', 'chest', 'head', 'browL', 'browR', 'eyeL', 'eyeR', 'mouth', 'lipL', 'lipR', 'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR', 'legL', 'shinL', 'legR', 'shinR'] as const
export type Joint = (typeof joints)[number]
export type Figure = Group & { joints: Record<Joint, Bone> }

const head = { w: 0.5, h: 0.46, d: 0.44 }
/** A big head between a block and a ball: a keel runs down the middle of the face, so each half catches its own light */
function skull(wide: number, seed: number) {
  const roll = dice(seed)
  const points: Vector3[] = []
  const rings: [y: number, wide: number, deep: number][] = [[-0.5, 0.42, 0.4], [-0.36, 0.72, 0.72], [-0.08, 0.98, 0.94], [0.2, 1, 1], [0.41, 0.8, 0.82], [0.5, 0.5, 0.52]]
  for (const [y, across, deep] of rings)
    for (let corner = 0; corner < 9; corner++) {
      const angle = (corner / 9) * Math.PI * 2 + Math.PI / 2
      const [x, z] = [Math.cos(angle), Math.sin(angle)]
      const square = (value: number) => Math.sign(value) * Math.abs(value) ** 0.72
      const loose = 1 + (roll() - 0.5) * 0.11
      const keel = z > 0.2 ? 1.1 - Math.abs(x) * 0.34 : 1.04
      points.push(new Vector3(square(x) * across * loose * head.w * 0.5 * wide, y * head.h, square(z) * deep * loose * head.d * 0.5 * keel))
    }
  return points
}

const dark = '#17121c'
export function figure(looks: Looks): Figure {
  const { skin, hair, hairColour, clothes, colour, under = '#e9dcd3', trousers = '#2b2f52', glasses, beard, headset, wide = 1, seed } = looks
  const bones = Object.fromEntries(joints.map((name) => {
    const bone = new Bone()
    bone.name = name
    return [name, bone]
  })) as Record<Joint, Bone>
  const hang = (child: Joint, parent: Joint, x: number, y: number, z: number) => {
    bones[parent].add(bones[child])
    bones[child].position.set(x, y, z)
  }
  const shoulder = 0.205 * wide
  bones.hips.position.y = 0.36
  hang('chest', 'hips', 0, 0.06, 0)
  hang('head', 'chest', 0, 0.4, 0.01)
  hang('legL', 'hips', -0.085 * wide, 0, 0)
  hang('legR', 'hips', 0.085 * wide, 0, 0)
  hang('shinL', 'legL', 0, -0.17, 0)
  hang('shinR', 'legR', 0, -0.17, 0)
  hang('armL', 'chest', -shoulder, 0.29, 0)
  hang('armR', 'chest', shoulder, 0.29, 0)
  hang('foreL', 'armL', 0, -0.185, 0)
  hang('foreR', 'armR', 0, -0.185, 0)
  hang('handL', 'foreL', 0, -0.185, 0)
  hang('handR', 'foreR', 0, -0.185, 0)

  const pieces: { geometry: BufferGeometry; joint: Joint; shines: boolean }[] = []
  let count = seed * 31
  const put = (joint: Joint, geometry: BufferGeometry, hex: string, matrix = new Matrix4(), { bright = 1, vary = 0.05, shines = false } = {}) => void pieces.push({ geometry: painted(geometry, hex, { bright, vary, seed: count++ }).applyMatrix4(matrix), joint, shines })

  // The head sits on its neck, so its middle is above the joint
  const middle = 0.235
  const points = skull(wide > 1 ? 1.04 : 1, seed)
  const face = hull(points)
  const probe = new Mesh(face.clone(), new MeshBasicMaterial())
  const ray = new Raycaster()
  /** How far the face comes forward at a place */
  const front = (x: number, y: number) => touch(x, y)?.point.z ?? 0.2
  /** The same, and which way it faces there */
  const touch = (x: number, y: number) => {
    ray.set(new Vector3(x, y, 2), new Vector3(0, 0, -1))
    return ray.intersectObject(probe)[0]
  }
  const facing = (x: number, y: number) => {
    const { x: across, z } = touch(x, y)?.face?.normal ?? { x: 0, z: 1 }
    return Math.atan2(across, z)
  }
  put('head', face, skin, place(0, middle, 0), { vary: 0.085 })
  put('head', drum(0.075, 0.075, 0.1, 6), skin, place(0, 0, 0))
  for (const side of [-1, 1]) if (hair !== 'scarf') put('head', chunk(0.06, 0.12, 0.085, { edge: 0.022 }), skin, place(side * 0.262 * (wide > 1 ? 1.04 : 1), middle - 0.015, -0.01, [0, side * -0.25, 0]))
  // A small wedge of a nose
  const nose = front(0, -0.03)
  put('head', hull([new Vector3(-0.012, 0.035, 0), new Vector3(0.012, 0.035, 0), new Vector3(-0.032, -0.03, 0), new Vector3(0.032, -0.03, 0), new Vector3(0, -0.022, 0.055)]), skin, place(0, middle - 0.03, nose - 0.008), { bright: 1.05 })
  for (const [side, eye, brow] of [[-1, 'eyeL', 'browL'], [1, 'eyeR', 'browR']] as const) {
    const [x, y] = [side * 0.096, 0.028]
    hang(eye, 'head', x, middle + y, front(x, y) + 0.009)
    const turn = place(0, 0, 0, [0, facing(x, y), 0])
    const oval = drum(0.028, 0.028, 0.008, 8)
    put(eye, oval, '#050308', turn.clone().multiply(place(0, 0, 0, [Math.PI / 2, 0, 0])).scale(new Vector3(1, 1, 1.3)), { vary: 0, shines: true })
    put(eye, slab(0.013, 0.013, 0.004), '#ffffff', turn.clone().multiply(place(0.009, 0.013, 0.007)), { vary: 0, shines: true, bright: 0.9 })
    hang(brow, 'head', x * 1.04, middle + 0.093, front(x, 0.09) + 0.006)
    put(brow, chunk(0.088, 0.021, 0.022, { edge: 0.005 }), hair === 'scarf' || hair === 'bald' || hair === 'beanie' || hair === 'cap' ? (hairColour === colour ? dark : hairColour) : hairColour, place(0, 0, 0, [0, facing(x, 0.09), 0]))
  }
  hang('mouth', 'head', 0, middle - 0.115, front(0, -0.115) + 0.002)
  put('mouth', slab(0.082, 0.015, 0.012), '#2b0d1c', undefined, { vary: 0, shines: true })
  // The corners of the mouth, which make a smile
  for (const [side, lip] of [[-1, 'lipL'], [1, 'lipR']] as const) {
    hang(lip, 'mouth', side * 0.04, 0, 0)
    put(lip, slab(0.024, 0.015, 0.012), '#2b0d1c', place(side * 0.009, 0, 0), { vary: 0, shines: true })
  }
  if (glasses) {
    const z = front(0.09, 0.028) + 0.02
    for (const side of [-1, 1]) {
      for (const [w, h, x, y] of [[0.13, 0.014, 0, 0.05], [0.13, 0.014, 0, -0.05], [0.014, 0.1, -0.062, 0], [0.014, 0.1, 0.062, 0]] as const) put('head', slab(w, h, 0.014), '#1c1a2a', place(side * 0.098 + x, middle + 0.026 + y, z), { vary: 0 })
      put('head', slab(0.012, 0.014, 0.22), '#1c1a2a', place(side * 0.24, middle + 0.045, z - 0.11), { vary: 0 })
    }
    put('head', slab(0.05, 0.014, 0.014), '#1c1a2a', place(0, middle + 0.045, z), { vary: 0 })
  }
  if (beard) {
    const low = points.filter(({ y, z }) => y < -0.05 * head.h && z > -0.12).map((point) => point.clone().multiplyScalar(1.07))
    // Leaves the mouth free: two cheeks and a chin
    put('head', hull(low.filter(({ y }) => y < -0.3 * head.h).map((point) => point.clone().setZ(point.z * 1.04))), hairColour, place(0, middle - 0.012, 0.004), { vary: 0.1 })
  }

  // Hair: a shell around the skull, and what makes it somebody's own
  /** Everything of the skull above a line that falls from the forehead to the neck */
  const shell = (brow: number, neck: number, size: number, lift = 0) =>
    hull(points.flatMap((point) => {
      const line = brow + (neck - brow) * Math.min(Math.max((0.19 - point.z) / 0.34, 0), 1)
      const y = Math.max(point.y, line * head.h)
      return point.y < line * head.h - 0.14 ? [] : [new Vector3(point.x * size, y * (point.y > 0 ? size : 1) + lift, point.z * size)]
    }))
  const top = (x: number, y: number, z: number, turn?: [number, number, number]) => place(x, middle + y, z, turn)
  const tuft = (w: number, tall: number, x: number, y: number, z: number, turn: [number, number, number]) => put('head', chunk(w, tall, w * 0.8, { top: [0.25, 0.3], edge: w * 0.1 }), hairColour, top(x, y, z, turn), { vary: 0.12 })
  switch (hair) {
    case 'swept':
      put('head', shell(0.27, -0.2, 1.1, 0.012), hairColour, top(0, 0, 0), { vary: 0.12 })
      for (const [x, y, z, tilt, tall] of [[-0.17, 0.2, 0.15, -0.95, 0.17], [-0.06, 0.235, 0.17, -0.75, 0.2], [0.06, 0.25, 0.15, -0.55, 0.22], [0.16, 0.225, 0.11, -0.4, 0.17]] as const) tuft(0.14, tall, x + 0.03, y + 0.02, z, [0.5, 0, tilt])
      break
    case 'curls':
      put('head', shell(0.34, -0.25, 1.08, 0.01), hairColour, top(0, 0, 0), { vary: 0.1 })
      for (let curl = 0; curl < 26; curl++) {
        const [angle, up] = [curl * 2.4, 0.31 - (curl / 26) * 0.24]
        const reach = 0.06 + Math.sqrt(curl / 26) * 0.225
        const z = Math.sin(angle) * reach - 0.02
        if (z > 0.1 && up < 0.15) continue
        put('head', chunk(0.145, 0.13, 0.145, { edge: 0.04 }), hairColour, top(Math.cos(angle) * reach * 1.12, up, z, [angle, curl, 0]), { vary: 0.13 })
      }
      break
    case 'bun':
      put('head', shell(0.29, -0.28, 1.09, 0.01), hairColour, top(0, 0, 0), { vary: 0.1 })
      put('head', chunk(0.2, 0.18, 0.2, { edge: 0.055 }), hairColour, top(0, 0.32, -0.06, [0.3, 0.6, 0]), { vary: 0.13 })
      put('head', drum(0.075, 0.075, 0.035, 8), colour, top(0, 0.24, -0.04, [-0.2, 0, 0]))
      break
    case 'bob':
      put('head', shell(0.22, -0.3, 1.13, 0.012), hairColour, top(0, 0, 0), { vary: 0.1 })
      for (const side of [-1, 1]) put('head', chunk(0.1, 0.36, 0.3, { top: [0.9, 0.9], edge: 0.03 }), hairColour, top(side * 0.25, -0.06, -0.06, [0, 0, side * 0.07]), { vary: 0.1 })
      put('head', chunk(0.26, 0.085, 0.07, { edge: 0.02 }), hairColour, top(-0.09, 0.15, 0.215, [0.1, -0.2, 0.16]), { vary: 0.1 })
      break
    case 'flat':
      put('head', shell(0.26, -0.12, 1.07, 0.008), hairColour, top(0, 0, 0), { vary: 0.09 })
      put('head', chunk(0.45, 0.17, 0.4, { top: [1.08, 1.05], edge: 0.03 }), hairColour, top(0, 0.255, -0.01, [-0.06, 0, 0]), { vary: 0.09 })
      break
    case 'tail':
      put('head', shell(0.27, -0.22, 1.09, 0.01), hairColour, top(0, 0, 0), { vary: 0.1 })
      put('head', chunk(0.13, 0.34, 0.13, { top: [1.3, 1.3], edge: 0.03 }), hairColour, top(0.05, 0.02, -0.33, [0.5, 0, 0.1]), { vary: 0.12 })
      put('head', chunk(0.3, 0.09, 0.08, { edge: 0.022 }), hairColour, top(0.07, 0.165, 0.2, [0.15, 0.2, -0.2]), { vary: 0.1 })
      break
    case 'cap':
      put('head', shell(0.14, -0.24, 1.05), hairColour === colour ? dark : hairColour, top(0, 0, 0), { vary: 0.08 })
      put('head', shell(0.24, 0.06, 1.14, 0.014), colour, top(0, 0, 0), { vary: 0.05 })
      put('head', chunk(0.36, 0.035, 0.2, { top: 0.94, edge: 0.012 }), colour, top(0, 0.13, 0.29, [0.16, 0, 0]), { bright: 0.8 })
      break
    case 'beanie':
      put('head', shell(0.2, -0.24, 1.05), hairColour, top(0, 0, 0), { vary: 0.08 })
      put('head', shell(0.27, 0.04, 1.14, 0.03), colour, top(0, 0, 0), { vary: 0.06 })
      put('head', chunk(0.56, 0.085, 0.51, { edge: 0.025 }), colour, top(0, 0.135, 0, [0.1, 0, 0]), { bright: 0.75 })
      put('head', chunk(0.1, 0.09, 0.1, { edge: 0.028 }), under, top(0, 0.32, -0.02))
      break
    case 'scarf':
      put('head', shell(0.24, -0.45, 1.13, 0.012), colour, top(0, 0, 0), { vary: 0.07 })
      for (const side of [-1, 1]) put('head', chunk(0.12, 0.42, 0.36, { top: [0.9, 0.9], edge: 0.035 }), colour, top(side * 0.235, -0.09, -0.03, [0, 0, side * -0.1]), { vary: 0.07 })
      put('head', chunk(0.42, 0.13, 0.36, { top: [0.85, 0.85], edge: 0.035 }), colour, top(0, -0.265, 0.02), { vary: 0.07 })
      break
    case 'bald':
      for (const side of [-1, 1]) put('head', chunk(0.05, 0.12, 0.24, { edge: 0.016 }), hairColour, top(side * 0.24, 0.02, -0.1), { vary: 0.1 })
  }
  if (headset) {
    for (const side of [-1, 1]) put('head', chunk(0.075, 0.15, 0.13, { edge: 0.028 }), '#20203a', top(side * 0.29, -0.01, 0))
    for (let bow = 0; bow < 7; bow++) {
      const angle = (bow / 6) * Math.PI
      put('head', slab(0.17, 0.035, 0.05), '#20203a', top(Math.cos(angle) * 0.29, Math.sin(angle) * 0.29 + 0.03, 0, [0, 0, angle - Math.PI / 2]), { vary: 0.03 })
    }
    put('head', slab(0.02, 0.02, 0.2), '#20203a', top(-0.28, -0.09, 0.1, [0.25, 0.35, 0]))
    put('head', chunk(0.04, 0.035, 0.035, { edge: 0.01 }), colour, top(-0.2, -0.125, 0.225), { bright: 2.4, shines: true })
  }

  // The body: a block that is wider at the shoulders
  const cloth = clothes === 'shirt' ? under : colour
  put('chest', chunk(0.3 * wide, 0.34, 0.23, { top: [1.24, 0.96], edge: 0.028 }), cloth, place(0, 0.165, 0), { vary: 0.045 })
  put('hips', chunk(0.29 * wide, 0.14, 0.22, { edge: 0.022 }), trousers, place(0, 0.02, 0))
  const z = 0.113
  switch (clothes) {
    case 'hoodie':
      put('chest', chunk(0.28 * wide, 0.1, 0.27, { top: 0.82, edge: 0.03 }), colour, place(0, 0.355, -0.015, [-0.12, 0, 0]), { bright: 0.82 })
      put('chest', chunk(0.2, 0.095, 0.03, { top: [0.74, 1], edge: 0.01 }), colour, place(0, 0.075, z), { bright: 0.8 })
      for (const side of [-1, 1]) put('chest', slab(0.012, 0.11, 0.012), under, place(side * 0.045, 0.255, z + 0.012, [-0.06, 0, side * 0.08]))
      break
    case 'shirt':
      put('chest', chunk(0.045, 0.24, 0.016, { top: [0.6, 1], edge: 0.004 }), colour, place(0, 0.19, z + 0.012, [-0.05, 0, 0]))
      put('chest', chunk(0.05, 0.04, 0.022, { edge: 0.006 }), colour, place(0, 0.32, z + 0.006), { bright: 0.85 })
      for (const side of [-1, 1]) {
        put('chest', chunk(0.1, 0.045, 0.03, { edge: 0.008 }), under, place(side * 0.062, 0.335, z - 0.012, [0, side * 0.3, side * 0.45]), { bright: 1.08 })
        put('chest', slab(0.026, 0.34, 0.012), colour, place(side * 0.115 * wide, 0.17, z + 0.003, [-0.03, 0, side * -0.1]), { bright: 0.75 })
      }
      break
    case 'coat':
      put('chest', hull([new Vector3(-0.055, 0.335, 0), new Vector3(0.055, 0.335, 0), new Vector3(0, 0.1, 0.012), new Vector3(0, 0.335, 0.02)]), under, place(0, 0, z), { vary: 0.02 })
      for (const side of [-1, 1]) {
        put('chest', chunk(0.085, 0.26, 0.026, { top: [0.6, 1], edge: 0.008 }), colour, place(side * 0.066, 0.225, z + 0.006, [-0.04, 0, side * 0.17]), { bright: 1.16 })
        put('chest', chunk(0.145 * wide, 0.16, 0.23, { top: 0.97, edge: 0.02 }), colour, place(side * 0.078 * wide, -0.06, 0.004, [0, 0, side * 0.05]), { bright: 0.92 })
      }
      put('chest', chunk(0.05, 0.065, 0.012, { edge: 0.004 }), '#f4efe6', place(0.115, 0.17, z + 0.02))
      put('chest', slab(0.03, 0.01, 0.004), colour, place(0.115, 0.185, z + 0.028))
      break
    case 'vest':
      for (const side of [-1, 1]) put('chest', chunk(0.05, 0.33, 0.02, { edge: 0.006 }), '#ffd77a', place(side * 0.1 * wide, 0.17, z + 0.006, [-0.03, 0, 0]), { bright: 1.05 })
      put('chest', slab(0.36 * wide, 0.035, 0.25), '#ffd77a', place(0, 0.1, 0), { bright: 1.05 })
      break
    case 'jumper':
      put('chest', drum(0.12, 0.1, 0.07, 8), under, place(0, 0.35, 0.005), { bright: 0.95 })
      put('chest', slab(0.337 * wide, 0.05, 0.24), under, place(0, 0.18, 0), { vary: 0.03 })
  }
  for (const [side, arm, fore, hand] of [[-1, 'armL', 'foreL', 'handL'], [1, 'armR', 'foreR', 'handR']] as const) {
    const sleeve = clothes === 'vest' ? under : cloth
    put(arm, chunk(0.115, 0.23, 0.13, { top: [1.08, 1.05], edge: 0.026 }), sleeve, place(side * 0.02, -0.07, 0))
    put(fore, chunk(0.095, 0.205, 0.105, { top: [1.15, 1.15], edge: 0.02 }), sleeve, place(side * 0.02, -0.075, 0), { bright: 0.94 })
    put(fore, chunk(0.112, 0.035, 0.12, { edge: 0.01 }), clothes === 'shirt' ? colour : under, place(side * 0.02, -0.168, 0), { bright: 0.9 })
    // A block of a hand with a thumb
    put(hand, chunk(0.09, 0.095, 0.105, { edge: 0.026 }), skin, place(side * 0.02, -0.035, 0.004))
    put(hand, chunk(0.034, 0.06, 0.036, { edge: 0.01 }), skin, place(side * -0.034, -0.03, 0.035, [0.3, 0, side * 0.35]))
  }
  for (const [leg, shin] of [['legL', 'shinL'], ['legR', 'shinR']] as const) {
    put(leg, chunk(0.13, 0.2, 0.15, { edge: 0.022 }), trousers, place(0, -0.075, 0))
    put(shin, chunk(0.115, 0.17, 0.13, { edge: 0.02 }), trousers, place(0, -0.065, 0), { bright: 0.92 })
    put(shin, chunk(0.14, 0.085, 0.215, { top: [0.86, 0.8], lean: [0, -0.014], edge: 0.018 }), '#e8e1ee', place(0, -0.15, 0.03))
  }

  // One mesh for each material, moved by the joints
  const group = new Group() as Figure
  group.joints = bones
  group.add(bones.hips)
  group.updateMatrixWorld(true)
  const order = joints.map((name) => bones[name])
  const skeleton = new Skeleton(order)
  for (const shines of [false, true]) {
    const own = pieces.filter((piece) => piece.shines === shines)
    if (!own.length) continue
    const geometry = joined(own.map((piece) => {
      const index = joints.indexOf(piece.joint)
      const total = piece.geometry.getAttribute('position').count
      const [which, weight] = [new Uint16Array(total * 4), new Float32Array(total * 4)]
      for (let point = 0; point < total; point++) {
        which[point * 4] = index
        weight[point * 4] = 1
      }
      piece.geometry.applyMatrix4(order[index]!.matrixWorld)
      piece.geometry.setAttribute('skinIndex', new BufferAttribute(which, 4))
      piece.geometry.setAttribute('skinWeight', new BufferAttribute(weight, 4))
      return piece.geometry
    }))
    const mesh = new SkinnedMesh(geometry, (shines ? glow : paint) as Material)
    mesh.bind(skeleton, new Matrix4())
    mesh.castShadow = mesh.receiveShadow = !shines
    mesh.frustumCulled = false
    group.add(mesh)
  }
  return group
}

type Turn = [x: number, y?: number, z?: number]
/** How somebody holds themselves. Joints that are not named stay straight. */
export type Pose = Partial<Record<Exclude<Joint, 'eyeL' | 'eyeR' | 'browL' | 'browR' | 'mouth' | 'lipL' | 'lipR'>, Turn>> & { sits?: boolean; eyes?: number; look?: [number, number]; brows?: [height: number, tilt: number]; mouth?: [wide: number, high: number, tilt?: number]; smile?: number }
export function hold(figure: Figure, { sits, eyes = 1, look = [0, 0], brows = [0, 0], mouth = [1, 1, 0], smile = 0, ...turns }: Pose) {
  const { joints: bones } = figure
  for (const name of joints) if (!/eye|brow|mouth|lip/.test(name)) bones[name].rotation.set(...(([x, y = 0, z = 0]: Turn) => [x, y, z] as const)((turns as Partial<Record<Joint, Turn>>)[name] ?? [0]))
  if (sits) for (const side of ['L', 'R'] as const) {
    bones[`leg${side}`].rotation.x = -1.5
    bones[`shin${side}`].rotation.x = 1.45
  }
  for (const [side, sign] of [['L', -1], ['R', 1]] as const) {
    const [eye, brow] = [bones[`eye${side}`], bones[`brow${side}`]]
    eye.userData.home ??= eye.position.clone()
    brow.userData.home ??= brow.position.clone()
    eye.position.copy(eye.userData.home as Vector3).add(new Vector3(look[0] * 0.018, look[1] * 0.014, 0))
    eye.scale.y = eyes
    brow.position.copy(brow.userData.home as Vector3).add(new Vector3(0, brows[0] * 0.03, 0))
    brow.rotation.z = sign * brows[1]
  }
  bones.mouth.scale.set(mouth[0], mouth[1], 1)
  bones.mouth.rotation.z = mouth[2] ?? 0
  for (const [lip, sign] of [[bones.lipL, -1], [bones.lipR, 1]] as const) {
    lip.rotation.z = sign * smile * 0.75
    lip.position.y = (smile * 0.004) / Math.max(mouth[1], 0.5)
  }
}
