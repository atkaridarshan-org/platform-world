import { type Bone, Group, Matrix4, type Mesh, Object3D, Quaternion, Vector3 } from 'three'
import { type Figure, figure, hold, type Looks } from './figure'
import { dice } from './solids'

/** Follows a goal with weight: `frequency` is how quick it is, and below 1 `damping` lets it swing past the goal */
export class Spring {
  value: number
  speed = 0
  frequency: number
  damping: number
  constructor(value: number, frequency: number, damping: number) {
    this.value = value
    this.frequency = frequency
    this.damping = damping
  }
  step(goal: number, delta: number) {
    const w = this.frequency * Math.PI * 2
    this.speed += (w * w * (goal - this.value) - 2 * this.damping * w * this.speed) * delta
    return (this.value += this.speed * delta)
  }
}
export const clamp = (value: number, low: number, high: number) => Math.min(Math.max(value, low), high)
/** 0 before `from`, 1 after `to`, and soft at both ends */
export const ease = (time: number, from: number, to: number) => {
  const share = clamp((time - from) / (to - from), 0, 1)
  return share * share * share * (share * (share * 6 - 15) + 10)
}
export const mix = (from: number, to: number, share: number) => from + (to - from) * share

export type Point = Vector3 | (() => Vector3)
const read = (point: Point) => (point instanceof Vector3 ? point : point())

/** What somebody wants to do. The body follows in its own time: first the eyes, then the head, then the chest. */
export interface Goals {
  /** Where the chair is, in the space of the team, and where it faces */
  seat: [x: number, z: number, turn: number]
  /** Forwards, to the side, and up out of the chair */
  lean: number
  tilt: number
  rise: number
  look: Point
  /** What the head does besides looking: down, and to the shoulder */
  nod: number
  cock: number
  brows: [height: number, tilt: number]
  /** How far the eyes are open: 1 is normal */
  lids: number
  mouth: [wide: number, high: number, tilt: number]
  /** 1 is a smile, -1 the opposite */
  smile: number
  /** Where the hands are, or null when they type */
  left: Point | null
  right: Point | null
  /** Hands that hold something go with it exactly */
  grip: boolean
}

const upper = 0.185
const lower = 0.22
const down = new Vector3(0, -1, 0)
const size = 1.1

export class Actor {
  readonly seat = new Group()
  readonly body: Figure
  readonly goals: Goals
  readonly home: Goals
  private readonly springs = {
    x: new Spring(0, 1.25, 0.86), z: new Spring(0, 1.25, 0.86), turn: new Spring(0, 1.05, 0.8),
    lean: new Spring(0, 1.9, 0.62), tilt: new Spring(0, 1.7, 0.6), twist: new Spring(0, 1.35, 0.72), rise: new Spring(0, 2.6, 0.42),
    yaw: new Spring(0, 2.1, 0.7), pitch: new Spring(0, 2.3, 0.62), roll: new Spring(0, 1.8, 0.55), eyeX: new Spring(0, 9, 0.85), eyeY: new Spring(0, 9, 0.85),
    browUp: new Spring(0, 5.5, 0.5), browTilt: new Spring(0, 5, 0.6), lids: new Spring(1, 11, 0.8), wide: new Spring(1, 6, 0.6), high: new Spring(1, 6, 0.5), slant: new Spring(0, 5, 0.7), smile: new Spring(0, 4, 0.7),
  }
  private readonly hands = { left: [0, 0, 0].map(() => new Spring(0, 3.1, 0.7)), right: [0, 0, 0].map(() => new Spring(0, 3.1, 0.7)) }
  private readonly team: Matrix4
  private readonly roll: () => number
  private readonly seed: number
  /** How far the mouth is open because of what this person says, from 0 to 1 */
  voice = 0
  private time = 0
  private nextBlink = 1
  private blink = 0
  /** The head begins a little after the eyes */
  private late = { yaw: 0, pitch: 0 }

  constructor(parent: Object3D, team: Matrix4, looks: Looks, x: number, chair: Mesh, look: Point) {
    this.team = team
    this.seed = looks.seed
    this.roll = dice(looks.seed * 7)
    this.body = figure(looks)
    this.body.scale.setScalar(size)
    this.body.position.y = -0.03
    this.seat.add(chair, this.body)
    const frame = new Group()
    frame.applyMatrix4(team)
    frame.add(this.seat)
    parent.add(frame)
    this.home = { seat: [x, -0.31, 0], lean: 0.06, tilt: 0, rise: 0, look, nod: 0, cock: 0, brows: [0, 0], lids: 1, mouth: [1, 1, 0], smile: 0.15, left: null, right: null, grip: false }
    this.goals = { ...this.home }
    this.reset()
  }
  /** Sits at once where the goals are */
  reset() {
    this.voice = 0
    Object.assign(this.goals, this.home)
    const { springs, goals } = this
    springs.x.value = goals.seat[0]
    springs.z.value = goals.seat[1]
    springs.turn.value = goals.seat[2]
    for (const spring of Object.values(springs)) spring.speed = 0
    this.time = this.seed
    for (let warm = 0; warm < 240; warm++) this.step(1 / 120)
  }
  /** A push from outside, which shakes the body and lets the eyes close */
  jolt(strength: number) {
    this.springs.rise.speed += strength * 0.55
    this.springs.pitch.speed -= strength * 1.6
    this.springs.lean.speed -= strength * 0.9
    if (strength > 0.4) this.blink = 0.16
  }
  /** Once around with the chair: it starts one turn back, which looks the same */
  spin() {
    this.springs.turn.value -= Math.PI * 2
  }
  bone(name: keyof Figure['joints']): Bone {
    return this.body.joints[name]
  }
  head = () => this.bone('head').localToWorld(new Vector3(0, 0.25, 0.2))

  step(delta: number) {
    const { springs, goals, body } = this
    this.time += delta
    const { time, seed } = this
    const s = (name: keyof typeof springs, goal: number) => springs[name].step(goal, delta)
    this.seat.position.set(s('x', goals.seat[0]), 0, s('z', goals.seat[1]))
    this.seat.rotation.y = s('turn', goals.seat[2])

    // Somebody who sits still still breathes, and shifts their weight
    const breath = Math.sin(time * 1.55 + seed)
    const sway = Math.sin(time * 0.43 + seed * 2) * 0.022
    const lean = s('lean', goals.lean) + breath * 0.011
    const tilt = s('tilt', goals.tilt) + sway
    const rise = s('rise', goals.rise)

    // The gaze, seen from the chest
    const { chest, head } = body.joints
    chest.updateWorldMatrix(true, false)
    const gaze = chest.worldToLocal(read(goals.look).clone()).sub(new Vector3(0, 0.64, 0.05))
    const yaw = Math.atan2(gaze.x, gaze.z)
    const pitch = -Math.atan2(gaze.y, Math.hypot(gaze.x, gaze.z))
    const slow = Math.min(delta * 11, 1)
    this.late.yaw += (clamp(yaw, -1.25, 1.25) * 0.86 - this.late.yaw) * slow
    this.late.pitch += (clamp(pitch, -0.7, 0.75) * 0.72 - this.late.pitch) * slow
    const twist = s('twist', clamp(springs.yaw.value * 0.3, -0.3, 0.3))
    const headYaw = s('yaw', this.late.yaw)
    const headPitch = s('pitch', this.late.pitch + goals.nod + this.voice * 0.07)
    const cock = s('roll', goals.cock - headYaw * 0.06)
    const eyeX = s('eyeX', clamp((yaw - headYaw) / 0.5, -1, 1))
    const eyeY = s('eyeY', clamp(-(pitch - headPitch + goals.nod) / 0.4, -1, 1))

    // A blink now and then, and with every quick look
    this.nextBlink -= delta
    if (this.nextBlink < 0 || (Math.abs(springs.eyeX.speed) > 17 && this.nextBlink < 2.4)) {
      this.blink = 0.11
      this.nextBlink = 2 + this.roll() * 3.4
    }
    this.blink -= delta
    const lids = s('lids', this.blink > 0 ? 0.06 : goals.lids)

    hold(body, {
      sits: true,
      hips: [0], chest: [lean, twist, tilt], head: [headPitch - lean * 0.55, headYaw, cock - tilt * 0.6],
      eyes: Math.max(lids, 0.06), look: [eyeX * 1.5, eyeY * 1.25],
      brows: [s('browUp', goals.brows[0] + this.voice * 0.25) - (this.blink > 0 ? 0.25 : 0), s('browTilt', goals.brows[1])],
      mouth: [s('wide', goals.mouth[0] - this.voice * 0.12), Math.max(s('high', goals.mouth[1] + this.voice * 2.4), 0.35), s('slant', goals.mouth[2])], smile: s('smile', goals.smile),
    })
    body.joints.hips.position.y = 0.36 + rise
    const stretch = clamp(rise, -0.1, 0.05)
    body.joints.chest.scale.set(1 - stretch * 0.35, 1 + breath * 0.006 + stretch * 0.6, 1 - stretch * 0.35)
    head.updateWorldMatrix(true, false)
    this.reach('left', delta)
    this.reach('right', delta)
  }

  /** Hands on the keys: they tap in bursts, never both at once */
  private typing(side: number) {
    const { time, seed } = this
    const busy = Math.sin(time * 0.9 + seed * 3) + Math.sin(time * 0.37 + seed) > -0.35 ? 1 : 0
    const tap = Math.max(Math.sin(time * (17 + (seed % 5)) + (side > 0 ? 0 : 2.1)), 0) * busy
    return new Vector3(this.home.seat[0] + side * (0.1 + Math.sin(time * 2.3 + side) * 0.018 * busy), 0.655 + tap * 0.022, 0.075 + Math.sin(time * 3.1 + side * 2) * 0.016 * busy).applyMatrix4(this.team)
  }
  /** Bends an arm so that its hand is where it should be */
  private reach(name: 'left' | 'right', delta: number) {
    const { goals, body } = this
    const [side, arm, fore] = name === 'left' ? [-1, body.joints.armL, body.joints.foreL] : [1, body.joints.armR, body.joints.foreR]
    const wish = goals[name]
    const goal = wish ? read(wish) : this.typing(side)
    const place = new Vector3(...this.hands[name].map((spring, axis) => {
      const [frequency, damping] = goals.grip && wish ? [13, 1] : wish ? [3.1, 0.7] : [4.6, 0.8]
      spring.frequency += (frequency - spring.frequency) * Math.min(delta * 9, 1)
      spring.damping = damping
      return spring.step(goal.getComponent(axis), delta)
    }) as [number, number, number])
    const to = body.joints.chest.worldToLocal(place).sub(arm.position)
    const far = clamp(to.length(), 0.07, upper + lower - 0.004)
    const ahead = to.normalize()
    const pole = new Vector3(side * 0.55, -1, -0.35)
    pole.addScaledVector(ahead, -pole.dot(ahead)).normalize()
    const along = (upper * upper - lower * lower + far * far) / (2 * far)
    const elbow = ahead.clone().multiplyScalar(along).addScaledVector(pole, Math.sqrt(Math.max(upper * upper - along * along, 0)))
    const rest = ahead.clone().multiplyScalar(far).sub(elbow)
    const hinge = rest.clone().cross(elbow).normalize()
    const turnTo = (bone: Vector3) => {
      const y = bone.clone().normalize().negate()
      return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(hinge, y, hinge.clone().cross(y)))
    }
    if (hinge.lengthSq() < 0.5) return void arm.quaternion.setFromUnitVectors(down, ahead)
    arm.quaternion.copy(turnTo(elbow))
    fore.quaternion.copy(arm.quaternion).invert().multiply(turnTo(rest))
  }
}

/** Something that lies on a desk until a hand takes it */
export class Tool {
  readonly mesh = new Group()
  /** 1 while a hand has it */
  held = 0
  private share = 0
  private readonly rest: Matrix4
  private readonly bone: Bone
  private readonly offset: Vector3
  /** How it is held. A wrist would keep it that way, however the arm goes. */
  readonly turn: Quaternion
  constructor(parent: Object3D, rest: Matrix4, bone: Bone, offset: Vector3, turn = new Quaternion()) {
    this.turn = turn
    this.rest = rest
    this.bone = bone
    this.offset = offset
    this.mesh.matrixAutoUpdate = false
    parent.add(this.mesh)
  }
  step(delta: number) {
    this.share = clamp(this.share + (this.held ? delta : -delta) * 7, 0, 1)
    this.bone.updateWorldMatrix(true, false)
    const scale = new Vector3()
    const [from, begin] = [new Vector3(), new Quaternion()]
    const to = this.bone.localToWorld(new Vector3(0, -0.035, 0)).add(this.offset.clone().applyQuaternion(this.turn))
    this.rest.decompose(from, begin, scale)
    this.mesh.matrix.compose(from.lerp(to, this.share), begin.slerp(this.turn, this.share), new Vector3(1, 1, 1))
    this.mesh.matrixWorldNeedsUpdate = true
  }
}
