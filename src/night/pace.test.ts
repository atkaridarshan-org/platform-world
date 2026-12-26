import { expect, it } from 'vitest'
import { createPace } from './pace'

const run = (frame: (pixels: number) => number) => {
  const pace = createPace()
  for (let count = 0; count < 2000; count++) pace.frame(frame(pace.pixels()))
  return pace.pixels()
}
it('draws every pixel while there is time for it', () => expect(run(() => 1 / 60)).toBe(5.6e6))
it('draws fewer pixels until the frames are on time', () => expect(run((pixels) => (pixels > 3e6 ? 1 / 30 : 1 / 60))).toBe(2.8e6))
it('stops at a picture that is still good', () => expect(run((pixels) => pixels / 3e7)).toBe(1.4e6))
it('keeps every pixel where fewer do not help', () => expect(run(() => 1 / 30)).toBe(5.6e6))
