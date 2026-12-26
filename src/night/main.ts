import { ACESFilmicToneMapping, PCFShadowMap, PerspectiveCamera, WebGLRenderer } from 'three'
import { clamp } from './actor'
import type { Area } from './clear'
import { createDirector } from './director'
import { createKiosk } from './kiosk'
import { createLens } from './lens'
import { createApp } from './page/app'
import { addControls } from './page/controls'
import { mount } from './page/Page'
import './page/style.css'
import { createPace } from './pace'
import { createStage } from './stage'

const canvas = document.querySelector('canvas')!
const caption = document.querySelector<HTMLElement>('.caption span')!
const calm = matchMedia('(prefers-reduced-motion: reduce)')
const camera = new PerspectiveCamera(34, 1, 0.1, 60)
const stage = createStage()
const kiosk = createKiosk(stage.scene)
kiosk.draw(stage.world)

function createPicture() {
  const renderer = new WebGLRenderer({ canvas, powerPreference: 'high-performance' })
  renderer.toneMapping = ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.12
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap
  return { renderer, ...createLens(renderer, stage.scene, camera) }
}
let picture: ReturnType<typeof createPicture> | null = null
try {
  picture = createPicture()
} catch {
  // Without WebGL the page tells the story in words
}

/** The picture has to be drawn, even if everything in it stands still */
let stale = true
const director = createDirector({ stage, camera, lens: picture?.lens ?? { focus: 0, blur: 0, band: 0 }, bloom: picture?.bloom ?? { strength: 0 }, calm: () => calm.matches })
const app = createApp(stage, director, () => void (stale = true))
if (!picture) Object.assign(app.state, { text: true, failed: true })

function measure() {
  document.documentElement.classList.toggle('reading', app.state.text)
  // In front of Backstage the picture has nothing to do for the keys
  canvas.tabIndex = director.mode() === 'portal' ? -1 : 0
  const { innerWidth: width, innerHeight: height } = window
  const tall = width < height
  const area = (name: string): Area | undefined => {
    const one = document.querySelector<HTMLElement>(name)
    return one ? { left: one.offsetLeft, top: one.offsetTop, width: one.offsetWidth, height: one.offsetHeight } : undefined
  }
  const panel = area('.panel')
  const portal = area('.portal')
  // Backstage lies below the office, or next to it where there is no room below
  if (director.mode() === 'portal') return director.frame([width, height], !portal ? { left: 0, top: 0, width, height }
    : !tall && portal.left + portal.width / 2 > width * 0.6 ? { left: 0, top: 0, width: portal.left, height }
    : { left: 0, top: tall ? 56 : 0, width, height: Math.max(portal.top - (tall ? 56 : 0), 120) })
  // The story has the whole picture. A visitor who looks for something finds it below the buttons.
  const controlled = director.mode() === 'free' ? 68 : 0
  const free = tall
    ? { left: 0, top: panel ? 110 : 56, width, height: (panel ? panel.top - 110 : height - 176) }
    : { left: 0, top: controlled, width: panel ? panel.left : width, height: height - controlled }
  const page = [...document.querySelectorAll('.bar > *, .run button, .top > *, .why > button, .caption span, body > .simulated')].map((one) => one.getBoundingClientRect()).filter((one) => one.width)
  director.frame([width, height], { ...free, height: Math.max(free.height, 120) }, page)
}

const pace = createPace()
function fit() {
  const { innerWidth: w, innerHeight: h } = window
  const sharp = Math.min(devicePixelRatio, 2, Math.max(Math.sqrt(pace.pixels() / (w * h)), 1))
  picture?.renderer.setPixelRatio(sharp)
  picture?.renderer.setSize(w, h, false)
  picture?.size(w, h, sharp)
  measure()
  stale = true
}
window.addEventListener('resize', fit)
calm.addEventListener('change', () => void (stale = true))

let said = ''
function speak() {
  const time = stage.time() ?? -1
  const line = stage.words().findLast(([from]) => time >= from)?.[1] ?? ''
  const words = typeof line === 'string' ? line : line(stage.world)
  if (words === said) return
  said = words
  caption.textContent = words
  measure()
  caption.getAnimations().forEach((one) => one.cancel())
  if (!calm.matches) caption.animate({ opacity: [0, 1], translate: ['0 8px', '0 0'] }, { duration: 220, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' })
}

/** With less movement the story is a row of still pictures, one or two for each line: the moment when what it says can be seen */
function stillsOf() {
  const [words, asks] = [stage.words(), stage.asks()]
  const lines = words.map(([at], index) => at + Math.min(0.9, ((words[index + 1]?.[0] ?? Infinity) - at) * 0.6))
  return [0, ...(asks ? [asks] : []), ...lines, ...stage.shots().map(({ at, takes }) => at + takes).filter((at) => lines.every((line) => Math.abs(line - at) > 0.8))]
}
let stills = stillsOf()
let told = stage.id()

/** Seconds in which the office is alone in the picture, before Backstage opens */
let alone = calm.matches || !picture ? 0 : 2.2

let undrawn = 0
let untold = 0
function advance(delta: number, runs = true) {
  const before = stage.time() ?? -1
  if (runs) stage.advance(delta)
  const time = stage.time() ?? -1
  if (told !== stage.id()) {
    told = stage.id()
    stills = stillsOf()
  }
  app.sound.update()
  if (stills.some((at) => at > before && at <= time)) stale = true
  undrawn += delta
  if (undrawn > 1 / 16) {
    undrawn = 0
    stage.room.draw()
    kiosk.draw(stage.world)
  }
  if (!calm.matches || stale) {
    // The camera makes room for the words, so they come first
    if (!app.state.text) speak()
    director.update(delta)
  }
  if (!app.state.arrived) {
    alone -= delta
    if (alone <= 0 || director.mode() !== 'portal') app.set({ arrived: true })
  }
  untold += delta
  if (untold > 0.2) {
    untold = 0
    app.tell()
  }
}
const render = () => picture?.composer.render()

mount(app, measure)
fit()
director.update(0)
if (picture) {
  addControls(canvas, app)
  canvas.addEventListener('webglcontextlost', () => app.set({ cause: false, text: true, failed: true }))
  canvas.addEventListener('webglcontextrestored', () => app.set({ text: location.hash === '#text', failed: false }))
  await stage.prepare(picture.renderer, camera, render)
}
stage.room.drawAll()
advance(0)
let last = performance.now()
/** A recording moves the clock itself */
const held = new URLSearchParams(location.search).has('held')
function frame(now: number) {
  requestAnimationFrame(frame)
  advance(clamp((now - last) / 1000, 0, 0.05), !app.state.paused)
  if (!app.state.text && !calm.matches && document.hasFocus() && pace.frame((now - last) / 1000)) fit()
  last = now
  if (!app.state.text && (!calm.matches || stale)) render()
  stale = false
}
if (!held) requestAnimationFrame(frame)
document.body.dataset.ready = ''
app.sound.load()
// For the tests and for recordings. The real build has no handle.
if (import.meta.env.MODE !== 'production') Object.assign(window, { night: { renderer: picture?.renderer, stage, camera, lens: picture?.lens, director, app, advance, render } })
