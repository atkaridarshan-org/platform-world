import { type Camera, type Object3D, Vector3 } from 'three'

/** A part of the window, in pixels */
export interface Area { left: number; top: number; width: number; height: number }
/** Something in the room that people read: its name, and where its words are on the mesh, from the middle in metres */
export interface Words { name: string; box: [left: number, bottom: number, right: number, top: number]; whole?: boolean }
/** How the picture moves so that the page covers no words: in shares of the window, and how much more it shows */
export interface Move { x: number; y: number; more: number }
export const still: Move = { x: 0, y: 0, more: 1 }

interface Seen extends Area { name: string; whole: boolean }
/** Smaller words are only decoration */
const readable = 6

/** Finds the signs and the titles of the screens. They never move, so this happens once. */
export function findWords(scene: Object3D) {
  const all: { name: string; whole: boolean; corners: Vector3[]; ahead: Vector3 }[] = []
  scene.traverse((one) => {
    for (const { name, box: [left, bottom, right, top], whole = false } of (one.userData.words ?? []) as Words[]) {
      one.updateWorldMatrix(true, false)
      const corners = [[left, bottom], [right, bottom], [right, top], [left, top]].map(([x, y]) => new Vector3(x, y, 0).applyMatrix4(one.matrixWorld))
      all.push({ name, whole, corners, ahead: new Vector3(0, 0, 1).transformDirection(one.matrixWorld) })
    }
  })
  /** Where they are in the window. `whole` is the one screen that has to be seen completely. */
  return (camera: Camera, w: number, h: number, whole?: string): Seen[] => {
    const eye = new Vector3().setFromMatrixPosition(camera.matrixWorld)
    return all.flatMap(({ name, whole: big, corners, ahead }) => {
      if (big && name !== whole) return []
      if (eye.clone().sub(corners[0]!).dot(ahead) < 0.2) return []
      const points = corners.map((corner) => corner.clone().applyMatrix4(camera.matrixWorldInverse))
      if (points.some(({ z }) => z > -0.3)) return []
      for (const point of points) point.applyMatrix4(camera.projectionMatrix)
      const [xs, ys] = [points.map(({ x }) => ((x + 1) / 2) * w), points.map(({ y }) => ((1 - y) / 2) * h)]
      const [left, top] = [Math.min(...xs), Math.min(...ys)]
      const [width, height] = [Math.max(...xs) - left, Math.max(...ys) - top]
      return height < readable ? [] : [{ name, whole: big, left, top, width, height }]
    })
  }
}

const common = (a: Area, b: Area) => Math.max(0, Math.min(a.left + a.width, b.left + b.width) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.top + a.height, b.top + b.height) - Math.max(a.top, b.top))
/** The words that something on the page lies over */
export const covered = (seen: Seen[], over: Area[]) => seen.filter((one) => over.some((area) => common(one, area) > 0)).map(({ name }) => name)

interface View {
  seen: Seen[]
  /** What the page shows in front of the picture */
  over: Area[]
  /** Points that have to stay in the picture: the faces, or the thing it is about */
  points: { x: number; y: number }[]
  /** It shows the whole office, so everything has to be in the picture */
  all: boolean
  /** The middle of the lens */
  middle: { x: number; y: number }
  w: number
  h: number
}

/** The smallest move after which nothing is covered. It keeps the one from before where that is nearly as good, so the picture stays calm. */
export function clearView({ seen, over, points, all: whole, middle, w, h }: View, before: Move | null): Move {
  // A little air around them
  const page = over.map(({ left, top, width, height }) => ({ left: left - 5, top: top - 5, width: width + 10, height: height + 10 }))
  const window = { left: 0, top: 0, width: w, height: h }
  const way = ({ x, y, more }: Move) => Math.abs(x) * 2.4 + Math.abs(y) * 1.6 + (more - 1) * 2.2
  // Where one screen has to be seen, it is more important than its neighbours
  const one = seen.some(({ whole }) => whole)
  const cost = ({ x, y, more }: Move) => {
    const moved = (px: number, py: number) => [middle.x + (px - middle.x) / more + x * w, middle.y + (py - middle.y) / more + y * h] as const
    let sum = way({ x, y, more })
    for (const { left, top, width, height, whole: main } of seen) {
      const [l, t] = moved(left, top)
      const now = { left: l, top: t, width: width / more, height: height / more }
      const all = now.width * now.height
      const inside = common(now, window) / all
      if (!inside) {
        if (whole) sum += 3
        continue
      }
      // Half a word at the edge is not nice either
      if (inside < 0.99) sum += whole ? 3 : 0.12
      for (const area of page) {
        const share = common(now, area) / all
        if (share) sum += (3 + share * 3) * (one && !main ? 0.25 : 1)
      }
    }
    for (const { x: px, y: py } of points) {
      const [l, t] = moved(px, py)
      if (l < w * 0.04 || l > w * 0.96 || t < h * 0.07 || t > h * 0.93) sum += 2.5
      else if (page.some((area) => common({ left: l, top: t, width: 1, height: 1 }, area))) sum += 2.5
    }
    return sum
  }
  let best = before ?? still
  let least = cost(best) - (before ? 0.35 : 0)
  for (const more of [1, 1.06, 1.12, 1.2, 1.3, 1.42, 1.6, 1.8, 2, 2.2]) for (let x = -5; x <= 5; x++) for (let y = -20; y <= 20; y++) {
    const move = { x: x * 0.04, y: y * 0.02, more }
    // Too far already, whatever it uncovers
    if (way(move) >= least) continue
    const now = cost(move)
    if (now < least) [best, least] = [move, now]
  }
  return best
}
