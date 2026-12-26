import { expect, test as base } from '@playwright/test'

/** Every test also fails on an error in the console, which a 3D scene can otherwise hide */
export const test = base.extend<{ quietConsole: void; expectErrors: boolean }>({
  expectErrors: [false, { option: true }],
  quietConsole: [
    async ({ page, expectErrors }, use) => {
      const errors: string[] = []
      page.on('pageerror', (error) => errors.push(error.message))
      page.on('console', (message) => message.type() === 'error' && errors.push(message.text()))
      await use()
      if (!expectErrors) expect(errors).toEqual([])
    },
    { auto: true },
  ],
})
