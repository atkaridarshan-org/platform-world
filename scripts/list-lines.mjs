// Plays every story without a picture, and prints each caption with who says it and the seconds until the next one
import { createServer } from 'vite'

const pen = new Proxy({}, { get: (_, name) => () => (name === 'measureText' ? { width: 100 } : { addColorStop() {} }), set: () => true })
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => pen }) }
const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error' })
const { createStage } = await server.ssrLoadModule('/src/night/stage.ts')
const { storyIds } = await server.ssrLoadModule('/src/night/stories.ts')
const stage = createStage()
const people = Object.entries(stage.room.actors).flatMap(([team, pair]) => pair.map((actor, index) => [actor, `${team}-${index}`]))
const lines = []
for (const story of storyIds) {
  stage.begin(story)
  while (!stage.over()) {
    if (stage.asked()) stage.agree()
    stage.advance(1 / 60)
  }
  const words = stage.words()
  stage.log.forEach((text, index) => {
    const [at, , by] = words[index]
    const until = words[index + 1]?.[0] ?? at + 6
    lines.push({ story, at: Number(at.toFixed(2)), room: Number((until - at).toFixed(2)), by: people.find(([actor]) => actor === by)?.[1] ?? 'narrator', text })
  })
}
console.log(JSON.stringify(lines))
await server.close()
process.exit(0)
