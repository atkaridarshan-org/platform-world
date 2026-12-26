import { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { Icon } from './Icon'
import { nextChange } from '../../platform/actions'
import { isTested } from '../../platform/step'
import { environments, replicas, type World } from '../../platform/world'
import { type Place, places } from '../places'
import { groups, offers, whys } from '../stories'
import { type Stage, stageNow, stages } from '../screens'
import type { App } from './app'
import { type Excerpt, excerpts } from './excerpts'
import { addressOf, component, facts, linked, stageFacts } from './facts'
import { Cause, FindOut, type Tool, ToolBody, toolIds, ToolPanel, tools } from './Tools'

/** A link to a file of the platform, or only its name while the repositories are private */
export function Source({ path, label }: { path: string; label?: string }) {
  if (linked) return <a href={addressOf(path)} target="_blank" rel="noreferrer">{label ?? path}<Icon name="away" /><span className="unseen"> (opens in a new tab)</span></a>
  return <>{label && <>{label} </>}<code className="path">{path.replace(/#.*/, '')}</code></>
}

function Versions({ world }: { world: World }) {
  return (
    <dl className="versions">
      {environments.map((environment) => {
        const { stable, synced, health } = world.apps[environment].backend
        const ready = world.pods.filter((pod) => pod.environment === environment && pod.service === 'backend' && pod.phase === 'ready').length
        return (
          <div key={environment}>
            <dt>{environment}</dt>
            <dd className="version">{stable}</dd>
            <dd className={synced && health === 'Healthy' ? 'good' : 'waits'}>{synced ? health : 'Differs from Git'}</dd>
            <dd>{ready} of {replicas[environment].backend} <span>{replicas[environment].backend === 1 ? 'pod' : 'pods'} ready</span></dd>
          </div>
        )
      })}
    </dl>
  )
}
/** While a new version has only one pod */
function Canary({ world }: { world: World }) {
  const app = world.apps.prod.backend
  return <div role="status">{isTested(app) && <p className="canary">Canary: {app.live.version} answers in 1 of {app.live.replicas} pods of prod, and two checks watch it.</p>}</div>
}
/** What waits for the visitor, or what became of the last story */
function statusLine({ stage, world, phase }: App) {
  if (phase() === 'before') return `Your pull request “${nextChange(world, 'backend')}” is ready.`
  if (stage.asked()) return `Pull request #${stage.asked()!.pullRequest} waits for your approval.`
  return phase() === 'running' ? `“${offers[stage.id()].title}” is on its way.` : offers[stage.id()].after
}
/** Everything a visitor can begin, with a line about each. The first one is the way to begin with. */
const Offers = ({ app }: { app: App }) => (
  <div className="groups">
    {groups.map(([name, ids]) => (
      <section key={name} aria-labelledby={`group-${name}`}>
        <h2 id={`group-${name}`}>{name}</h2>
        <ul className="offers">
          {ids.map((id) => (
            <li key={id}>
              <button type="button" className={id === 'change' && app.phase() === 'before' ? 'first' : undefined} aria-labelledby={`offer-${id}`} aria-describedby={`about-${id}`} onClick={() => app.start(id)}>
                <b id={`offer-${id}`}>{offers[id].title}</b> <span id={`about-${id}`}>{offers[id].before}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    ))}
  </div>
)
const Rule = ({ path, code }: Excerpt) => <><p><Source path={path} /></p><pre tabIndex={0}>{code}</pre></>

/** A small question at the key moment of a story. Closed until somebody asks. */
function Why({ app }: { app: App }) {
  const { says, rule } = whys[app.stage.id()]
  const open = !!app.state.why
  return (
    <div className="why">
      <div id="why" role="status">{open && <div id="answer"><p>{says}</p><Rule {...excerpts[rule]} /></div>}</div>
      <button type="button" className="plain" aria-expanded={open} aria-controls="why" onClick={app.why}>{open ? 'Close' : 'Why?'}</button>
    </div>
  )
}
const Approve = ({ app }: { app: App }) => <button type="button" className="accent approve" onClick={app.agree}>Approve for prod</button>

/** The bad release is over, and somebody can look for the cause */
const isCaused = ({ phase, stage }: App) => phase() === 'after' && stage.id() === 'bug'

function Portal({ app }: { app: App }) {
  const { world } = app
  const phase = app.phase()
  const title = useRef<HTMLHeadingElement>(null)
  // On the first visit nothing takes the focus away from the start of the page
  const { back, cause } = app.state
  useEffect(() => {
    if (back && !cause) title.current?.focus()
  }, [back, cause])
  return (
    <main className={`portal${back ? ' late' : ''}`} aria-labelledby="component">
      <div className="service">
        <p className="crumbs"><b>Backstage</b> The developer portal</p>
        <h1 id="component" ref={title} tabIndex={-1}>{component.name}</h1>
        <p className="about">{component.description}</p>
        <Versions world={world} />
        <Canary world={world} />
        <nav className="tools" aria-label="Links of the service">
          {toolIds.map((tool) => <button type="button" key={tool} onClick={() => app.open(tool)}>{tools[tool].name}</button>)}
        </nav>
      </div>
      {cause ? <FindOut app={app} /> : (
        <div className="ask">
          <header>
            <p>{phase === 'before' ? <><b>What do you want to see?</b> <span>Begin at the top.</span></> : <b>{statusLine(app)}</b>}</p>
            <button type="button" className="look" onClick={() => app.act(() => app.director.look())}>Look around</button>
          </header>
          {phase === 'running' && <button type="button" className="accent" onClick={app.follow}>Follow it</button>}
          {isCaused(app) && <button type="button" className="accent" onClick={() => app.set({ cause: true })}>Find out why</button>}
          <Offers app={app} />
        </div>
      )}
    </main>
  )
}

const lanes: Stage[][] = [['builds', 'dev'], ['releases', 'staging', 'prod']]
/** The map on the screen of Release, to press */
export function Lanes({ app }: { app: App }) {
  const chosen = app.state.stage
  return (
    <div className="lanes">
      {lanes.map((lane) => (
        <div key={lane[0]} role="group" aria-label={`The lane of ${lane[0]}`}>
          {lane.map((stage) => {
            const { version, state } = stageNow(app.world, stage)
            return <button type="button" key={stage} aria-pressed={stage === chosen} onClick={() => app.set({ stage: stage === chosen ? null : stage })}><b>{stage}</b> <span>{version}</span> <small>{state}</small></button>
          })}
        </div>
      ))}
      <p role="status">{chosen ? stageFacts[chosen] : 'Choose a part of the map to see what it does.'}</p>
    </div>
  )
}

function Facts({ place, world, app }: { place: Place; world: World; app?: App }) {
  const { says, now, real, links, excerpt, owner } = facts[place]
  return (
    <>
      <p className="now"><b>Now</b> {now(world)}</p>
      {place === 'release' && app && <Lanes app={app} />}
      <p>{says}</p>
      {place === 'release' && !app && <dl className="stages">{stages.map((stage) => <div key={stage}><dt>{stage}</dt><dd>{stageFacts[stage]}</dd></div>)}</dl>}
      {real && <p className="real">{real}</p>}
      <p className="owner">Owned by <b>{owner}</b></p>
      <details>
        <summary>The rule as it is written</summary>
        <Rule {...excerpt} />
      </details>
      <ul className="links">{links.map(({ label, path }) => <li key={path}><Source path={path} label={label} /></li>)}</ul>
    </>
  )
}

function Panel({ app, place }: { app: App; place: Place }) {
  const title = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    // Next and previous keep the focus where it is
    if (!document.activeElement?.closest('.bar .step')) title.current?.focus()
  }, [place])
  useEffect(() => () => void requestAnimationFrame(() => {
    if (document.activeElement === document.body) document.querySelector<HTMLElement>('.bar .name')?.focus()
  }), [])
  return (
    <section className="panel" role="dialog" aria-labelledby="details">
      <header>
        <div>
          <h2 id="details" ref={title} tabIndex={-1}>{facts[place].name}</h2>
          <p>{facts[place].stands}</p>
        </div>
        <button type="button" className="round" aria-label="Close" onClick={() => app.set({ details: null })}><Icon name="close" /></button>
      </header>
      <div className="scrolls"><Facts key={place} place={place} world={app.world} app={app} /><p className="real">The voices in this office are AI-generated.</p></div>
    </section>
  )
}

function Bar({ app }: { app: App }) {
  const { state, director } = app
  const place = director.place()
  const phase = app.phase()
  const free = director.mode() === 'free'
  const asked = !!app.stage.asked()
  // The way on from there leads through Backstage
  const { tool } = app.opened
  const name = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    // The button that had the focus is gone
    if (document.activeElement === document.body) name.current?.focus()
  }, [phase, free, asked])
  return (
    <main>
      <h1 className="unseen">Platform World, the office</h1>
      <nav className="bar" aria-label="Places in the office">
        <button type="button" className="round step" aria-label="Previous place" onClick={() => app.move(-1)}><Icon name="previous" /></button>
        <button type="button" className="name" ref={name} aria-haspopup="dialog" aria-expanded={state.details !== null} onClick={() => (state.details ? app.set({ details: null }) : place ? app.go(place, true) : app.go('developers', true))}>
          {place ? facts[place].name : 'The office'}<span className="unseen">, details</span>
        </button>
        <button type="button" className="round step" aria-label="Next place" onClick={() => app.move(1)}><Icon name="next" /></button>
      </nav>
      <div className="run" role="group" aria-label="The story">
        {phase === 'running' && <button type="button" className="round" aria-label={state.paused ? 'Go on' : 'Pause'} onClick={() => app.set({ paused: !state.paused })}><Icon name={state.paused ? 'play' : 'pause'} /></button>}
        {phase !== 'before' && <button type="button" className="round" aria-label="From the start" onClick={() => app.start()}><Icon name="restart" /></button>}
        {phase === 'before' && !tool && <button type="button" className="accent" onClick={() => app.start('change')}>Ship a change</button>}
        {tool ? null : asked ? <Approve app={app} /> : phase === 'running' && free && <button type="button" className="accent" onClick={app.follow}>Follow it</button>}
        {phase === 'after' && !tool && <button type="button" className="accent" onClick={app.portal}>Try something else</button>}
      </div>
      <p className="unseen" role="status">{free && place ? facts[place].name : ''}</p>
    </main>
  )
}

/** One story is about a package that does not exist */
export const label = ({ stage }: App) => (stage.id() === 'hole' && stage.time() !== null ? 'Simulated data, invented example' : 'Simulated data')

/** Runs and Kargo are told with their teams */
const textTools: Tool[] = ['metrics', 'logs']
/** The same story and the same facts, for everybody who does not want or cannot see the room */
function TextPage({ app }: { app: App }) {
  const { world, stage, state } = app
  const phase = app.phase()
  const title = useRef<HTMLHeadingElement>(null)
  useEffect(() => title.current?.focus({ preventScroll: true }), [])
  const said = stage.log.filter(Boolean)
  const asked = !!stage.asked()
  const log = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    // The button that had the focus is gone
    if (document.activeElement === document.body) log.current?.focus({ preventScroll: true })
  }, [phase, asked])
  return (
    <main className="text">
      <header>
        <p className="simulated">{label(app)}</p>
        {!state.failed && <a href="#" onClick={(event) => { event.preventDefault(); location.hash = '' }}>Show the office in 3D</a>}
      </header>
      {state.failed && <p className="failed">This browser could not draw the office in 3D. Here is the same story in words.</p>}
      <h1 ref={title} tabIndex={-1}>Platform World</h1>
      <p className="lead">Changes to a small book shop go from a merge to a running service. Five teams bring them there, and each of them stands for real tools of a platform.</p>
      <p>{statusLine(app)} {phase === 'before' && 'Choose a story, and read here what happens.'}</p>
      <Offers app={app} />
      <p className="acts">
        {asked && <Approve app={app} />}
        {phase === 'running' && <button type="button" className="plain" onClick={() => app.set({ paused: !state.paused })}>{state.paused ? 'Go on' : 'Pause'}</button>}
      </p>
      <h2 ref={log} tabIndex={-1}>What happens</h2>
      <ol className="story" role="log" aria-label="What happens">{said.length ? said.map((line, index) => <li key={index}>{line}</li>) : <li>Nothing yet. Choose a story to begin.</li>}</ol>
      {isCaused(app) && <section aria-labelledby="text-cause"><h2 id="text-cause">Find out why</h2><Cause app={app} /></section>}
      {app.asks() && (
        <details className="reason">
          <summary>Why?</summary>
          <p>{whys[stage.id()].says}</p>
          <Rule {...excerpts[whys[stage.id()].rule]} />
        </details>
      )}
      <h2>Versions of {component.name} that run now</h2>
      <Versions world={world} />
      <Canary world={world} />
      <h2>What Backstage links to</h2>
      {textTools.map((tool) => (
        <details key={tool} id={`text-${tool}`}>
          <summary>{tools[tool].name}</summary>
          <ToolBody tool={tool} app={app} />
        </details>
      ))}
      <h2>The way of a change</h2>
      {places.map((place, index) => (
        <section key={place} aria-labelledby={`text-${place}`}>
          <h3 id={`text-${place}`}>{index + 1}. {facts[place].name} <small>{facts[place].stands}</small></h3>
          <Facts place={place} world={world} />
        </section>
      ))}
    </main>
  )
}

function Page({ app, measure }: { app: App; measure: () => void }) {
  useSyncExternalStore(app.subscribe, app.version)
  const { state, director } = app
  const portal = director.mode() === 'portal'
  useLayoutEffect(measure)
  const says = label(app)
  useEffect(() => void (document.querySelector('body > .simulated')!.textContent = says), [says])
  if (state.text) return <TextPage app={app} />
  return (
    <>
      {portal ? state.arrived && <Portal app={app} /> : <Bar app={app} />}
      {app.opened.tool && <ToolPanel app={app} tool={app.opened.tool} />}
      {!portal && !state.details && !app.opened.tool && app.asks() && <Why app={app} />}
      {state.details && <Panel app={app} place={state.details} />}
      <div className="top">
        {!portal && <button type="button" className="plain" onClick={app.portal}>{app.opened.tool ? 'Back to Backstage' : 'Backstage'}</button>}
        <div className="ends">
          <button type="button" className="round" aria-label="Sound" aria-pressed={app.sound.on()} title={app.sound.on() ? 'Turn the sound off' : 'Turn the sound on'} onClick={() => app.act(app.sound.toggle)}><Icon name={app.sound.on() ? 'sound' : 'silent'} /></button>
          <a className="plain" href="#text">Text version</a>
        </div>
      </div>
    </>
  )
}

export function mount(app: App, measure: () => void) {
  const root = createRoot(document.getElementById('page')!)
  flushSync(() => root.render(<Page app={app} measure={measure} />))
}
