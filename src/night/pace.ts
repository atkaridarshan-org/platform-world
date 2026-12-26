/** Pixels of the picture. All of them make words sharp, and a computer that is too slow for that gets fewer. */
const [most, least] = [5.6e6, 1.4e6]
const window = 90

/** Takes the seconds of every frame, and says how many pixels to draw whenever that changes */
export function createPace() {
  let pixels = most
  let [frames, late, sum] = [0, 0, 0]
  /** The mean frame before the last step down */
  let before = 0
  let settled = false
  return {
    pixels: () => pixels,
    frame(seconds: number) {
      if (settled) return false
      frames++
      sum += seconds
      if (seconds > 1 / 45) late++
      if (frames < window) return false
      const [mean, slow] = [sum / frames, late > window / 10]
      frames = late = sum = 0
      if (before && mean > before * 0.9) {
        // Fewer pixels did not help, for example because the computer saves power at 30 frames a second
        pixels *= 2
        settled = true
        return true
      }
      before = 0
      if (!slow || pixels <= least) return false
      before = mean
      pixels /= 2
      return true
    },
  }
}
