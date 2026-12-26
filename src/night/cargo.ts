import { Group, Matrix4, PointLight, type Scene, Vector3 } from 'three'
import { Spring } from './actor'
import { container, Pile } from './room'
import { card } from './screens'
import { drum, glow, place, slab } from './solids'

export const large = 1.35

/** The image on its way through the room, with everything that gets added to it, and the card with its version */
export function createCargo(scene: Scene) {
  const cargo = new Group()
  scene.add(cargo)
  const inside = glow.clone()
  const body = new Group()
  body.scale.setScalar(large)
  cargo.add(body)
  const steel = new Pile()
  container(steel, new Matrix4(), 1)
  steel.put(body, inside)
  const seal = new Group()
  seal.position.y = 0.23
  new Pile().add(drum(0.092, 0.084, 0.02, 6), '#ffd36b', 0, 0.01, 0).shine(drum(0.07, 0.07, 0.006, 6), '#b884ff', 1.6, 0, 0.022, 0).shine(slab(0.02, 0.006, 0.045), '#ffffff', 1.6, -0.018, 0.028, 0.008, [0, 0.7, 0]).shine(slab(0.02, 0.006, 0.08), '#ffffff', 1.6, 0.014, 0.028, -0.006, [0, -0.6, 0]).put(seal)
  body.add(seal)
  const labels = [0, Math.PI].map((turn) => {
    const label = card([''], 0.33, 0.085)
    label.applyMatrix4(place(0, 0, 0, [0, turn, 0]).multiply(place(0, 0.115, 0.122)))
    body.add(label)
    return label
  })
  const pins = [-0.12, 0.02, 0.14].map((x, index) => {
    const pin = new Group()
    pin.position.set(x, 0.23, 0.045 - (index % 2) * 0.07)
    new Pile().add(slab(0.012, 0.1, 0.012), '#ffe08a', 0, 0.05, 0).shine(drum(0.055, 0.001, 0.09, 3), '#ffd23f', 1.3, 0, 0.125, 0, [0, 0.5, 0]).put(pin)
    body.add(pin)
    return { pin, size: new Spring(0, 3.4, 0.34) }
  })
  const lamp = new PointLight('#ff9a55', 2.4, 3.8, 2)
  lamp.castShadow = true
  lamp.shadow.mapSize.set(1024, 1024)
  lamp.shadow.camera.near = 0.12
  lamp.shadow.bias = -0.002
  lamp.shadow.normalBias = 0.01
  lamp.shadow.radius = 3
  scene.add(lamp)


  // The version, which is all that goes on to Release
  const ticket = new Group()
  const sides = [0, Math.PI].map((turn) => {
    const side = card([''], 0.3, 0.15, { stripe: '#ff6fae' })
    side.applyMatrix4(place(0, 0, 0, [0, turn, 0]).multiply(place(0, 0, 0.006)))
    ticket.add(side)
    return side
  })
  new Pile().shine(slab(0.31, 0.16, 0.008), '#ff9ccb', 1.5, 0, 0, 0).put(ticket)
  scene.add(ticket)

  const squash = new Spring(0, 4.6, 0.3)
  const sealSize = new Spring(0, 3.6, 0.36)
  const labelSize = new Spring(0, 4.2, 0.45)
  const ticketSize = new Spring(0, 3, 0.5)
  const springs = [squash, sealSize, labelSize, ticketSize, ...pins.map(({ size }) => size)]

  const self = {
    group: cargo,
    ticket,
    /** The light from inside: its colour is how much it shines */
    inside,
    lamp,
    pins, seal, labels,
    /** Give `squash` speed, and the container bounces like something heavy */
    squash, sealSize, labelSize, ticketSize,
    /** The middle of it, to look at */
    middle: () => cargo.position.clone().add(new Vector3(0, 0.15, 0)),
    /** A point on it, that goes with it */
    on: (x: number, y: number, z: number) => () => cargo.localToWorld(new Vector3(x, y, z)),
    /** Puts it somewhere, with the squash of the moment */
    pose(turn: number, roll: number) {
      cargo.rotation.set(0, turn, roll, 'YXZ')
      const flat = squash.value
      body.scale.set(large * (1 + flat * 0.45), large * (1 - flat), large * (1 + flat * 0.45))
      cargo.updateMatrixWorld(true)
    },
    /** Writes the version on its label and on the card */
    write(version: string) {
      for (const label of labels) label.userData.write([version])
      for (const side of sides) side.userData.write(['bookstore-backend', version])
    },
    reset() {
      for (const spring of springs) spring.value = spring.speed = 0
      for (const one of [seal, ticket, ...labels, ...pins.map(({ pin }) => pin)]) one.scale.setScalar(0.001)
      cargo.visible = lamp.visible = false
    },
  }
  self.reset()
  return self
}
