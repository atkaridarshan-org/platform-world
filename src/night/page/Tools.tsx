import { useEffect, useRef } from 'react'
import { clockOf, linesShown, type LogLine, observed, requestOf } from '../../platform/logs'
import type { World } from '../../platform/world'
import type { App } from './app'
import { Lanes } from './Page'
import { component } from './facts'
import { Icon } from './Icon'
import { pipelineLines, trafficLine } from './states'

/** What the links in Backstage open. They are on the big screens of the room. */
export const tools = {
  runs: { name: 'CI runs', stands: 'GitHub Actions' },
  metrics: { name: 'Metrics', stands: 'Dashboard “Service overview”' },
  logs: { name: 'Logs', stands: 'Logs of bookstore-backend in prod' },
  kargo: { name: 'Kargo', stands: 'The delivery pipeline' },
} as const
export type Tool = keyof typeof tools
export const toolIds = Object.keys(tools) as Tool[]

const percent = (share: number) => `${Math.round(share * 100)} %`

function Metrics({ app, world }: { app: App; world: World }) {
  const { incident, worst, requests, failed } = observed(world)
  const over = !!incident && world.time > incident.until
  if (!incident) return <><p>{trafficLine(world)}</p><p>This dashboard is made from the log lines of the service, one for every request.</p></>
  return (
    <>
      {over ? (
        <>
          <p>For a short time, up to {percent(worst)} of all requests failed: {failed} of {requests} in the time measured here.</p>
          <p>About a quarter of the requests went to the one pod with {incident.version}, and many of those failed. The other pods answered as always.</p>
        </>
      ) : <p>Requests to prod fail since {incident.version} answers in one pod: up to {percent(worst)} of all.</p>}
      <button type="button" className="accent" onClick={() => app.open('logs', { errors: true })}>Look at the red part</button>
    </>
  )
}

function Line({ world, line }: { world: World; line: LogLine }) {
  const request = requestOf(world, line)
  return (
    <div className="line">
      {request && <p><code>{request.method} {request.path}</code> answered with status <b>{request.status}</b>.</p>}
      <p>The reason: “{line.msg}”. <code>{line.err}</code></p>
      <p>So {world.incident!.version} cannot list the books. Here a developer starts to look in the code.</p>
      <p className="real">The mistake is invented.</p>
    </div>
  )
}
function Logs({ app, world }: { app: App; world: World }) {
  const { incident } = observed(world)
  const { errors, line: chosen } = app.opened
  const lines = linesShown(world, errors)
  const line = lines.find(({ id }) => id === chosen)
  return (
    <>
      <button type="button" className="toggle" aria-pressed={errors} onClick={() => app.open('logs', { errors: !errors })}>Errors only</button>
      <div role="status">{line ? <Line world={world} line={line} /> : <p>{!incident ? 'No request fails now.' : errors ? `All errors come from one pod, ${incident.pod}: the one with ${incident.version}. Choose one.` : 'A few of the lines from when requests failed.'}</p>}</div>
      {lines.length > 0 && (
        <ul className="lines">
          {lines.map((one) => (
            <li key={one.id}>
              {one.level === 'error'
                ? <button type="button" aria-pressed={one.id === chosen} onClick={() => app.open('logs', { errors, line: one.id })}>{clockOf(one.time)} <b>{one.msg}</b></button>
                : <span>{clockOf(one.time)} GET {one.path} {one.status}</span>}
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

/** The same in the room and in the text version */
export function ToolBody({ tool, app }: { tool: Tool; app: App }) {
  const { world } = app
  if (tool === 'metrics') return <Metrics app={app} world={world} />
  if (tool === 'logs') return <Logs app={app} world={world} />
  if (tool === 'kargo') return <Lanes app={app} />
  return <><p>{pipelineLines(world)[0]}</p><p>The big screen shows its steps in their order. They are the same for every service.</p></>
}

/** Next to the big screen that a link in Backstage opened */
export function ToolPanel({ app, tool }: { app: App; tool: Tool }) {
  const title = useRef<HTMLHeadingElement>(null)
  useEffect(() => title.current?.focus(), [tool])
  return (
    <section className="panel tool" role="dialog" aria-labelledby="tool">
      <header>
        <div>
          <h2 id="tool" ref={title} tabIndex={-1}>{tools[tool].name}</h2>
          <p>{tools[tool].stands}</p>
        </div>
        <button type="button" className="round" aria-label="Close" onClick={app.portal}><Icon name="close" /></button>
      </header>
      <div className="scrolls"><ToolBody tool={tool} app={app} /></div>
    </section>
  )
}

/** The first step after a bad release */
export function Cause({ app }: { app: App }) {
  return (
    <>
      <p>{app.world.incident?.version} was rolled back, and prod runs {app.world.apps.prod.backend.stable} again. The users of {component.name} are safe, so there is time to look.</p>
      <button type="button" className="accent" onClick={() => app.open('metrics')}>Open Metrics</button>
    </>
  )
}

/** In Backstage itself, in the place of the stories */
export function FindOut({ app }: { app: App }) {
  const title = useRef<HTMLHeadingElement>(null)
  useEffect(() => title.current?.focus(), [])
  return (
    <div className="ask cause">
      <h2 ref={title} tabIndex={-1}>Find out why</h2>
      <Cause app={app} />
      <button type="button" className="look" onClick={app.portal}>Back to Backstage</button>
    </div>
  )
}
