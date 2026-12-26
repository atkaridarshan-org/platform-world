import { AdditiveBlending, DoubleSide, Group, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, Vector3 } from 'three'
import { type Actor, clamp, ease, mix, Tool } from '../actor'
import { beats, release, security } from '../journey'
import { mugShape, Pile, placeOf, shelf } from '../room'
import { board, mono, text } from '../screens'
import { type Act, at, near as close, type Show, type Sound, top, want } from '../show'
import { chunk, drum, place, slab } from '../solids'

const sec = (x: number, y: number, z: number) => at('security', x, y, z)
/** The card is with Release, and the next act takes over */
const handover = release - security
/** From here on it gets its version, and goes on the shelf */
const late = beats.tag
/** What there is to say about the signature */
const says = { key: beats.sign + 1.95, name: beats.sign + 2.3, log: beats.sign + 3.8 }

/** Build throws the container over. Security scans it, lists it, seals it, gives it its version and shelves it. Only the version flies on. */
export function securityAct(show: Show): Act {
  const { world, room } = show
  const { scene, actors, trail } = room
  const { group: cargo, ticket, inside, lamp, pins, seal, labels, squash, sealSize, labelSize, ticketSize, middle: cargoAt, on: onCargo } = show.cargo
  const [trivy, cosign] = actors.security
  const [, thrower] = actors.build
  const [kargo, mate] = actors.release

  // The light with which Trivy looks inside: a frame that goes over the container
  const beam = new Group()
  const light = new MeshBasicMaterial({ color: '#8f4dff', transparent: true, opacity: 0.32, blending: AdditiveBlending, depthWrite: false, side: DoubleSide })
  const sheet = new Mesh(new PlaneGeometry(0.42, 0.44), light)
  sheet.rotation.y = Math.PI / 2
  beam.add(sheet)
  new Pile().shine(slab(0.01, 0.01, 0.43), '#c9a4ff', 2, 0, 0.22, 0).shine(slab(0.01, 0.01, 0.43), '#c9a4ff', 2, 0, -0.215, 0).shine(slab(0.01, 0.44, 0.01), '#c9a4ff', 2, 0, 0, 0.21).shine(slab(0.01, 0.44, 0.01), '#c9a4ff', 2, 0, 0, -0.21).put(beam)
  scene.add(beam)

  // What Syft writes down
  const contents = [['express', '5.3.0'], ['mongoose', '9.13.6'], ['pino', '10.4.0'], ['cors', '2.8.6'], ['dotenv', '18.0.10']] as const
  const list = board(0.4, 0.44, 560)
  ;(list.mesh.material as MeshBasicMaterial).side = DoubleSide
  list.mesh.geometry.translate(0, 0.22, 0)
  scene.add(list.mesh)

  // What the signature says, one line after the other
  const paper = board(0.5, 0.36, 700)
  ;(paper.mesh.material as MeshBasicMaterial).side = DoubleSide
  scene.add(paper.mesh)
  // Its copy goes to the public log, which is outside
  const copy = new Group()
  new Pile().shine(slab(0.16, 0.11, 0.008), '#fff0c8', 1.1, 0, 0, 0).shine(drum(0.03, 0.03, 0.012, 6), '#b884ff', 1.8, 0.045, -0.02, 0, [Math.PI / 2, 0, 0]).put(copy)
  scene.add(copy)

  // Tools and mugs
  const tool = (actor: Actor, bone: 'handL' | 'handR', rest: Matrix4, offset: Vector3, shape: Pile) => {
    const one = new Tool(scene, rest, actor.bone(bone), offset)
    shape.put(one.mesh)
    show.tools.push(one)
    return one
  }
  const s = placeOf('security')
  const wand = tool(trivy, 'handR', s.clone().multiply(place(-0.27, top + 0.035, 0.36, [Math.PI / 2, 0, 1.1])), new Vector3(0, 0, 0.02),
    new Pile().add(chunk(0.055, 0.17, 0.06, { edge: 0.012 }), '#dcd6ff', 0, 0, 0).add(chunk(0.13, 0.055, 0.085, { edge: 0.014 }), '#6d49c9', 0, -0.1, 0.02).shine(slab(0.11, 0.012, 0.05), '#b884ff', 2.4, 0, -0.132, 0.02))
  const stamp = tool(cosign, 'handL', s.clone().multiply(place(0.3, top + 0.006, 0.36)), new Vector3(0, -0.13, 0),
    new Pile().add(drum(0.105, 0.095, 0.045, 6), '#ffd36b', 0, 0.0225, 0).shine(drum(0.108, 0.108, 0.008, 6), '#b884ff', 2, 0, 0.004, 0).add(drum(0.03, 0.022, 0.075, 6), '#6d49c9', 0, 0.07, 0).add(chunk(0.08, 0.06, 0.08, { edge: 0.018 }), '#8a5be0', 0, 0.13, 0))
  const mugs = [[-0.92, 0.38, '#f0ddc8'], [0.93, 0.36, '#8a5be0']].map(([x, z, hex]) => {
    const group = new Group()
    group.position.copy(sec(x as number, top, z as number))
    mugShape(hex as string).put(group)
    scene.add(group)
    return { group, high: 0, speed: 0 }
  })

  const [lets, stay, thrown] = [0.74, sec(0, top, 0), new Vector3()]
  const caught = new Vector3()
  /** Holds it from its near end, one hand on each side */
  const near = (side: number) => onCargo(-0.19, 0.13, side * 0.175)

  let time = 0
  function moveCargo() {
    let turn: number
    let roll: number
    if (time < lets) {
      // A short swing back, and then the throw
      const [back, forth] = [ease(time, 0.1, 0.46), clamp((time - 0.46) / (lets - 0.46), 0, 1) ** 1.8]
      thrown.set(mix(mix(0.6, 0.42, back), 0.9, forth), mix(mix(0.86, 0.74, back), 1.08, forth), mix(mix(0.15, 0.05, back), 0.24, forth))
      cargo.position.copy(at('build', thrown.x, thrown.y, thrown.z))
      turn = 0.26 - back * 0.25 + forth * 0.3
      roll = back * 0.16 - forth * 0.3
    } else if (time < beats.land) {
      const share = (time - lets) / (beats.land - lets)
      const from = at('build', 0.9, 1.08, 0.24)
      cargo.position.lerpVectors(from, stay, share)
      cargo.position.y = mix(from.y, stay.y, share) + share * (1 - share) * 2.15
      turn = 0.31 * (1 - share)
      roll = mix(-0.14, 0.05, share) - Math.sin(share * Math.PI) * 0.16
    } else {
      const since = time - beats.land
      cargo.position.copy(stay)
      // It bounces twice, each time less
      cargo.position.y += Math.abs(Math.sin(since * 9.5)) * 0.075 * Math.exp(-since * 5.2) * (since < 0.99 ? 1 : 0)
      roll = Math.sin(since * 19) * 0.05 * Math.exp(-since * 6)
      turn = 0
      const held = ease(time, late + 1.02, late + 1.46)
      if (held > 0) {
        const { seat } = cosign
        // Both sides look the same, so it can go the shorter way around
        const [facing, reach] = [seat.rotation.y, 0.47]
        const own = sec(seat.position.x + Math.sin(facing) * reach, 0.93 + Math.sin(ease(time, late + 1.4, late + 2.4) * Math.PI) * 0.06, seat.position.z + Math.cos(facing) * reach)
        cargo.position.lerp(own, held)
        turn = mix(-Math.PI, facing - Math.PI / 2, held)
        const pushed = ease(time, late + 2.38, late + 2.88)
        cargo.position.lerp(sec(shelf.x, shelf.rows[shelf.free]!, shelf.z), pushed)
        turn = mix(turn, 0, pushed)
        roll = Math.sin(ease(time, late + 1.1, late + 1.8) * Math.PI) * 0.09
      }
    }
    show.cargo.pose(turn, roll)
  }

  /** Everything on the desk of Security feels it */
  function thud(strength: number) {
    squash.speed += strength * 7
    show.shake(strength)
    for (const mug of mugs) mug.speed = strength * 0.95
  }

  const looks = { trivy: trivy.head, cosign: cosign.head, thrower: thrower.head }
  const scan = () => ease(time, 3.02, 4.45)
  const line = () => clamp((time - beats.list - 0.25) / 1.45, 0, 1) * contents.length
  const lineAt = () => sec(-0.05, 1.33 - line() * 0.06, 0.02)

  /** Who does what, and when */
  const script: [time: number, act: () => void][] = [
    // Build throws it over. The two at Security notice one after the other.
    [0, () => {
      want(thrower, { left: onCargo(-0.3, 0.12, 0.02), right: onCargo(0.3, 0.12, 0.02), grip: true, look: looks.cosign, lean: 0.02, smile: 0.6, brows: [0.4, 0] })
    }],
    [0.1, () => want(thrower, { seat: [0.56, -0.31, -0.28], lean: -0.06, rise: -0.035, brows: [-0.4, 0.25] })],
    [0.22, () => want(cosign, { look: looks.thrower, left: sec(0.46, 0.63, 0.06), right: sec(0.74, 0.63, 0.06) })],
    [0.4, () => want(cosign, { brows: [0.7, -0.1] })],
    [0.46, () => want(thrower, { seat: [0.62, -0.28, 0.55], lean: 0.3, rise: 0.05, mouth: [0.9, 2.4, 0] })],
    [0.5, () => want(trivy, { look: looks.thrower })],
    [lets, () => {
      want(thrower, { grip: false, left: at('build', 0.78, 1.02, 0.3), right: at('build', 0.88, 1.06, 0.38), look: cargoAt })
      want(cosign, { look: cargoAt, rise: 0.05, lids: 1.25, mouth: [0.75, 2.2, 0], smile: -0.2, left: sec(0.22, 0.86, 0.06), right: sec(0.42, 0.9, 0.14), lean: 0.2 })
      want(trivy, { look: cargoAt, brows: [1.1, -0.3], lids: 1.35, mouth: [0.7, 2.6, 0], smile: -0.4 })
    }],
    // Trivy ducks, because it goes past the nose
    [0.94, () => want(trivy, { rise: -0.09, lean: 0.2, tilt: 0.24, cock: 0.25, left: sec(-0.86, 1.12, -0.08), right: sec(-0.42, 1.16, 0.02), lids: 0.45 })],
    [beats.land - 0.05, () => want(cosign, { lids: 0.5 })],
    [beats.land, () => {
      thud(1)
      trivy.jolt(0.95)
      cosign.jolt(0.8)
      for (const one of Object.values(actors).flat()) if (one !== trivy && one !== cosign && one !== thrower) want(one, { look: cargoAt, brows: [0.6, 0] })
      want(cosign, { rise: 0, lean: -0.07 })
    }],
    [1.86, () => want(cosign, { lids: 1, left: onCargo(0.2, 0.345, 0.05), right: sec(0.72, 0.63, 0.06), mouth: [1, 1, 0], smile: 0.7, brows: [0.3, 0], lean: 0.12 })],
    // Up again, first with the eyes
    [1.92, () => want(trivy, { lids: 1.3, look: cargoAt, cock: 0.1 })],
    [2.08, () => want(trivy, { rise: 0, tilt: 0.05, left: null, right: sec(-0.42, 0.66, 0.1), brows: [0.5, 0.05] })],
    [2.24, () => want(trivy, { look: looks.thrower, brows: [-0.35, 0.42], lids: 0.72, mouth: [0.8, 0.9, 0.12], smile: -0.7 })],
    [2.0, () => want(thrower, { left: at('build', 0.42, 0.82, 0.1), right: at('build', 0.7, 0.82, 0.1), lean: -0.05, seat: [0.56, -0.31, 0.3], brows: [0.8, -0.3], mouth: [1.1, 1, 0], smile: 1, rise: 0 })],
    // Trivy: takes the scanner, a little swing up, and then once over everything
    [2.56, () => want(trivy, { look: sec(-0.27, 0.62, 0.36), right: sec(-0.27, 0.68, 0.34), lean: 0.2, brows: [0, 0.1], lids: 1, smile: 0 })],
    [2.6, () => want(cosign, { left: sec(0.46, 0.63, 0.08) })],
    [2.8, () => void (wand.held = 1)],
    [2.84, () => want(trivy, { right: sec(-0.4, 1.12, 0.02), look: cargoAt, lean: 0.0, cock: 0.1 })],
    [3.02, () => want(trivy, { right: () => sec(mix(-0.27, -0.09, scan()), 1.09 - Math.sin(scan() * Math.PI) * 0.03, 0.05), look: () => sec(mix(-0.26, 0.26, scan()), 0.72, 0.1), lean: 0.36, brows: [-0.3, 0.24], lids: 0.8, mouth: [0.7, 0.9, 0.1] })],
    [3.1, () => {
      want(thrower, thrower.home)
      want(cosign, { look: () => sec(mix(-0.26, 0.26, scan()), 0.75, 0.1), cock: -0.12, lean: 0.17 })
    }],
    [beats.found, () => {
      trivy.jolt(0.35)
      want(trivy, { lean: 0.02, look: () => sec(0, 0.98, 0), brows: [1.1, -0.1], lids: 1.35, mouth: [0.6, 2.3, 0], cock: 0 })
    }],
    [beats.found + 0.16, () => want(cosign, { look: () => sec(0, 0.98, 0), brows: [0.8, 0.1], lids: 1.15 })],
    // Known problems get reported. They do not stop the image.
    [beats.found + 0.52, () => {
      wand.held = 0
      want(trivy, { look: looks.cosign, right: sec(-0.24, 0.98, 0.0), left: sec(-0.95, 0.98, 0.0), rise: 0.035, tilt: -0.05, cock: -0.24, brows: [0.9, -0.22], lids: 0.85, mouth: [1, 0.9, 0.1], smile: 0.2 })
    }],
    [beats.found + 0.7, () => want(cosign, { look: looks.trivy, brows: [0.4, 0], lids: 1 })],
    // Syft: one tap, and then reading along with every line
    [beats.list, () => want(cosign, { look: sec(0.6, 0.68, 0.14), left: null, right: null, cock: 0, brows: [0, 0] })],
    [beats.list + 0.24, () => {
      want(cosign, { look: lineAt, left: sec(0.42, 0.64, 0.04), right: () => sec(0.36, 1.2 - line() * 0.05, 0.02), lean: 0.14, smile: 0.4 })
      want(trivy, { rise: 0, tilt: 0, cock: 0.12, left: null, right: null, look: lineAt, lids: 1.15, brows: [0.6, 0], mouth: [0.8, 1.5, 0], smile: 0.3 })
    }],
    ...contents.map((_, index): [number, () => void] => [beats.list + 0.42 + index * 0.29, () => want(cosign, { nod: index % 2 ? 0.02 : 0.13 })]),
    [6.98, () => {
      want(cosign, { nod: 0, right: null })
      want(trivy, { look: () => list.mesh.localToWorld(new Vector3(0, 0.2, 0)), right: sec(-0.42, 0.66, 0.12), cock: 0.12, lean: 0.1 })
    }],
    // cosign: takes the stamp, lifts it high, waits, and then with full weight
    [beats.sign, () => want(cosign, { look: sec(0.3, 0.66, 0.36), left: sec(0.31, 0.78, 0.34), lean: 0.22, smile: 0 })],
    [beats.sign + 0.26, () => void (stamp.held = 1)],
    [beats.sign + 0.32, () => want(cosign, { look: () => sec(0, 0.86, 0), left: sec(0.16, 1.2, 0.12), lean: 0.02, rise: 0.1, tilt: -0.08, brows: [-0.4, 0.4], lids: 0.75, mouth: [0.7, 0.9, 0] })],
    [beats.sign + 0.62, () => want(trivy, { look: () => sec(0.2, 1.35, 0.1), brows: [1, -0.2] })],
    [beats.sign + 0.86, () => want(cosign, { left: sec(0.2, 1.42, 0.1), lean: -0.06, rise: 0.2 })],
    [beats.sign + 1.06, () => want(cosign, { grip: true, left: () => cargo.localToWorld(new Vector3(0, 0.48 - squash.value * 0.25, 0)), lean: 0.36, rise: 0.03, tilt: 0.12, mouth: [1.25, 1.4, 0], lids: 0.4 })],
    [beats.sign + 1.16, () => {
      thud(0.75)
      trivy.jolt(0.6)
      cosign.jolt(0.2)
      sealSize.speed = 0
    }],
    [beats.sign + 1.56, () => want(cosign, { grip: false, left: sec(0.26, 1.16, 0.12), lean: 0.05, rise: 0.05, tilt: 0, lids: 1.2, brows: [0.9, 0], mouth: [1.1, 1, 0], smile: 1 })],
    [beats.sign + 1.66, () => want(trivy, { look: () => sec(0, 0.9, 0), smile: 0.8, mouth: [1, 1, 0], brows: [0.6, 0] })],
    [beats.sign + 1.86, () => want(cosign, { left: sec(0.31, 0.78, 0.34), rise: 0 })],
    [beats.sign + 2.12, () => void (stamp.held = 0)],
    [says.key + 0.1, () => {
      want(trivy, { look: () => paper.mesh.position, lean: 0.16, cock: 0.1, brows: [0.7, 0] })
      want(cosign, { look: () => paper.mesh.position, lids: 1, mouth: [1, 1, 0] })
    }],
    // This one is proud of the name on it
    [says.name + 0.1, () => want(cosign, { left: sec(0.33, 1.1, 0.04), lean: 0.1, brows: [0.7, 0], smile: 1 })],
    [says.name + 0.5, () => want(trivy, { nod: 0.14, smile: 0.7 })],
    [says.log + 0.1, () => {
      want(cosign, { look: () => copy.position, left: sec(0.5, 1.02, -0.1), tilt: -0.12, brows: [1, 0], lids: 1.2 })
      want(trivy, { look: () => copy.position, nod: 0, tilt: -0.14, brows: [1, 0], lids: 1.25, mouth: [0.7, 1.6, 0] })
    }],
    [says.log + 1.2, () => {
      want(cosign, { look: looks.trivy, left: null, tilt: 0, lids: 1 })
      want(trivy, { look: looks.cosign, tilt: 0, lids: 1, mouth: [1, 1, 0], smile: 0.8 })
    }],
    // The list goes with the image, and has a seal of its own
    [beats.attach + 0.1, () => {
      want(trivy, { right: sec(-0.22, 1.12, 0.06), look: () => list.mesh.getWorldPosition(new Vector3()), lean: 0.2, brows: [0.2, 0.1] })
      want(cosign, { left: null, look: () => list.mesh.getWorldPosition(new Vector3()) })
    }],
    [beats.attach + 0.72, () => {
      squash.speed += 1.6
      want(trivy, { right: onCargo(-0.16, 0.35, 0.02), look: cargoAt })
    }],
    // The version comes last
    [beats.tag - 0.12, () => want(cosign, { left: sec(0.42, 0.65, 0.12), look: sec(0.45, 0.62, 0.14), lean: 0.18 })],
    [beats.tag - 0.04, () => want(trivy, { right: null, lean: 0.08, smile: 0.4 })],
    [beats.tag + 0.14, () => want(cosign, { left: sec(0.36, 0.86, 0.26), look: () => sec(0, 0.72, 0.15), lean: 0.12 })],
    [beats.tag + 0.32, () => want(cosign, { grip: true, left: sec(0.13, 0.73, 0.19), lean: 0.42, tilt: 0.1 })],
    [beats.tag + 0.42, () => {
      squash.speed += 1.9
      labelSize.speed = 6
      show.shake(0.23)
    }],
    [beats.tag + 0.56, () => want(cosign, { left: sec(0.24, 0.73, 0.2) })],
    // Up with it: breath, down, lift, around and in
    [late + 0.62, () => want(cosign, { seat: [0.68, -0.3, -1.42], left: null, right: null, look: cargoAt, lean: 0.08, tilt: 0, brows: [-0.2, 0.2] })],
    [late + 0.7, () => want(cosign, { grip: false, left: near(1), right: near(-1) })],
    [late + 0.8, () => want(trivy, { look: cargoAt, right: sec(-0.3, 0.76, 0.0), lean: 0.3, brows: [0.3, 0] })],
    [late + 0.9, () => want(cosign, { rise: -0.05, lean: 0.22, brows: [-0.6, 0.5], lids: 0.6, mouth: [1.2, 1.1, 0], smile: -0.4 })],
    [late + 1.02, () => want(cosign, { grip: true, rise: 0.035, lean: 0.0 })],
    [late + 1.2, () => want(trivy, { right: sec(-0.12, 0.84, 0.05), lean: 0.36 })],
    [late + 1.46, () => want(cosign, { seat: [0.72, -0.3, 1.5], lids: 0.8, look: sec(shelf.x, 1.02, shelf.z) })],
    [late + 1.6, () => want(trivy, { right: null, lean: 0.06, look: cargoAt, brows: [0.7, -0.15] })],
    // The chair rolls back a little, and then it goes in with everything
    [late + 2.02, () => want(cosign, { seat: [0.68, -0.3, 1.52], lean: -0.04 })],
    [late + 2.26, () => want(cosign, { seat: [1.02, -0.3, 1.52], lean: 0.34, brows: [-0.4, 0.4] })],
    [late + 2.84, () => {
      squash.speed += 2.2
      cosign.jolt(0.25)
    }],
    [late + 2.96, () => want(cosign, { grip: false, lean: 0.02, left: sec(1.2, 0.98, -0.12), right: sec(1.18, 1.0, -0.42), lids: 1, brows: [0.6, 0], mouth: [1, 1, 0], smile: 1 })],
    // Kargo finds the new version. Only that travels on.
    [late + 3, () => {
      ticketSize.speed = 4
      want(cosign, { look: () => ticket.position })
      want(trivy, { look: () => ticket.position, smile: 0.6 })
    }],
    [late + 3.44, () => want(cosign, { seat: [0.6, -0.31, 0.45], left: null, right: null })],
    // Release: the eyes see it first, then the head, then the hands stop
    [late + 3.46, () => want(kargo, { look: () => ticket.position })],
    [late + 3.62, () => want(kargo, { brows: [0.95, 0], lids: 1.25, left: null, right: at('release', -0.34, 0.74, 0.08) })],
    [late + 3.9, () => want(kargo, { rise: 0.03, mouth: [0.7, 1.9, 0], seat: [-0.56, -0.31, -0.3] })],
    [late + 4.1, () => want(kargo, { right: at('release', -0.18, 1.04, 0.1), tilt: 0.04, lean: 0.04 })],
    [late + 4.56, () => {
      kargo.jolt(0.22)
      want(kargo, { right: at('release', -0.2, 0.9, 0.12), rise: 0, seat: [-0.56, -0.31, 0.25], tilt: 0, lean: 0.08, lids: 1 })
    }],
    [late + 4.74, () => want(mate, { look: () => ticket.position, brows: [0.7, 0], lids: 1.15 })],
    [late + 4.9, () => want(kargo, { nod: 0.12, brows: [0.3, 0.1], mouth: [0.9, 1, 0] })],
    [late + 5.22, () => want(kargo, { nod: 0, smile: 1, brows: [0.7, 0] })],
    [late + 5.4, () => want(kargo, { look: mate.head, cock: 0.1 })],
    [late + 5.55, () => want(mate, { look: kargo.head, smile: 1, nod: 0.1 })],
    // And behind them, two people are pleased with their work
    [late + 5.1, () => {
      want(trivy, { look: looks.cosign, right: sec(-0.2, 1.12, -0.06), lean: 0.12, smile: 1, brows: [0.8, 0] })
      want(cosign, { look: looks.trivy, left: sec(0.24, 1.12, -0.06), lean: 0.12, smile: 1, brows: [0.8, 0], seat: [0.6, -0.31, 0] })
    }],
    [late + 5.46, () => {
      want(trivy, { right: sec(-0.3, 1.2, -0.16) })
      want(cosign, { left: sec(0.32, 1.2, -0.16) })
    }],
    [late + 5.68, () => {
      want(trivy, { grip: true, right: sec(-0.045, 1.1, 0), lean: 0.26, tilt: -0.14 })
      want(cosign, { grip: true, left: sec(0.045, 1.1, 0), lean: 0.26, tilt: 0.14 })
    }],
    [late + 5.8, () => {
      trivy.jolt(0.2)
      cosign.jolt(0.2)
    }],
    [late + 6, () => {
      want(trivy, { ...trivy.home, smile: 1 })
      want(cosign, { ...cosign.home, smile: 1 })
    }],
  ]

  function moveTicket() {
    const go = ease(time, late + 3.34, late + 4.54)
    const out = ease(time, late + 2.96, late + 3.3)
    const from = sec(shelf.x, shelf.rows[shelf.free]! + 0.17, mix(shelf.z + 0.15, 0.12, out))
    kargo.bone('handR').getWorldPosition(caught).add(new Vector3(0.02, 0.085, 0.07))
    const to = go < 1 ? at('release', -0.17, 1.12, 0.17) : caught
    if (go < 1) ticket.position.lerpVectors(from, to, go)
    else ticket.position.lerp(caught, 0.35)
    ticket.position.y += Math.sin(go * Math.PI) * 0.5
    ticket.position.z += Math.sin(go * Math.PI) * 0.1
    const sway = Math.sin(go * Math.PI)
    ticket.rotation.set(-0.12 - sway * 0.3, mix(-0.05, -0.3, go) + sway * 0.5, Math.sin(go * Math.PI * 2) * -0.34, 'YXZ')
    ticket.scale.setScalar(Math.max(ticketSize.value, 0.001))
  }
  function moveList() {
    const [aside, into] = [ease(time, 6.95, 7.5), ease(time, beats.attach + 0.12, beats.attach + 0.72)]
    const grown = ease(time, beats.list + 0.12, beats.list + 1.6)
    const { mesh } = list
    mesh.visible = grown > 0.01 && into < 0.99
    if (!mesh.visible) return
    const flutter = Math.sin(time * 5) * 0.02 + show.shaking() * 1.2
    mesh.position.copy(sec(0, 0.92, -0.02)).lerp(sec(-0.36, top, 0.4), aside).lerp(sec(0, 0.9, 0), into)
    mesh.position.y += Math.sin(into * Math.PI) * 0.42 + Math.sin(aside * Math.PI) * 0.08
    mesh.rotation.set(-0.1 - into * 1.2, aside * 0.35 * (1 - into), flutter - aside * 0.06, 'YXZ')
    const size = mix(mix(1, 0.62, aside), 0.4, into)
    mesh.scale.set(size, size * mix(0.12, 1, grown), size)
    const [shown, signed] = [Math.floor(line() + 0.001), time > beats.attach - 0.3]
    list.draw(`${shown} ${signed}`, (pen, w, h) => {
      pen.fillStyle = '#fff4df'
      pen.fillRect(0, 0, w, h)
      pen.fillStyle = '#b07bff'
      pen.fillRect(0, 0, w, h * 0.035)
      text(pen, 'What is inside', w * 0.07, h * 0.16, h * 0.095, { colour: '#2a1a4a', weight: 700 })
      contents.slice(0, shown).forEach(([name, number], index) => {
        text(pen, name, w * 0.07, h * (0.31 + index * 0.135), h * 0.078, { colour: '#2a1a4a', font: mono })
        text(pen, number, w * 0.93, h * (0.31 + index * 0.135), h * 0.078, { colour: '#7a4bd0', font: mono, align: 'right' })
      })
      if (shown === contents.length) text(pen, '… and all of Linux below', w * 0.07, h * 0.955, h * 0.055, { colour: '#7d7296', weight: 500 })
      if (!signed) return
      for (const [radius, colour] of [[0.13, '#ffc24d'], [0.09, '#7d42e0']] as const) {
        pen.fillStyle = colour
        pen.beginPath()
        for (let corner = 0; corner < 6; corner++) pen.lineTo(w * 0.8 + Math.cos(corner * (Math.PI / 3)) * w * radius, h * 0.8 + Math.sin(corner * (Math.PI / 3)) * w * radius)
        pen.fill()
      }
    })
  }

  function moveSignature() {
    const [grown, away] = [ease(time, says.key, says.key + 0.4), ease(time, beats.attach - 0.1, beats.attach + 0.4)]
    const { mesh } = paper
    mesh.visible = grown > 0.01 && away < 0.99
    mesh.position.copy(sec(0, 1.12 - away * 0.24, 0.02))
    mesh.position.y += Math.sin(time * 2.1) * 0.006
    mesh.rotation.set(-0.06, 0, Math.sin(time * 1.7) * 0.012)
    mesh.scale.setScalar(Math.max(grown * (1 - away), 0.001))
    const lines = ([[says.key, 'Key', 'none stored'], [says.name, 'Signed by', 'ci-workflows'], [says.log + 0.75, 'Public log', 'in Rekor']] as const).filter(([from]) => time >= from)
    paper.draw(`${lines.length}`, (pen, w, h) => {
      pen.fillStyle = '#fff4df'
      pen.fillRect(0, 0, w, h)
      pen.fillStyle = '#ffc24d'
      pen.fillRect(0, 0, w, h * 0.05)
      text(pen, 'Signature', w * 0.06, h * 0.23, h * 0.14, { colour: '#2a1a4a', weight: 700 })
      lines.forEach(([, name, value], index) => {
        text(pen, name, w * 0.06, h * (0.45 + index * 0.2), h * 0.105, { colour: '#6b5f88', weight: 500 })
        text(pen, value, w * 0.94, h * (0.45 + index * 0.2), h * 0.115, { colour: '#6a35c9', align: 'right', weight: 700 })
      })
    })
    // Over their heads and out through the window
    const flown = clamp((time - says.log) / 1.15, 0, 1)
    copy.visible = flown > 0 && flown < 1
    copy.position.copy(sec(0.1, 1.15, 0.06)).lerp(new Vector3(-1.7, 3.3, -5.2), flown ** 1.5)
    copy.position.y += Math.sin(flown * Math.PI) * 0.25
    copy.rotation.set(0, flown * 7, Math.sin(flown * 8) * 0.3)
  }

  return {
    starts: security,
    cast: [[trivy, 0, late + 7], [cosign, 0, late + 7], [thrower, 0, 3.4], [kargo, late + 3.4, handover], [mate, late + 4.7, handover]],
    script,
    before(now, delta) {
      time = now
      const image = world.images.find(({ digest }) => digest === world.runs.at(-1)!.digest)
      pins.forEach(({ pin, size }, index) => {
        // As many as Trivy found, and they go when the report is sent
        const up = image?.scanned && index < image.findings && time > beats.found + index * 0.13 && time < beats.list + 0.05 + index * 0.08
        pin.scale.setScalar(Math.max(size.step(up ? 1 : 0, delta), 0.001))
      })
      seal.scale.setScalar(Math.max(sealSize.step(time > beats.sign + 1.42 ? 1 : 0, delta), 0.001))
      const tagged = Math.max(labelSize.step(time > beats.tag + 0.42 ? 1 : 0, delta), 0.001)
      for (const label of labels) label.scale.setScalar(tagged)
      ticketSize.step(time > late + 3 ? 1 : 0, delta)
      for (const mug of mugs) {
        mug.speed -= 7.5 * delta
        mug.high += mug.speed * delta
        if (mug.high < 0) {
          mug.high = 0
          mug.speed = mug.speed < -0.25 ? -mug.speed * 0.35 : 0
        }
        mug.group.position.y = top + mug.high
        mug.group.rotation.z = mug.high * 1.4
      }
      moveCargo()
    },
    after(now) {
      time = now
      if (time > late + 1.02) moveCargo()
      moveList()
      moveSignature()
      if (time < handover) moveTicket()

      const seen = scan()
      beam.visible = time > 2.98 && time < 4.5
      beam.position.copy(sec(mix(-0.33, 0.33, seen), 0.72, 0))
      // It shines more while somebody looks into it
      inside.color.setScalar(1.75 + (beam.visible ? 0.8 : 0) + Math.max(squash.value, 0) * 6 + Math.sin(time * 2.2) * 0.1)
      const stored = ease(time, late + 2.5, late + 3.2)
      lamp.position.copy(cargo.position).add(new Vector3(mix(0, -0.05, stored), mix(0.4, 0.1, stored), mix(-0.22, 0.62, stored)))
      lamp.intensity = 2.5 + (beam.visible ? 0.5 : 0) + Math.max(squash.value, 0) * 8 - stored * 1.1

      trail.image.color.setScalar(time < late + 2.9 ? 1.35 : mix(1.35, 0.35, ease(time, late + 2.9, late + 4.2)))
      trail.version.color.setScalar(mix(0.3, 1.5, ease(time, late + 3.1, late + 3.8)))
    },
    reset() {
      time = 0
      wand.held = stamp.held = 0
      beam.visible = list.mesh.visible = paper.mesh.visible = copy.visible = false
      for (const mug of mugs) {
        mug.high = mug.speed = mug.group.rotation.z = 0
        mug.group.position.y = top
      }
    },
    shots: [
      { at: -1.2, takes: 1.2, ...close, blur: 22, eye: [-0.55, 1.75, 1.75], look: [-0.85, 1.0, -2.1], fov: 41, focus: [-0.9, 1, -2.1] },
      { at: 1.25, takes: 1.5, ...close, eye: [0.08, 1.24, -0.12], look: [-0.1, 0.99, -2.4], fov: 40, focus: [-0.3, 1, -2.2] },
      { at: 3.0, takes: 2.0, ...close, eye: [-0.12, 1.16, -0.5], look: [-0.22, 1.0, -2.4], fov: 40, focus: [-0.4, 1, -2.25] },
      { at: 4.9, takes: 1.5, ...close, eye: [-0.1, 1.22, -0.34], look: [0.14, 1.04, -2.4], fov: 41, focus: [0.2, 1, -2.2] },
      { at: beats.sign - 0.1, takes: 1.1, ...close, eye: [-0.16, 1.42, -0.2], look: [0.1, 0.92, -2.35], fov: 40, focus: [0.15, 1, -2.2] },
      { at: beats.attach, takes: 1.3, ...close, eye: [0.05, 1.18, -0.2], look: [0.06, 0.94, -2.3], fov: 40, focus: [0, 0.9, -2.1] },
      // In front of the gate, not behind it
      { at: late + 0.6, takes: 1.5, ...close, eye: [0.75, 1.34, -0.02], look: [0.86, 0.98, -2.4], fov: 49, focus: [0.9, 1, -2.3] },
      { at: late + 3.05, takes: 1.6, ...close, eye: [1.78, 1.36, 0.1], look: [2.12, 1.08, -1.9], fov: 45, focus: [2.1, 1, -1.65] },
    ],
    words: [
      [0, 'Build: “Catch this!”', thrower],
      [1.52, '“It’s only a small change.”', thrower],
      [2.77, 'Trivy looks for security problems.'],
      [beats.found + 0.07, (world) => {
        const run = world.runs.at(-1)
        const findings = world.images.find(({ digest }) => digest === run?.digest)?.findings ?? 0
        return `It reports ${['none', 'one', 'two', 'three'][findings]!}.`
      }],
      [beats.list + 0.5, 'Syft lists what is inside.'],
      [beats.sign + 0.05, 'cosign signs it. There is no key to steal.'],
      [says.name, 'It names the pipeline: ci-workflows.'],
      [says.log, 'A public log records it: Rekor.'],
      [beats.attach - 0.2, 'The list of contents is signed and attached too.'],
      [beats.tag, 'Last, it gets a version.'],
      [late + 1.55, 'It is ready in ECR.'],
      [late + 3.05, 'Kargo sees the new version.'],
      [late + 4.6, 'Kargo: “Dev should run this version.”', kargo],
    ],
    sounds: [
      [0.5, 'whoosh'], [beats.land, 'thud'], [beats.land + 0.33, 'thud', 0.3],
      [3.02, 'scan'], ...[0, 1, 2].map((index): Sound => [beats.found + index * 0.13, 'found']),
      [beats.list + 0.24, 'typing'],
      [beats.sign + 0.8, 'whoosh', 0.5], [beats.sign + 1.16, 'stamp'],
      [beats.attach + 0.12, 'paper'], [beats.tag + 0.42, 'label'],
      [late + 1.4, 'whoosh', 0.4], [late + 2.84, 'shelf'], [late + 3.34, 'card'], [late + 4.56, 'clap', 0.35], [late + 5.8, 'clap'],
    ],
  }
}
