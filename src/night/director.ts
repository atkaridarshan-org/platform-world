import { MathUtils, PerspectiveCamera, Raycaster, Vector2, Vector3 } from 'three'
import { clamp, ease, mix, Spring } from './actor'
import { type Area, clearView, covered, findWords, type Move, still } from './clear'
import { hit, inside, lowest, middleOf, nearest, type Place, screenUnder, spotOf, stageUnder } from './places'
import { cut, type Shot, wide } from './show'
import type { createStage } from './stage'

/** Who leads the camera: the portal at the start, the story, or the visitor */
export type Mode = 'portal' | 'follow' | 'free'

interface Pose {
  eye: Vector3
  look: Vector3
  fov: number
  /** Metres to what is sharp */
  focus: number
  blur: number
  band: number
  bloom: number
  /** How far the middle of the picture moves in the window, from -1 to 1 */
  shift: Vector2
}
const blend = (from: Pose, to: Pose, share: number): Pose => ({
  eye: from.eye.clone().lerp(to.eye, share), look: from.look.clone().lerp(to.look, share), shift: from.shift.clone().lerp(to.shift, share),
  fov: mix(from.fov, to.fov, share), focus: mix(from.focus, to.focus, share), blur: mix(from.blur, to.blur, share), band: mix(from.band, to.band, share), bloom: mix(from.bloom, to.bloom, share),
})
const slope = (fov: number) => Math.tan(MathUtils.degToRad(fov / 2))
const angle = (slope: number) => MathUtils.radToDeg(2 * Math.atan(slope))

interface Parts {
  stage: ReturnType<typeof createStage>
  camera: PerspectiveCamera
  lens: { focus: number; blur: number; band: number }
  bloom: { strength: number }
  /** The visitor asked for less movement: cuts instead of flights */
  calm(): boolean
}

/** Moves the camera. The story leads it, until the visitor takes it and gives it back. */
export function createDirector({ stage, camera, lens, bloom, calm }: Parts) {
  let mode: Mode = 'portal'
  let [w, h] = [1, 1]
  /** What the page leaves free */
  const free: Area = { left: 0, top: 0, width: 1, height: 1 }
  let wished: Area | null = null
  /** The words and buttons of the page, which may not cover a sign in the room */
  let over: Area[] = []
  const wordsIn = findWords(stage.scene)
  /** The whole room does not fit in a tall window, so it shows one team at a time */
  const tall = () => w < h

  // The camera of the visitor: it goes around a point, and has some weight
  const goal = { x: 0, y: 1, z: 0, yaw: 0, pitch: 0.2, far: 8 }
  const springs = { x: new Spring(0, 0.9, 1), y: new Spring(0, 0.9, 1), z: new Spring(0, 0.9, 1), yaw: new Spring(0, 1.7, 1), pitch: new Spring(0, 1.7, 1), far: new Spring(8, 1.4, 1) }
  const settle = () => {
    for (const name of Object.keys(springs) as (keyof typeof springs)[]) {
      springs[name].value = goal[name]
      springs[name].speed = 0
    }
  }
  /** Where the visitor went, until they turn the camera themselves */
  let at: Place | null = null
  /** Only its big screen */
  let close = false

  // The way from one picture to another
  let from: Pose | null = null
  let gone = 0
  let takes = 1
  let now: Pose
  function fly(seconds?: number) {
    from = now
    gone = 0
    takes = seconds ?? 0
  }

  const middle = () => new Vector2(((free.left + free.width / 2) / w) * 2 - 1, 1 - ((free.top + free.height / 2) / h) * 2)

  /** The whole office, with all five teams in what the page leaves free */
  function atPortal(): Pose {
    // How far the five desks reach to the sides and up, seen from here
    const lens = Math.max((0.485 * h) / free.width, (0.19 * h) / free.height, slope(wide.fov) * 0.9)
    const [eye, look] = [new Vector3(...wide.eye), new Vector3(...wide.look)]
    return { eye, look, fov: angle(lens), focus: eye.distanceTo(new Vector3(...wide.focus)), blur: wide.blur, band: wide.band, bloom: wide.bloom, shift: middle() }
  }

  const time = () => stage.time() ?? -1
  const shotNow = () => stage.shots().findLast((shot) => time() >= shot.at) ?? wide
  /** With less movement the picture changes halfway, at once */
  const pictured = () => (calm() ? stage.shots().findLast((shot) => time() >= shot.at + shot.takes / 2) ?? wide : shotNow())
  const isWide = (shot: Shot) => shot.eye[2] > 8
  /** Where the story is, or null while it shows the whole room */
  function storyAt(): Place | null {
    const shot = shotNow()
    if (!isWide(shot)) return nearest({ x: shot.focus[0], z: shot.focus[2] })
    if (!tall()) return null
    return stage.shows()
  }

  /** What the acts ask for, and the point that is sharp */
  function played(): [Pose, Vector3] {
    const pose: Pose = { eye: new Vector3(...wide.eye), look: new Vector3(...wide.look), fov: wide.fov, focus: 0, blur: wide.blur, band: wide.band, bloom: wide.bloom, shift: middle() }
    const focus = new Vector3(...wide.focus)
    const other = new Vector3()
    for (const shot of stage.shots()) {
      const share = calm() ? Number(time() > shot.at + shot.takes / 2) : ease(time(), shot.at, shot.at + shot.takes)
      if (!share) break
      pose.eye.lerp(other.set(...shot.eye), share)
      pose.look.lerp(other.set(...shot.look), share)
      focus.lerp(other.set(...shot.focus), share)
      for (const name of ['fov', 'blur', 'band', 'bloom'] as const) pose[name] = mix(pose[name], shot[name], share)
    }
    pose.focus = pose.eye.distanceTo(focus)
    return [pose, focus]
  }

  /** Who acts: the point between them, and half the width they need. It follows slowly, so the picture stays calm. */
  let cast: { middle: Vector3; half: number } | null = null
  let last: Shot = wide
  function follow(delta: number): Pose {
    const shot = pictured()
    // Until the cut is over, or the picture slides from a place halfway
    const cuts = shot.takes <= cut && (shot !== last || time() < shot.at + shot.takes + 0.05)
    if (cuts) cast = null
    const pose = tall() && isWide(shot) ? viewed(storyAt()!) : framed(shot, ...played(), delta)
    clear(shot, pose, delta, cuts)
    last = shot
    pose.shift.x += move.x * 2
    pose.shift.y -= move.y * 2
    pose.fov = angle(slope(pose.fov) * move.more)
    if (!calm() && !(tall() && isWide(shot))) {
      // As if somebody held it
      pose.eye.x += Math.sin(stage.clock() * 0.7) * 0.012
      pose.eye.y += Math.sin(stage.clock() * 0.93 + 1) * 0.009 + stage.shaking() * 0.35
      pose.look.y += stage.shaking() * 0.9
    }
    return pose
  }

  // The picture moves a little where the page would cover a sign
  let move: Move = still
  let aim: Move | null = null
  let looked = 0
  const probe = new PerspectiveCamera()
  function clear(shot: Shot, here: Pose, delta: number, cuts: boolean) {
    looked += delta
    const fresh = shot !== last || !aim
    // Shortly before the next shot it is too late: the picture would swing there and back
    const leaves = stage.shots().some(({ at }) => at > time() && at < time() + 0.8)
    if (fresh || calm() || (looked > 0.15 && !leaves)) {
      looked = 0
      // Where the camera is, or will be when it has arrived
      const pose = time() > shot.at + shot.takes ? here : tall() && isWide(shot) ? viewed(storyAt()!) : framed(shot, { eye: new Vector3(...shot.eye), look: new Vector3(...shot.look), fov: shot.fov, focus: new Vector3(...shot.eye).distanceTo(new Vector3(...shot.focus)), blur: 0, band: 0, bloom: 0, shift: middle() }, new Vector3(...shot.focus), 0, true)
      hold(probe, pose)
      const points = isWide(shot) || shot.screen ? [] : [new Vector3(...shot.focus), ...stage.acting().heads].map((point) => point.clone().project(probe)).filter(({ x, y, z }) => z < 1 && Math.abs(x) < 0.9 && Math.abs(y) < 0.86).map(({ x, y }) => ({ x: ((x + 1) / 2) * w, y: ((1 - y) / 2) * h }))
      aim = clearView({ seen: wordsIn(probe, w, h, shot.screen), over, points, all: isWide(shot) && !tall(), middle: { x: ((pose.shift.x + 1) / 2) * w, y: ((1 - pose.shift.y) / 2) * h }, w, h }, fresh ? null : aim)
    }
    const share = cuts || calm() ? 1 : 1 - Math.exp(-delta * (tall() ? 4 : 5.5))
    move = { x: mix(move.x, aim!.x, share), y: mix(move.y, aim!.y, share), more: mix(move.more, aim!.more, share) }
  }
  const hold = (camera: PerspectiveCamera, pose: Pose) => {
    camera.aspect = w / h
    camera.fov = pose.fov
    camera.position.copy(pose.eye)
    camera.lookAt(pose.look)
    camera.updateProjectionMatrix()
    camera.projectionMatrix.elements[8] = -pose.shift.x
    camera.projectionMatrix.elements[9] = -pose.shift.y
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
    camera.updateMatrixWorld()
  }

  /** The shot as it fits in this window. `alone` is a look ahead, which leaves the camera where it is. */
  function framed(shot: Shot, pose: Pose, focus: Vector3, delta: number, alone = false): Pose {
    if (!tall()) {
      // A window that is not wide sees less to the sides, so it gets a wider lens
      pose.fov = angle(slope(pose.fov) * clamp((1.55 / (w / h)) ** 0.62, 1, 2.1))
    } else {
      // The shots are made for a wide picture. Here the camera moves in front of those who act, and goes back until they fit.
      const ahead = pose.look.clone().sub(pose.eye).normalize()
      const right = new Vector3(-ahead.z, 0, ahead.x).normalize()
      const { heads, thing } = stage.acting()
      const beside = (one: Vector3) => {
        const way = one.clone().sub(pose.eye)
        const [deep, side] = [way.dot(ahead), way.dot(right)]
        return deep > 0.5 && Math.abs(side / deep) < slope(pose.fov) * 1.6 && Math.abs(deep - pose.focus) < 1.3 ? [side] : []
      }
      // Where the change is, only those near it matter
      const seen = thing && beside(thing).length ? thing : null
      const { half: needs } = shot
      const sides = needs ? [] : [...heads.filter((head) => !seen || Math.hypot(head.x - seen.x, head.z - seen.z) < 1.25).flatMap(beside).flatMap((side) => [side - 0.42, side + 0.42]), ...(seen ? beside(seen).flatMap((side) => [side - 0.28, side + 0.28]) : [])]
      const main = focus.sub(pose.eye).dot(right)
      const [low, high] = sides.length ? [Math.min(...sides), Math.max(...sides)] : [main - (needs ?? 0.9), main + (needs ?? 0.9)]
      const middle = pose.eye.clone().addScaledVector(ahead, pose.focus).addScaledVector(right, (low + high) / 2)
      const half = Math.max((high - low) / 2, 0.7)
      const share = cast && !calm() ? 1 - Math.exp(-delta * 3.2) : 1
      const seat = cast && !alone ? { middle: cast.middle.lerp(middle, share), half: mix(cast.half, half, share) } : { middle, half }
      if (!alone) cast = seat
      const lens = clamp((seat.half / pose.focus) * (h / free.width), slope(38), slope(needs ? 72 : 54))
      const far = Math.max((seat.half * h) / (lens * free.width), pose.focus * 0.9)
      pose.look.copy(seat.middle)
      pose.eye.copy(pose.look).addScaledVector(ahead, -far)
      inside(pose.eye)
      pose.fov = angle(lens)
      pose.focus = far
    }
    return pose
  }

  const around = ({ x, y, z, yaw, pitch, far }: typeof goal, fov: number): Pose => {
    const look = new Vector3(x, y, z)
    const eye = inside(new Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(far).add(look))
    return { eye, look, fov, focus: eye.distanceTo(look), blur: 14, band: 0.3, bloom: 0.42, shift: middle() }
  }
  const ownLens = () => (tall() ? 50 : 36)
  /** A view that shows all of a place in what the page leaves free */
  function viewOf(name: Place, close = false): typeof goal {
    const { wide, tall: high, turn, down } = spotOf(name, close)
    const { x, y, z } = middleOf(name, close)
    const far = Math.max(wide / free.width, high / free.height) * h / (2 * slope(ownLens()))
    return { x, y, z, yaw: turn, pitch: down, far: Math.min(far, 11) }
  }
  const viewed = (name: Place) => around(viewOf(name), ownLens())

  function own(delta: number): Pose {
    if (at) Object.assign(goal, viewOf(at, close))
    if (calm()) settle()
    else for (const name of Object.keys(springs) as (keyof typeof springs)[]) for (let left = delta; left > 1e-6; left -= 1 / 120) springs[name].step(goal[name], Math.min(left, 1 / 120))
    return around(Object.fromEntries(Object.entries(springs).map(([name, { value }]) => [name, value])) as typeof goal, ownLens())
  }

  /** The visitor takes the camera where it is */
  function take() {
    if (mode === 'free') return void (at = null)
    const { eye, look } = now
    const way = eye.clone().sub(look)
    const far = clamp(now.focus, 1.5, 12)
    way.setLength(far)
    const target = eye.clone().sub(way)
    Object.assign(goal, { x: target.x, y: target.y, z: target.z, yaw: Math.atan2(way.x, way.z), pitch: Math.asin(way.y / far), far })
    settle()
    mode = 'free'
    at = null
    // Only the lens has a way to go
    fly(0.6)
  }

  now = atPortal()
  const ray = new Raycaster()
  let seen = false
  return {
    mode: () => mode,
    /** The place in the picture, or null for the whole room */
    place: (): Place | null => (mode === 'follow' ? storyAt() : at),
    /** The window, and what the page covers of it */
    frame(size: [number, number], area: Area, page: Area[] = []) {
      over = page
      ;[w, h] = size
      if (!wished) Object.assign(free, area)
      wished = area
    },
    go(name: Place, screen = false) {
      fly()
      mode = 'free'
      at = name
      close = screen
      Object.assign(goal, viewOf(name, close))
      settle()
    },
    /** The whole room, with nobody leading */
    look() {
      if (tall()) return this.go('developers')
      fly()
      mode = 'free'
      at = null
      const [{ eye, look }] = played()
      const way = eye.sub(look)
      Object.assign(goal, { x: look.x, y: look.y, z: look.z, yaw: 0, pitch: Math.asin(way.y / way.length()), far: way.length() })
      settle()
    },
    /** Again: the story starts from the beginning, somewhere else in the room */
    follow(again = false) {
      if (mode === 'follow' && !again) return
      fly()
      mode = 'follow'
      cast = null
    },
    portal() {
      if (mode === 'portal') return
      fly()
      mode = 'portal'
    },
    /** Pixels that a finger or the mouse went */
    drag(x: number, y: number) {
      if (mode === 'portal') return
      take()
      goal.yaw = clamp(goal.yaw - (x / Math.min(w, 900)) * 2.2, -1.15, 1.15)
      goal.pitch = clamp(goal.pitch + (y / Math.min(h, 900)) * 1.6, 0.04, 1.15)
    },
    /** Below 1 is closer */
    zoom(factor: number) {
      if (mode === 'portal') return
      take()
      goal.far = clamp(goal.far * factor, 1.6, 14.5)
    },
    /** The signs that the page covers now. For the tests. */
    covered() {
      const { at, takes, screen } = pictured()
      // On the way to a screen it is not whole yet
      return covered(wordsIn(camera, w, h, mode === 'follow' && time() > at + takes ? screen : undefined), over)
    },
    /** What is under a point of the window */
    under(x: number, y: number) {
      ray.setFromCamera(new Vector2((x / w) * 2 - 1, 1 - (y / h) * 2), camera)
      return hit(ray.ray)
    },
    /** The stage on the screen of Kargo there */
    stage(x: number, y: number) {
      return this.under(x, y) === 'release' ? stageUnder(ray.ray) : null
    },
    /** The point of the screen of Operations there, from 0 to 1 */
    screen(x: number, y: number) {
      this.under(x, y)
      return screenUnder(ray.ray, 'operations')
    },
    update(delta: number) {
      // The change can also be sent without the page, for example by a recording
      if (mode === 'portal' && stage.time() !== null && !seen) this.follow()
      seen = stage.time() !== null
      const share = calm() ? 1 : 1 - Math.exp(-delta * 5)
      if (wished) for (const side of ['left', 'top', 'width', 'height'] as const) free[side] = mix(free[side], wished[side], share)
      let pose = mode === 'portal' ? atPortal() : mode === 'follow' ? follow(delta) : own(delta)
      if (from) {
        const way = from.eye.distanceTo(pose.eye)
        // Short ways are quick, and long ones have time to get going and to come to rest
        takes ||= clamp(1 + way * 0.14, 1.1, 2.4)
        gone += delta
        const share = calm() ? 1 : ease(gone, 0, takes)
        if (share < 1) {
          pose = blend(from, pose, share)
          pose.eye.y += Math.sin(share * Math.PI) * Math.min(way * 0.07, 0.6)
          pose.eye.y = Math.max(pose.eye.y, mix(lowest(pose.eye.x, pose.eye.z), pose.eye.y, mode === 'free' ? 0 : share))
        } else from = null
      }
      now = pose
      hold(camera, pose)
      lens.focus = pose.focus
      lens.blur = pose.blur
      lens.band = pose.band
      bloom.strength = pose.bloom
    },
  }
}
export type Director = ReturnType<typeof createDirector>
