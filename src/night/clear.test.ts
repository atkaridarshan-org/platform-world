import { expect, test } from 'vitest'
import { clearView, still } from './clear'

const window = { w: 1000, h: 600, middle: { x: 500, y: 300 }, points: [], all: false }
const caption = { left: 300, top: 520, width: 400, height: 40 }
const sign = (top: number) => ({ name: 'sign', whole: false, left: 450, top, width: 100, height: 30 })

test('leaves the picture alone where nothing is covered', () => {
  expect(clearView({ ...window, seen: [sign(300)], over: [caption] }, null)).toEqual(still)
})

test('moves a covered sign away from the words, and then stays there', () => {
  const view = { ...window, seen: [sign(525)], over: [caption] }
  const move = clearView(view, null)
  const top = 300 + (525 - 300) / move.more + move.y * 600
  expect(top + 30 / move.more < 520 || top > 560).toBe(true)
  expect(clearView(view, move)).toEqual(move)
})

test('steps back until the whole screen is between the buttons and the words', () => {
  const { more, x, y } = clearView({ ...window, seen: [{ name: 'release', whole: true, left: 100, top: 20, width: 800, height: 550 }], over: [caption, { left: 0, top: 0, width: 1000, height: 60 }] }, null)
  const [top, bottom] = [20, 570].map((at) => 300 + (at - 300) / more + y * 600) as [number, number]
  expect([top > 60, bottom < 520, Math.abs(x)]).toEqual([true, true, 0])
})
