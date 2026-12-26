import { BufferAttribute, BufferGeometry, Color, Matrix4, MeshBasicMaterial, MeshStandardMaterial, Vector3 } from 'three'
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

/** Everything solid shares this material: matt paint, and every face is flat */
export const paint = new MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.82, metalness: 0 })
/** Everything that shines by itself. Colours above 1 bloom. */
export const glow = new MeshBasicMaterial({ vertexColors: true })

/** Always the same row of numbers from 0 to 1, so that every visit sees the same room */
export function dice(seed: number) {
  let state = seed * 2654435761 >>> 0 || 1
  return () => {
    state ^= state << 13
    state ^= state >>> 17
    state ^= state << 5
    return (state >>> 0) / 4294967296
  }
}

interface Cut {
  /** How wide and deep the top is, as a share of the foot */
  top?: number | [number, number]
  /** How far the edges are cut off */
  edge?: number
  /** Moves the top */
  lean?: [number, number]
}
/** A chunky block with cut edges, whose middle is at 0 */
export function chunk(w: number, h: number, d: number, { top = 1, edge = Math.min(w, h, d) * 0.12, lean = [0, 0] }: Cut = {}) {
  const [topX, topZ] = typeof top === 'number' ? [top, top] : top
  const points: Vector3[] = []
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) {
    const [wide, deep] = y > 0 ? [w * topX, d * topZ] : [w, d]
    const [atX, atZ] = y > 0 ? lean : [0, 0]
    const corner = (cutX: number, cutY: number, cutZ: number) => new Vector3(x * (wide / 2 - cutX) + atX, y * (h / 2 - cutY), z * (deep / 2 - cutZ) + atZ)
    points.push(corner(0, edge, edge), corner(edge, 0, edge), corner(edge, edge, 0))
  }
  return new ConvexGeometry(points)
}
export const hull = (points: Vector3[]) => new ConvexGeometry(points)
/** A block without cut edges, for what is thin or far away */
export const slab = (w: number, h: number, d: number) => chunk(w, h, d, { edge: 0 })
/** A turned thing with few sides */
export function drum(low: number, high: number, tall: number, sides = 8) {
  const points = Array.from({ length: sides }, (_, at) => (at / sides) * Math.PI * 2).flatMap((angle) => [new Vector3(Math.cos(angle) * low, -tall / 2, Math.sin(angle) * low), new Vector3(Math.cos(angle) * high, tall / 2, Math.sin(angle) * high)])
  return new ConvexGeometry(points)
}

const colour = new Color()
/** Gives a shape its colour. Each face differs a little, as if it was cut by hand. */
export function painted(geometry: BufferGeometry, hex: string, { bright = 1, vary = 0.05, seed = 1 } = {}) {
  const roll = dice(seed + 7)
  const count = geometry.getAttribute('position').count
  const values = new Float32Array(count * 3)
  for (let face = 0; face < count; face += 3) {
    colour.set(hex).multiplyScalar(bright * (1 + (roll() - 0.5) * 2 * vary))
    for (let corner = 0; corner < 3; corner++) colour.toArray(values, (face + corner) * 3)
  }
  geometry.setAttribute('color', new BufferAttribute(values, 3))
  geometry.deleteAttribute('uv')
  return geometry
}
/** Where a shape stands, and how it is turned */
export function place(x: number, y: number, z: number, [rx, ry, rz]: [number, number, number] = [0, 0, 0]) {
  return new Matrix4().makeTranslation(x, y, z).multiply(new Matrix4().makeRotationY(ry)).multiply(new Matrix4().makeRotationX(rx)).multiply(new Matrix4().makeRotationZ(rz))
}
export const joined = (geometries: BufferGeometry[]) => mergeGeometries(geometries)
