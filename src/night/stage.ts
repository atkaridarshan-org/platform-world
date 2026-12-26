import { type PerspectiveCamera, Vector3, type WebGLRenderer } from 'three'
import { step } from '../platform/step'
import { openPullRequest } from '../platform/actions'
import { type Actor, ease, Spring, Tool } from './actor'
import { createCargo } from './cargo'
import { build, mugShape, placeOf } from './room'
import { at, quietWorld, type Line, type Shot, type Show, type Sound, top, want } from './show'
import { dice, place } from './solids'
import { mouthAt } from './sound/clips'
import { createStories, type StoryId, storyIds } from './stories'

const fine = 1 / 120

/** The room and everybody in it. The visitor starts a story with `begin`. */
export function createStage() {
  const world = quietWorld()
  const room = build(world)
  const { actors, trail } = room
  const everyone = Object.values(actors).flat()
  const shake = new Spring(0, 6, 0.28)
  const show: Show = { world, room, cargo: createCargo(room.scene), tools: [], shake: (strength) => void (shake.speed -= strength * 1.1), shaking: () => shake.value }
  const tales = createStories(show)
  const told = Object.fromEntries(storyIds.map((id) => {
    const { acts } = tales[id]
    return [id, {
      ...tales[id],
      script: acts.flatMap(({ starts, script }) => script.map(([time, act]) => [starts + time, act] as const)).sort(([one], [other]) => one - other),
      /** Every place of the camera and every line, in seconds after the story began */
      shots: acts.flatMap(({ starts, shots }) => shots.map((shot) => ({ ...shot, at: starts + shot.at }))),
      words: acts.flatMap(({ starts, words }) => words.map(([from, text, by]): Line => [starts + from, text, by])),
      sounds: acts.flatMap(({ starts, sounds = [] }) => sounds.map(([from, name, volume]): Sound => [starts + from, name, volume])),
    }]
  })) as Record<StoryId, (typeof tales)[StoryId] & { script: (readonly [number, () => void])[]; shots: Shot[]; words: Line[]; sounds: Sound[] }>
  let id: StoryId = 'change'
  let story = told.change
  let agreed = false
  /** How much of an alarm the room is in, and how far the button for prod is down */
  let alarm = 0
  /** Something has gone wrong in this story */
  let tense = false
  let pressed = 0

  /** Seconds since the visitor began the story, or null before that */
  let time: number | null = null
  let next = 0
  /** Seconds since the room was opened */
  let clock = 0

  // Who does not play a part has something to do as well
  let roll = dice(4242)
  const busy = new Map<Actor, number>()
  const plays = (actor: Actor) => time !== null && story.acts.some(({ starts, cast }) => cast.some(([one, from, to]) => one === actor && time! >= starts + from && time! < starts + to))
  function idle(actor: Actor, delta: number) {
    const left = (busy.get(actor) ?? 0.6 + roll() * 2) - delta
    busy.set(actor, left)
    if (left > 0) return
    busy.set(actor, 1.3 + roll() * 2.8)
    const index = everyone.indexOf(actor)
    const other = everyone[index % 2 ? index - 1 : index + 1]!
    const pick = roll()
    const { home } = actor
    if (pick < 0.5) want(actor, { ...home, cock: (roll() - 0.5) * 0.14, lean: home.lean + roll() * 0.08 })
    else if (pick < 0.66) want(actor, { look: other.head, brows: [0.5, 0], smile: 0.7 })
    else if (pick < 0.8 && show.cargo.group.visible) want(actor, { look: show.cargo.middle, brows: [0.3, 0.1] })
    else if (pick < 0.92) want(actor, { ...home, seat: [home.seat[0], home.seat[1], (roll() - 0.5) * 0.7], lean: -0.1, look: new Vector3(home.seat[0], 2, 4) })
    else want(actor, { ...home, tilt: 0.1, cock: -0.2, brows: [-0.3, 0.3] })
  }
  // A sip now and then
  const drinker = actors.release[1]
  const cup = new Tool(room.scene, placeOf('release').multiply(place(0.27, top, 0.38)), drinker.bone('handL'), new Vector3(-0.03, -0.05, 0.06))
  mugShape('#ff6fae').put(cup.mesh)
  show.tools.push(cup)
  function drink() {
    if (plays(drinker)) return void (cup.held = 0)
    const share = (clock % 8.5) / 8.5
    const sips = share > 0.16 && share < 0.52
    cup.turn.setFromAxisAngle(new Vector3(1, 0, 0), -ease(share, 0.24, 0.3) * 0.7 * (1 - ease(share, 0.44, 0.5)))
    cup.held = share > 0.12 && share < 0.58 ? 1 : 0
    drinker.goals.left = share < 0.05 || share > 0.66 ? null : sips ? () => drinker.bone('head').localToWorld(new Vector3(-0.03, 0.12, 0.27)) : at('release', 0.3, 0.68, 0.32)
    drinker.goals.nod = share > 0.24 && share < 0.45 ? -0.16 : 0
  }

  /** Nothing goes on until the visitor decides. The people and the platform still live. */
  const waiting = () => time !== null && !agreed && story.asks !== undefined && time >= story.asks
  function light() {
    const last = world.traffic.at(-1)
    const failing = !!last && last.failed > last.requests * 0.02
    const goal = failing ? 1 : world.apps.dev.backend.refused ? 0.45 : 0
    alarm += (goal - alarm) * fine * (goal > alarm ? 3.2 : 1.1)
    tense ||= alarm > 0.3
    room.alarm(alarm)
    pressed = Math.max(pressed - fine * 1.2, 0)
    room.button.group.scale.y = 1 - Math.sin(Math.min(pressed * 1.4, 1) * Math.PI) * 0.8
    room.button.light.color.setScalar(waiting() ? 1.5 + Math.sin(clock * 4) * 0.6 : 0.8 + pressed * 7)
  }

  const log: string[] = []
  /** The line of the moment */
  let saying: { at: number; text: string; by?: Actor } | null = null
  function tick() {
    clock += fine
    if (time !== null && !waiting()) time += fine
    step(world, fine * (time === null || waiting() ? 1 : story.rate(time)))
    room.pods.step(fine)
    while (time !== null && next < story.script.length && story.script[next]![0] <= time) story.script[next++]![1]()
    for (const actor of everyone) if (!plays(actor)) idle(actor, fine)
    // A line can hold a number of its moment, so it is kept as it was said
    while (time !== null && log.length < story.words.length && story.words[log.length]![0] <= time) {
      const [at, line, by] = story.words[log.length]!
      saying = { at, text: typeof line === 'string' ? line : line(world), by }
      log.push(saying.text)
    }
    for (const actor of everyone) actor.voice = saying && saying.by === actor ? mouthAt(saying.text, time! - saying.at) : 0
    drink()
    shake.step(0, fine)
    show.cargo.squash.step(0, fine)
    // Only one act at a time moves the things: the last one that began
    const act = time === null ? undefined : story.acts.findLast(({ starts }) => time! >= starts)
    act?.before?.(time! - act.starts, fine)
    for (const actor of everyone) actor.step(fine)
    act?.after?.(time! - act.starts, fine)
    for (const tool of show.tools) tool.step(fine)
    light()
  }
  let owed = 0
  function advance(delta: number) {
    owed += delta
    while (owed >= fine - 1e-9) {
      tick()
      owed -= fine
    }
  }

  /** Back to how it is before a story */
  function restart(fresh = quietWorld()) {
    Object.assign(world, fresh, { generation: world.generation + 1 })
    time = null
    clock = owed = next = alarm = pressed = shake.value = shake.speed = 0
    agreed = tense = false
    log.length = 0
    saying = null
    roll = dice(4242)
    busy.clear()
    for (const actor of everyone) actor.reset()
    show.cargo.reset()
    for (const { acts } of Object.values(tales)) for (const act of acts) act.reset()
    for (const way of Object.values(trail)) way.color.setScalar(0.3)
    tick()
    room.drawAll()
  }
  restart()

  return {
    world, room, advance,
    scene: room.scene,
    begin(which: StoryId = 'change') {
      if (time !== null || which !== 'change') restart(tales[which].world())
      id = which
      story = told[which]
      time = 0
    },
    id: () => id,
    /** The pull request for prod, while it waits for the visitor */
    asked: () => (waiting() ? openPullRequest(world) : undefined),
    /** The visitor presses the button. Kargo does the rest. */
    agree() {
      if (!waiting()) return
      agreed = true
      pressed = 1
      show.shake(0.3)
    },
    /** Seconds that the camera counts, which go on while the story waits */
    clock: () => clock,
    time: () => time,
    over: () => time !== null && time >= story.end,
    shaking: show.shaking,
    /** The heads of those who act now, and what goes from team to team: the image, and then the card */
    acting() {
      const { group, ticket, middle } = show.cargo
      return { heads: everyone.filter(plays).map((one) => one.head()), thing: ticket.visible && ticket.scale.x > 0.5 ? ticket.position.clone() : group.visible ? middle() : null }
    },
    shots: () => story.shots,
    words: () => story.words,
    sounds: () => story.sounds,
    saying: () => saying,
    /** What the music follows: something is wrong, or that is over, or all went well */
    mood: () => (alarm > 0.3 ? 'tense' : tense ? 'warm' : 'calm') as 'calm' | 'tense' | 'warm',
    /** Every line up to now */
    log,
    asks: () => story.asks,
    /** What a phone shows while others see the whole room */
    shows: () => story.shows.findLast(([from]) => (time ?? 0) >= from)![1],
    /** Compiles everything before the first picture, so nothing stutters later */
    async prepare(renderer: WebGLRenderer, camera: PerspectiveCamera, draw: () => void) {
      const hidden: { visible: boolean }[] = []
      room.scene.traverse((one) => {
        if (!one.visible) hidden.push(one)
        one.visible = true
      })
      await renderer.compileAsync(room.scene, camera)
      // The lens needs other shaders than the canvas, and this also uploads what is hidden at first
      draw()
      for (const one of hidden) one.visible = false
    },
  }
}
