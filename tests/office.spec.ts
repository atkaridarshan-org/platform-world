import { expect, type Page } from '@playwright/test'
import { test } from './page'

type Night = { advance(delta: number): void; app: { tell(): void; agree(): void; start(): void; sound: { state(): { clock: string; ready: number; playing: number; music: boolean } }; go(place: string, open: boolean): void }; director: { stage(x: number, y: number): string | null; screen(x: number, y: number): { across: number; down: number } | null }; stage: { time(): number | null; words(): [number, unknown][]; over(): boolean; asked(): unknown; room: { opened: { tool: string | null }; actors: Record<string, { head(): { project(camera: never): { x: number; y: number } } }[]>; button: { group: { getWorldPosition(to: never): { project(camera: never): { toArray(): number[] } } } } } }; camera: { position: { toArray(): number[]; clone(): unknown } } }
declare global {
  interface Window { night: Night }
}

/** The tests move the clock themselves, so they do not wait for the drawing */
const open = async (page: Page, address = '/?held') => {
  await page.goto(address)
  await page.waitForFunction(() => 'ready' in document.body.dataset)
}
const pass = (page: Page, seconds: number) => page.evaluate((seconds) => {
  for (let passed = 0; passed < seconds; passed += 1 / 30) window.night.advance(1 / 30)
  window.night.app.tell()
}, seconds)
const eye = (page: Page) => page.evaluate(() => window.night.camera.position.toArray())
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const ship = async (page: Page) => {
  await page.getByRole('button', { name: /^Ship a change/ }).click()
  await pass(page, 0.1)
}

test('starts at Backstage, and a change goes from there to dev', async ({ page }) => {
  await open(page)
  await expect(page.getByRole('heading', { name: 'bookstore-backend' })).toBeVisible()
  await expect(page.getByText('Simulated data')).toBeVisible()
  const dev = page.locator('.versions .version').first()
  const before = await dev.textContent()
  await ship(page)
  await expect(page.locator('.portal')).toHaveCount(0)
  await pass(page, 20)
  await expect(page.locator('.caption')).not.toHaveText('')
  await page.evaluate(() => { while (!window.night.stage.over()) window.night.advance(1 / 30) })
  await pass(page, 0.1)
  await button(page, 'Try something else').click()
  await expect(page.locator('.ask')).toContainText('Your change runs in dev')
  expect(await dev.textContent()).not.toBe(before)
  await button(page, 'Ship a change').click()
  expect(await page.evaluate(() => window.night.stage.time())).toBeLessThan(1)
})

for (const size of [null, [1920, 1080], [2560, 1080]] as const) {
  test(`opens on all five teams, and Backstage hides none of them ${size?.join('x') ?? '@phone'}`, async ({ page }) => {
    if (size) await page.setViewportSize({ width: size[0], height: size[1] })
    await open(page)
    const portal = await page.locator('.portal').boundingBox()
    await pass(page, 1)
    const heads = await page.evaluate(() => Object.values(window.night.stage.room.actors).flat().map((one) => one.head().project(window.night.camera as never)).map(({ x, y }) => [((x + 1) / 2) * innerWidth, ((1 - y) / 2) * innerHeight] as const))
    expect(heads).toHaveLength(10)
    const { width, height } = page.viewportSize()!
    for (const [x, y] of heads) {
      expect(x).toBeGreaterThan(0)
      expect(x).toBeLessThan(width)
      expect(y).toBeGreaterThan(56)
      expect(y).toBeLessThan(portal!.y)
    }
    // As large as fits, and in the middle
    const [low, high] = [Math.min(...heads.map(([x]) => x)), Math.max(...heads.map(([x]) => x))]
    expect(Math.abs((low + high) / 2 - width / 2)).toBeLessThan(width * 0.05)
    expect((high - low) / Math.min(width, height * 1.6)).toBeGreaterThan(0.5)
  })
}

test('opens and closes the details with the keyboard', async ({ page, browserName }) => {
  // In Safari, Tab alone goes to text fields only, unless its settings say otherwise
  const tab = browserName === 'webkit' ? 'Alt+Tab' : 'Tab'
  await open(page)
  await button(page, 'Ship a change').focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('.bar .name')).toBeFocused()
  await page.keyboard.press(tab)
  await expect(button(page, 'Next place')).toBeFocused()
  await page.keyboard.press('Enter')
  await page.keyboard.press(`Shift+${tab}`)
  await page.keyboard.press('Enter')
  const panel = page.getByRole('dialog', { name: 'Build' })
  await expect(panel).toContainText('platform-team')
  await expect(panel.getByRole('heading')).toBeFocused()
  // The repositories are private, so a link would lead nowhere. src/night/page/links.test.ts has the other side of the setting.
  await expect(panel).toContainText('ci-workflows/.github/workflows/container-release.yml')
  await expect(panel.getByRole('link')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(panel).toHaveCount(0)
  await expect(page.locator('.bar .name')).toBeFocused()
})

test('gives the camera to the visitor and takes it back, while the story goes on', async ({ page }) => {
  await open(page)
  await ship(page)
  await expect(button(page, 'Follow it')).toHaveCount(0)
  await pass(page, 16)
  const led = await eye(page)
  await page.mouse.move(700, 500)
  await page.mouse.down()
  await page.mouse.move(400, 420, { steps: 4 })
  await page.mouse.up()
  await pass(page, 2)
  const kept = await eye(page)
  expect(kept).not.toEqual(led)
  // The story goes on to other teams, and this camera does not
  await pass(page, 6)
  expect(Math.hypot(...(await eye(page)).map((one, axis) => one - kept[axis]!))).toBeLessThan(0.05)
  await expect(button(page, 'Follow it')).toBeVisible()
  const time = await page.evaluate(() => window.night.stage.time())
  expect(time).toBeGreaterThan(17)
  await button(page, 'Follow it').click()
  await expect(button(page, 'Follow it')).toHaveCount(0)
})

test('shows one team after the other on a phone @phone', async ({ page, isMobile }) => {
  test.skip(!isMobile)
  await open(page)
  await button(page, 'Look around').click()
  const name = page.locator('.bar .name')
  await expect(name).toContainText('Developers')
  await button(page, 'Next place').click()
  await expect(name).toContainText('Build')
  await button(page, 'Previous place').click()
  await expect(name).toContainText('Developers')
  // A swipe
  const canvas = page.locator('canvas')
  const finger = (type: string, x: number) => canvas.dispatchEvent(type, { pointerId: 7, pointerType: 'touch', isPrimary: true, clientX: x, clientY: 320, bubbles: true })
  await page.evaluate(() => { Element.prototype.setPointerCapture = () => {} })
  await finger('pointerdown', 320)
  await finger('pointermove', 240)
  await finger('pointermove', 140)
  await finger('pointerup', 140)
  await expect(name).toContainText('Build')
  await name.click()
  await expect(page.getByRole('dialog', { name: 'Build' })).toBeVisible()
  // Nothing covers anything else
  const boxes = await page.evaluate(() => ['.panel', '.run .accent', '.bar', '.top'].map((one) => document.querySelector(one)!.getBoundingClientRect()).map(({ top, bottom }) => [top, bottom] as const).sort(([one], [other]) => one - other))
  for (let index = 1; index < boxes.length; index++) expect(boxes[index]![0]).toBeGreaterThanOrEqual(boxes[index - 1]![1])
})

test('cuts instead of flying when the visitor wants less movement', async ({ page }) => {
  await open(page)
  await button(page, 'Look around').click()
  await button(page, 'Next place').click()
  await pass(page, 0.05)
  const first = await eye(page)
  await pass(page, 1)
  expect(await eye(page)).toEqual(first)
})

for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  test.describe(`with motion: ${reducedMotion}`, () => {
    test.use({ contextOptions: { reducedMotion } })
    test('covers no sign or title with the words and buttons @phone', async ({ page }) => {
      test.setTimeout(240_000)
      await open(page)
      for (const story of ['change', 'release', 'bug', 'unsigned', 'hole', 'hand']) {
        const found = await page.evaluate(async (story) => {
          const { stage, advance } = window.night
          const app = window.night.app as unknown as { start(id: string): void; tell(): void; agree(): void }
          const { covered } = (window.night as unknown as { director: { covered(): string[] } }).director
          app.start(story)
          const since = new Map<string, number>()
          const long: string[] = []
          const most = innerWidth < innerHeight ? 1.5 : 1
          let asked = 0
          for (let frame = 0; !stage.over(); frame++) {
            if ((stage as unknown as { asked(): unknown }).asked() && ++asked > 60) app.agree()
            advance(1 / 30)
            if (frame % 3) continue
            app.tell()
            // The page draws its buttons in between
            await new Promise((done) => setTimeout(done))
            // While the camera flies, something may pass behind the words. A tall window flies closer, so there it takes longer.
            const now = covered()
            for (const name of since.keys()) if (!now.includes(name)) since.delete(name)
            for (const name of now) {
              const seconds = (since.get(name) ?? 0) + 0.1
              since.set(name, seconds)
              if (Math.abs(seconds - most) < 0.05) long.push(`${name} at ${stage.time()!.toFixed(1)}`)
            }
          }
          return long
        }, story)
        expect(found, story).toEqual([])
      }
    })
  })
}

test.describe('with movement', () => {
  test.use({ contextOptions: { reducedMotion: 'no-preference' } })
  test('shows the office alone before Backstage opens', async ({ page }) => {
    await open(page)
    await pass(page, 1)
    await expect(page.locator('.portal')).toHaveCount(0)
    await pass(page, 1.5)
    await expect(page.locator('.portal')).toBeVisible()
  })

  test('comes back to Backstage with the keyboard in the right place', async ({ page }) => {
    await open(page)
    await pass(page, 2.5)
    await ship(page)
    await pass(page, 2)
    await button(page, 'Backstage').click()
    await expect(page.getByRole('heading', { name: 'bookstore-backend' })).toBeFocused()
  })

  test('flies there', async ({ page }) => {
    await open(page)
    await pass(page, 2.5)
    await button(page, 'Look around').click()
    await button(page, 'Next place').click()
    await pass(page, 0.05)
    const first = await eye(page)
    await pass(page, 3)
    expect(await eye(page)).not.toEqual(first)
  })

  test('sends the change again from the middle without a jump', async ({ page }) => {
    await open(page)
    await pass(page, 2.5)
    await ship(page)
    await pass(page, 24)
    const before = await eye(page)
    await button(page, 'From the start').click()
    await page.evaluate(() => window.night.advance(1 / 30))
    expect(Math.hypot(...(await eye(page)).map((one, axis) => one - before[axis]!))).toBeLessThan(0.3)
  })
})

test('tells the same story in words', async ({ page }) => {
  await open(page)
  await page.getByRole('link', { name: 'Text version' }).click()
  await expect(page.getByRole('heading', { name: 'Platform World' })).toBeVisible()
  await expect(page.getByText('Simulated data').first()).toBeVisible()
  await ship(page)
  await pass(page, 24)
  await expect(page.getByRole('log')).toContainText('Trivy looks for security problems.')
  await expect(page.getByRole('region', { name: /Kyverno gate/ })).toContainText('Kyverno checks')
  await page.getByRole('link', { name: 'Show the office in 3D' }).click()
  await expect(page.locator('.text')).toHaveCount(0)
})

test.describe('without WebGL', () => {
  test.use({ expectErrors: true })
  test('tells the story in words by itself', async ({ page }) => {
    await page.addInitScript(() => {
      const real = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) {
        return kind.startsWith('webgl') ? null : Reflect.apply(real, this, [kind, ...rest])
      } as typeof real
    })
    await open(page)
    await expect(page.getByText('could not draw the office')).toBeVisible()
    await ship(page)
    await pass(page, 5)
    await expect(page.getByRole('log')).toContainText('Merged')
    // Back to an address without #text must not show an empty room
    await page.evaluate(() => { location.hash = '#text' })
    await page.evaluate(() => { location.hash = '' })
    await pass(page, 0.3)
    await expect(page.getByRole('log')).toBeVisible()
  })
})

test('waits for the approval before anything goes to prod', async ({ page }) => {
  await open(page)
  const prod = page.locator('.versions .version').last()
  await page.getByRole('button', { name: /^Release to prod/ }).click()
  await expect(button(page, 'Approve for prod')).toHaveCount(0)
  await pass(page, 40)
  await expect(page.locator('.caption')).toContainText('needs your approval')
  await button(page, 'Approve for prod').click()
  await expect(button(page, 'Approve for prod')).toHaveCount(0)
  await expect(page.locator('.bar .name')).toBeFocused()
  await page.evaluate(() => { while (!window.night.stage.over()) window.night.advance(1 / 30) })
  await pass(page, 0.1)
  await button(page, 'Backstage').click()
  await expect(prod).toHaveText('1.3.0')
  await expect(page.locator('.ask')).toContainText('because you approved it')
})

test('approves with the button in the room as well', async ({ page }) => {
  await open(page)
  await page.getByRole('button', { name: /^Release to prod/ }).click()
  await pass(page, 40)
  await expect(button(page, 'Approve for prod')).toBeVisible()
  const [x, y] = await page.evaluate(() => window.night.stage.room.button.group.getWorldPosition(window.night.camera.position.clone() as never).project(window.night.camera as never).toArray())
  const { width, height } = page.viewportSize()!
  await page.mouse.click(((x! + 1) / 2) * width, ((1 - y!) / 2) * height)
  await expect(button(page, 'Approve for prod')).toHaveCount(0)
  await pass(page, 1)
  await expect(page.locator('.caption')).toHaveText('You approved it.')
})

test('rolls a bad release back, and asks nobody', async ({ page }) => {
  await open(page)
  await page.getByRole('button', { name: /^Release a bug/ }).click()
  await pass(page, 10.5)
  await expect(button(page, 'Approve for prod')).toHaveCount(0)
  await expect(page.locator('.caption')).toContainText(/“\d+ % errors!”/)
  await page.evaluate(() => { while (!window.night.stage.over()) window.night.advance(1 / 30) })
  await pass(page, 0.1)
  await button(page, 'Backstage').click()
  await expect(page.locator('.versions .version').last()).toHaveText('1.2.0')
})

test('keeps what was said in the text version, and where the keyboard is', async ({ page }) => {
  await open(page)
  await page.getByRole('link', { name: 'Text version' }).click()
  await page.getByRole('button', { name: /^Release to prod/ }).click()
  await pass(page, 40)
  await button(page, 'Approve for prod').press('Enter')
  await expect(page.getByRole('heading', { name: 'What happens' })).toBeFocused()
  await page.getByRole('button', { name: /^Release a bug/ }).click()
  await page.evaluate(() => { while (!window.night.stage.over()) window.night.advance(1 / 30) })
  await pass(page, 0.3)
  await expect(page.getByRole('log')).toContainText(/“1\d % errors!”/)
  await expect(page.getByRole('log')).toContainText('“0 % errors. Breathe.”')
  await expect(page.getByRole('log')).not.toContainText('“0 % errors!”')
})

test('answers “Why?” only when asked, and nothing goes on meanwhile', async ({ page }) => {
  await open(page)
  await page.getByRole('button', { name: /^Skip the pipeline/ }).click()
  await pass(page, 5)
  await expect(button(page, 'Why?')).toHaveCount(0)
  await pass(page, 11)
  const answer = page.getByText('The rule asks who signed an image')
  await expect(answer).toHaveCount(0)
  await button(page, 'Why?').press('Enter')
  await expect(answer).toBeVisible()
  // Looking around does not close it
  await page.mouse.move(700, 450)
  await page.mouse.wheel(0, 3)
  await expect(answer).toBeVisible()
  await expect(button(page, 'Go on')).toBeVisible()
  await expect(page.locator('#answer')).toContainText('platform-gitops-template/platform/policies/verify-images.yaml')
  await expect(page.locator('#answer pre')).toContainText('verifyImageSignatures')
  await expect(page.locator('#answer').getByRole('link')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(answer).toHaveCount(0)
  await expect(button(page, 'Why?')).toBeFocused()
  await expect(button(page, 'Pause')).toBeVisible()
})

test('explains a stage of Kargo after a click on the screen or on the map', async ({ page }) => {
  await open(page)
  await button(page, 'Look around').click()
  await page.evaluate(() => (window.night.app as unknown as { go(place: string, open: boolean): void }).go('release', false))
  await pass(page, 3)
  // The tile of prod, in the space of the screen
  const [x, y] = await page.evaluate(() => {
    const point = window.night.camera.position.clone() as never as { set(...at: number[]): { applyAxisAngle(axis: unknown, angle: number): unknown }; add(other: unknown): { project(camera: never): { toArray(): number[] } }; clone(): { set(...at: number[]): unknown } }
    const [up, base] = [point.clone().set(0, 1, 0), point.clone().set(2.7, 0, -1.4)]
    point.set((940 / 1120 - 0.5) * 2.5, 2.05 + (0.5 - 600 / 770) * 1.72, -1.268).applyAxisAngle(up, -0.3)
    return point.add(base).project(window.night.camera as never).toArray()
  })
  const { width, height } = page.viewportSize()!
  await page.mouse.click(((x! + 1) / 2) * width, ((1 - y!) / 2) * height)
  const map = page.getByRole('dialog', { name: 'Release' })
  await expect(map.getByRole('button', { name: /^prod/ })).toHaveAttribute('aria-pressed', 'true')
  await expect(map).toContainText('Merging it is the approval')
  await map.getByRole('button', { name: /^dev/ }).press('Enter')
  await expect(map).toContainText('never goes to prod')
})

test('sorts the stories, and says that the package is invented', async ({ page }) => {
  await open(page)
  await expect(page.getByRole('region', { name: 'Ship' }).getByRole('button')).toHaveText([/Ship a change/, /Release to prod/, /Release a bug/])
  await page.getByRole('region', { name: 'Protect' }).getByRole('button', { name: /^A new vulnerability/ }).click()
  await pass(page, 1)
  await expect(page.locator('body > .simulated')).toHaveText('Simulated data, invented example')
  await page.evaluate(() => { while (!window.night.stage.over()) window.night.advance(1 / 30) })
  await pass(page, 0.1)
  await button(page, 'Backstage').click()
  await expect(page.locator('.ask')).toContainText('gone from dev, staging and prod')
})

test('goes on when a paused story is followed again', async ({ page }) => {
  await open(page)
  await ship(page)
  await button(page, 'Pause').click()
  await button(page, 'Backstage').click()
  await button(page, 'Follow it').click()
  await expect(button(page, 'Pause')).toBeVisible()
})

for (const [width, height] of [[740, 360], [667, 375], [640, 512], [320, 256], [320, 568], [360, 640]] as const) {
  test(`keeps the longest label and the words apart at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await open(page)
    await page.getByRole('button', { name: /^A new vulnerability/ }).click()
    await pass(page, 9)
    const covered = await page.evaluate(() => {
      const all = [...document.querySelectorAll('.top > *, .bar button, .run button, .why > button, .caption span, body > .simulated')].map((one) => ({ name: one.className + one.textContent!.slice(0, 20), box: one.getBoundingClientRect() })).filter(({ box }) => box.width)
      return all.flatMap(({ name, box }, index) => all.slice(index + 1).filter(({ box: other }) => box.left < other.right - 1 && other.left < box.right - 1 && box.top < other.bottom - 1 && other.top < box.bottom - 1).map((other) => `${name} + ${other.name}`))
    })
    expect(covered).toEqual([])
  })
  test(`keeps every control apart and in the window at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await open(page)
    const check = async () => expect(await page.evaluate(() => {
      const all = [...document.querySelectorAll<HTMLElement>('.top > *, .bar button, .run button, .why > *, .portal, body > .simulated')].map((one) => ({ name: one.className + one.textContent!.slice(0, 20), box: one.getBoundingClientRect() })).filter(({ box }) => box.width)
      const outside = all.filter(({ box }) => box.left < 0 || box.top < 0 || box.right > innerWidth || box.bottom > innerHeight).map(({ name }) => name)
      const covered = all.flatMap(({ name, box }, index) => all.slice(index + 1).filter(({ box: other }) => box.left < other.right - 1 && other.left < box.right - 1 && box.top < other.bottom - 1 && other.top < box.bottom - 1).map((other) => `${name} + ${other.name}`))
      return [...outside, ...covered]
    })).toEqual([])
    await check()
    await button(page, 'Ship a change').click()
    await pass(page, 2)
    await button(page, 'Next place').click()
    await expect(button(page, 'Follow it')).toBeVisible()
    await check()
    // With the question, and with its answer
    await button(page, 'Follow it').click()
    await pass(page, 24)
    await check()
    await button(page, 'Why?').click()
    if (height > 300) return check()
    // No room beside the buttons: the answer lies over them, as the details do, and it can be closed
    const box = (await page.locator('#answer').boundingBox())!
    expect(Math.min(box.x, box.y, width - box.x - box.width, height - box.y - box.height)).toBeGreaterThanOrEqual(0)
    await button(page, 'Close').click()
    await expect(page.locator('#answer')).toHaveCount(0)
  })
}

test('never leaves the keyboard without a place', async ({ page }) => {
  await open(page)
  await ship(page)
  await button(page, 'Next place').click()
  await button(page, 'Follow it').focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('.bar .name')).toBeFocused()
  await page.getByRole('link', { name: 'Text version' }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused()
})

const finish = (page: Page) => page.evaluate(() => {
  while (!window.night.stage.over()) {
    window.night.advance(1 / 30)
    if (window.night.stage.asked()) window.night.app.agree()
  }
  window.night.app.tell()
})

test('opens the tools that Backstage links to, and always leads back @phone', async ({ page }) => {
  await open(page)
  await pass(page, 1)
  const portal = page.getByRole('heading', { name: 'bookstore-backend' })
  for (const [name, says] of [['CI runs', 'No pipeline is running'], ['Metrics', 'none fail'], ['Logs', 'No request fails now'], ['Kargo', 'Choose a part of the map']] as const) {
    await button(page, name).click()
    const panel = page.getByRole('dialog', { name })
    await expect(panel).toContainText(says)
    await expect(panel.getByRole('heading')).toBeFocused()
    if (name === 'Logs') await page.keyboard.press('Escape')
    else await button(page, 'Back to Backstage').click()
    await expect(panel).toHaveCount(0)
    await expect(portal).toBeVisible()
  }
})

test('finds out in four clicks why the release failed @phone', async ({ page }) => {
  await open(page)
  await page.getByRole('button', { name: /^Release a bug/ }).click()
  await finish(page)
  await button(page, 'Try something else').click()
  await button(page, 'Find out why').click()
  await expect(page.locator('.cause')).toContainText('prod runs 1.2.0 again')
  // The way back keeps the focus on the page
  await page.locator('.cause').getByRole('button', { name: 'Back to Backstage' }).click()
  await expect(page.getByRole('heading', { name: 'bookstore-backend' })).toBeFocused()
  await button(page, 'Find out why').click()
  await button(page, 'Open Metrics').click()
  await expect(page.locator('.panel')).toContainText('up to 11 % of all requests failed')
  await expect(page.locator('.panel')).toContainText('About a quarter of the requests went to the one pod with 1.3.0, and many of those failed')
  // The graph on the big screen itself
  await pass(page, 3)
  const [x, y] = await page.evaluate(() => {
    const { director } = window.night
    for (let y = innerHeight; y > 0; y -= 6) {
      const at = director.screen(innerWidth * 0.3, y)
      if (at && at.down > 0.8 && at.down < 0.95 && document.elementFromPoint(innerWidth * 0.3, y)?.tagName === 'CANVAS') return [innerWidth * 0.3, y]
    }
    return [0, 0]
  })
  await page.mouse.click(x!, y!)
  const panel = page.getByRole('dialog', { name: 'Logs' })
  await expect(panel).toContainText('All errors come from one pod')
  await panel.getByRole('button', { name: /Failed to fetch books/ }).first().click()
  await expect(panel.locator('.line')).toContainText('GET /api/books answered with status 500')
  await expect(panel.locator('.line')).toContainText('The mistake is invented')
})

test('finds out why in the text version as well', async ({ page }) => {
  await open(page, '/?held#text')
  await page.getByRole('button', { name: /^Release a bug/ }).click()
  await finish(page)
  await button(page, 'Open Metrics').click()
  await expect(page.getByText('up to 11 % of all requests failed')).toBeVisible()
  await button(page, 'Look at the red part').click()
  await expect(page.locator('#text-logs summary')).toBeFocused()
  await page.locator('#text-logs').getByRole('button', { name: /Failed to fetch books/ }).first().click()
  await expect(page.locator('#text-logs')).toContainText('answered with status 500')
})

test('leaves nothing of a tool behind', async ({ page }) => {
  await open(page)
  const tool = () => page.evaluate(() => window.night.stage.room.opened.tool)
  // The map itself explains its parts, and Kargo stays open
  await button(page, 'Kargo').click()
  await pass(page, 0.1)
  const [x, y] = await page.evaluate(() => {
    for (let y = 80; y < innerHeight; y += 8) for (let x = 20; x < innerWidth * 0.65; x += 8) if (window.night.director.stage(x, y) === 'staging') return [x, y]
    return [0, 0]
  })
  await page.mouse.click(x!, y!)
  await expect(page.getByRole('dialog', { name: 'Kargo' })).toContainText('Every release arrives here by itself')
  // The details of the team take its place
  await page.locator('.bar .name').click()
  await expect(page.getByRole('dialog')).toHaveCount(1)
  expect(await tool()).toBe(null)
})

test('undoes a change by hand, and Backstage says so meanwhile', async ({ page }) => {
  await open(page)
  await button(page, 'A change by hand').click()
  await pass(page, 13)
  await button(page, 'Backstage').click()
  const prod = page.locator('.versions > div').last()
  await expect(prod).toContainText('Differs from Git')
  await expect(prod).toContainText('2 of 4 pods ready')
  await finish(page)
  await expect(prod).toContainText('Healthy')
  await expect(prod).toContainText('4 of 4 pods ready')
})

test('makes no sound before a click, and then follows the story @phone', async ({ page }) => {
  await open(page)
  const sound = () => page.evaluate(() => window.night.app.sound.state())
  const until = (time: number) => page.evaluate((time) => { while (window.night.stage.time()! < time) window.night.advance(1 / 30) }, time)
  await pass(page, 3)
  expect((await sound()).clock).toBe('none')
  // Everything is ready before the click, so the first line is heard from its start
  await expect.poll(async () => (await sound()).ready).toBeGreaterThan(110)
  await ship(page)
  await pass(page, 0.1)
  expect((await sound()).playing).toBe(1)
  expect((await sound()).music).toBe(true)
  await expect.poll(async () => (await sound()).clock).toBe('running')
  const cosign = await page.evaluate(() => window.night.stage.words().find(([, text]) => typeof text === 'string' && text.startsWith('cosign signs'))![0])
  await until(cosign + 0.1)
  expect((await sound()).playing).toBeGreaterThan(0)
  await button(page, 'Pause').click()
  await pass(page, 0.1)
  await expect.poll(async () => (await sound()).clock).toBe('suspended')
  await button(page, 'Go on').click()
  await pass(page, 0.1)
  await expect.poll(async () => (await sound()).clock).toBe('running')
  // From the start again: nothing of the old scene goes on, and only the first line is heard
  await until(cosign + 0.3)
  await page.evaluate(() => window.night.app.start())
  await pass(page, 0.1)
  expect((await sound()).playing).toBe(1)
})

test('remembers that the sound is off, and then loads none', async ({ page }) => {
  await open(page)
  await button(page, 'Sound').click()
  await expect(button(page, 'Sound')).toHaveAttribute('aria-pressed', 'false')
  await ship(page)
  expect((await page.evaluate(() => window.night.app.sound.state())).clock).toBe('none')
  const loaded: string[] = []
  page.on('request', (request) => request.url().includes('.mp3') && loaded.push(request.url()))
  await page.reload()
  await page.waitForFunction(() => 'ready' in document.body.dataset)
  await expect(button(page, 'Sound')).toHaveAttribute('aria-pressed', 'false')
  await ship(page)
  await pass(page, 1)
  expect(loaded).toEqual([])
  await button(page, 'Sound').click()
  await expect.poll(() => page.evaluate(() => window.night.app.sound.state().clock)).toBe('running')
  await expect(page.locator('.caption')).not.toHaveText('')
})
