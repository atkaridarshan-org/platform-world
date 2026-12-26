import { mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { defineConfig, devices } from '@playwright/test'

// Another port lets two checkouts test at the same time
const port = Number(process.env.TEST_PORT ?? 4179)

// On a Mac without Firefox, the one for tests finds no folder for its profile, so it gets a home of its own
const home = join(tmpdir(), 'platform-world-firefox')
mkdirSync(join(home, 'Library', 'Application Support'), { recursive: true })

export default defineConfig({
  testDir: 'tests',
  // The scene is drawn by the CPU here, so tests that share a machine slow each other down
  workers: 1,
  timeout: 90_000,
  expect: { timeout: 20_000 },
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL: `http://localhost:${port}`, trace: 'retain-on-failure', contextOptions: { reducedMotion: 'reduce' } },
  // Few pixels, because no test looks at them
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 }, deviceScaleFactor: 0.4 } },
    { name: 'phone', use: { ...devices['Pixel 7'], deviceScaleFactor: 0.5 }, grep: /@phone/ },
    // Not in CI: npm run test:browsers
    { name: 'firefox', use: { ...devices['Desktop Firefox'], viewport: { width: 1440, height: 900 }, deviceScaleFactor: 0.4, launchOptions: { env: { ...process.env as Record<string, string>, CFFIXED_USER_HOME: home } } } },
    { name: 'safari', use: { ...devices['Desktop Safari'], viewport: { width: 1440, height: 900 }, deviceScaleFactor: 0.4 } },
    { name: 'iphone', use: { ...devices['iPhone 15'], deviceScaleFactor: 0.5 }, grep: /@phone/ },
  ],
  webServer: {
    // The test build has a handle on the stage; the real build has none
    command: `npx vite build --mode test --outDir dist-test && npx vite preview --outDir dist-test --port ${port} --strictPort`,
    port,
    reuseExistingServer: false,
  },
})
