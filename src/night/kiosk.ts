import { Group, type MeshBasicMaterial, type Scene } from 'three'
import { environments, type World } from '../platform/world'
import { Pile } from './room'
import { board, box, mono, text } from './screens'
import { chunk, place, slab } from './solids'

/** Where the visitor's own screen stands, how wide it is and how high it begins. It fills the gap between Developers and the cluster, so it hides nobody. */
export const kiosk = { x: -1.9, z: 5, wide: 0.8, foot: 0.58 }

/** Backstage: the screen at which a visitor starts. It shows in short what the page says. */
export function createKiosk(scene: Scene) {
  const base = place(kiosk.x, 0, kiosk.z)
  new Pile().from(base)
    .add(chunk(0.66, 0.07, 0.44, { edge: 0.02 }), '#15152f', 0, 0.035, -0.02)
    .add(chunk(0.2, kiosk.foot, 0.12, { top: 0.8, edge: 0.025 }), '#2f2660', 0, kiosk.foot / 2, -0.06)
    .shine(slab(0.5, 0.012, 0.012), '#ffb35c', 1.3, 0, 0.055, 0.2)
    .put(scene)
  const head = new Group()
  head.position.set(kiosk.x, kiosk.foot, kiosk.z)
  new Pile()
    .add(chunk(kiosk.wide + 0.1, 1.09, 0.09, { edge: 0.03 }), '#454b9c', 0, 0.5, -0.05)
    .shine(slab(kiosk.wide - 0.3, 0.008, 0.012), '#ffb35c', 1.4, 0, -0.022, 0)
    .put(head)
  const face = board(kiosk.wide, 1)
  ;(face.mesh.material as MeshBasicMaterial).color.setScalar(0.9)
  face.mesh.position.set(0, 0.5, 0.001)
  face.mesh.userData.words = [{ name: 'the title Backstage', box: [-kiosk.wide * 0.43, 0.37, kiosk.wide * 0.02, 0.46] }]
  head.add(face.mesh)
  scene.add(head)
  return {
    draw(world: World) {
      const versions = environments.map((environment) => [environment, world.apps[environment].backend.stable] as const)
      face.draw(JSON.stringify(versions), (pen, w, h) => {
        box(pen, 0, 0, w, h, '#0d1030', 0)
        text(pen, 'Backstage', w * 0.07, h * 0.11, 54, { weight: 700 })
        text(pen, 'bookstore-backend', w * 0.07, h * 0.27, 52)
        text(pen, 'REST API that stores books', w * 0.07, h * 0.34, 34, { colour: '#9d9cc9', weight: 500 })
        versions.forEach(([environment, version], index) => {
          box(pen, w * 0.07, h * (0.44 + index * 0.16), w * 0.86, h * 0.13, '#1b1f45', 16)
          text(pen, environment, w * 0.11, h * (0.52 + index * 0.16), 38)
          text(pen, version, w * 0.89, h * (0.52 + index * 0.16), 34, { align: 'right', font: mono })
        })
      })
    },
  }
}
