import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, expect, it, vi } from 'vitest'

const shown = async (path: string) => {
  vi.resetModules()
  const { Source } = await import('./Page')
  return renderToStaticMarkup(createElement(Source, { path, label: 'A rule' }))
}
afterEach(() => vi.unstubAllEnvs())

it('names files of the platform without a link, as long as nobody turns the links on', async () => {
  const html = await shown('helm-charts/charts/service/README.md#canary-releases')
  expect(html).toContain('helm-charts/charts/service/README.md')
  expect(html).not.toContain('<a')
  expect(html).not.toContain('#')
})

it('links to them with VITE_REPO_LINKS=on', async () => {
  vi.stubEnv('VITE_REPO_LINKS', 'on')
  const org = 'https://github.com/atkaridarshan-org'
  expect(await shown('.github/docs/adr/0003-one-eks-cluster.md')).toContain(`href="${org}/.github/blob/main/docs/adr/0003-one-eks-cluster.md"`)
  expect(await shown('platform-gitops-template')).toContain(`href="${org}/platform-gitops-template"`)
  expect(await shown('bookstore-backend/actions/workflows/ci.yml')).toContain(`href="${org}/bookstore-backend/actions/workflows/ci.yml"`)
})
