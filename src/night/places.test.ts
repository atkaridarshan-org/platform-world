import { Ray, Vector3 } from 'three'
import { expect, it } from 'vitest'
import { hit, inside, lowest, middleOf, nearest, places, spots } from './places'
import { stations } from './room'
import { at } from './show'
import type { Team } from './screens'

it('keeps the camera over heads, desks and screens, and inside the room', () => {
  for (const team of Object.keys(stations) as Team[]) {
    for (const x of [-0.6, 0, 0.6]) {
      const head = at(team, x, 0, -0.3)
      expect(lowest(head.x, head.z)).toBeGreaterThan(1.8)
      const wall = at(team, x, 0, -1.32)
      expect(lowest(wall.x, wall.z)).toBeGreaterThan(3)
    }
  }
  for (let x = -20; x < 20; x += 1.3) for (let z = -20; z < 25; z += 1.3) for (const y of [-3, 1, 20]) {
    const eye = inside(new Vector3(x, y, z))
    expect(Math.abs(eye.x)).toBeLessThan(8)
    expect(eye.z).toBeGreaterThan(-4)
    expect(eye.y).toBeGreaterThanOrEqual(lowest(eye.x, eye.z) - 1e-9)
    expect(eye.y).toBeLessThanOrEqual(7)
  }
})

it('rises without a jump', () => {
  for (let z = -3; z < 7; z += 0.7) for (let x = -7; x < 7; x += 0.02) expect(Math.abs(lowest(x + 0.02, z) - lowest(x, z))).toBeLessThan(0.2)
})

it('finds every place where it stands', () => {
  for (const name of places) {
    const middle = middleOf(name)
    expect(nearest(middle)).toBe(name)
    const { turn } = spots[name]
    const eye = middle.clone().add(new Vector3(Math.sin(turn), 0.3, Math.cos(turn)).multiplyScalar(1.6))
    expect(hit(new Ray(eye, middle.clone().sub(eye).normalize()))).toBe(name)
  }
})
