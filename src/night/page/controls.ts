import { linesShown } from '../../platform/logs'
import type { Place } from '../places'
import { inGraph, rowAt } from '../screens'
import type { App } from './app'

/** Dragging, pinching, clicking and keys on the picture itself. Everything here has a button as well. */
export function addControls(canvas: HTMLCanvasElement, app: App) {
  const { director } = app
  const pointers = new Map<string | number, { x: number; y: number }>()
  let began = { x: 0, y: 0, time: 0, place: null as Place | null }
  let moved = false
  let pinched = false
  const apart = () => {
    const [one, two] = [...pointers.values()]
    return Math.hypot(one!.x - two!.x, one!.y - two!.y)
  }
  canvas.addEventListener('pointerdown', (event) => {
    if (event.button) return
    canvas.setPointerCapture(event.pointerId)
    if (!pointers.size) {
      began = { x: event.clientX, y: event.clientY, time: event.timeStamp, place: director.place() }
      moved = pinched = false
    }
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
  })
  canvas.addEventListener('pointermove', (event) => {
    const last = pointers.get(event.pointerId)
    const { clientX: x, clientY: y } = event
    if (!last) return void (canvas.style.cursor = director.under(x, y) ? 'pointer' : director.mode() === 'portal' ? '' : 'grab')
    // A finger that only taps moves a little too
    if (!moved && Math.hypot(x - began.x, y - began.y) < 7) return
    moved = true
    const before = pointers.size === 2 ? apart() : 0
    const [dx, dy] = [x - last.x, y - last.y]
    Object.assign(last, { x, y })
    if (pointers.size === 2) {
      pinched = true
      app.act(() => director.zoom(before / Math.max(apart(), 1)), false)
    } else if (!pinched) {
      canvas.style.cursor = 'grabbing'
      app.act(() => director.drag(dx, dy), false)
    }
  })
  const end = (event: PointerEvent) => {
    if (!pointers.delete(event.pointerId) || pointers.size) return
    canvas.style.cursor = ''
    if (event.type === 'pointercancel') return
    const { clientX: x, clientY: y } = event
    if (!moved) {
      if (app.opened.tool === 'kargo') {
        const stage = director.stage(x, y)
        if (stage) return app.set({ stage })
      }
      const at = director.screen(x, y)
      if (at && (app.opened.tool === 'metrics' || app.opened.tool === 'logs')) {
        // The red part, and then a line of the log
        if (app.opened.tool === 'metrics') return void (app.world.incident && inGraph(at.down) && app.open('logs', { errors: true }))
        const line = linesShown(app.world, app.opened.errors)[rowAt(at.down)]
        return void (line?.level === 'error' && app.open('logs', { errors: app.opened.errors, line: line.id }))
      }
      const found = director.under(x, y)
      if (found === 'kiosk') app.portal()
      else if (found === 'button' && app.stage.asked()) app.agree()
      else if (found) {
        app.state.stage = director.stage(x, y)
        app.go(found === 'button' ? 'release' : found, true)
      }
      return
    }
    // A quick swipe goes to the next team where only one fits in the picture. A slow one looks around.
    const [dx, dy] = [x - began.x, y - began.y]
    if (event.pointerType === 'touch' && !pinched && innerWidth < innerHeight && director.mode() !== 'portal' && event.timeStamp - began.time < 400 && Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5) app.move(dx < 0 ? 1 : -1, began.place)
  }
  canvas.addEventListener('pointerup', end)
  canvas.addEventListener('pointercancel', end)
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault()
    app.act(() => director.zoom(Math.exp(Math.min(Math.max(event.deltaY, -120), 120) * (event.ctrlKey ? 0.01 : 0.002))), false)
  }, { passive: false })

  const keys: Record<string, () => void> = {
    ArrowLeft: () => director.drag(90, 0), ArrowRight: () => director.drag(-90, 0), ArrowUp: () => director.drag(0, 70), ArrowDown: () => director.drag(0, -70),
    '+': () => director.zoom(0.8), '=': () => director.zoom(0.8), '-': () => director.zoom(1.25),
  }
  canvas.addEventListener('keydown', (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return
    const act = Object.hasOwn(keys, event.key) ? keys[event.key] : null
    if (!act) return
    event.preventDefault()
    app.act(act, false)
  })
  addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || app.state.text) return
    if (app.state.why) app.why()
    else if (app.state.details) app.set({ details: null })
    else if (app.opened.tool || app.state.cause) app.portal()
    else if (director.mode() === 'free' && app.phase() === 'running') app.follow()
  })
}
