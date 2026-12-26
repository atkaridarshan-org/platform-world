import { nextChange } from '../../platform/actions'
import { environments, pipeline, services, stepNamed, type World } from '../../platform/world'
import type { Place } from '../places'
import type { Stage } from '../screens'
import { excerpts, type Excerpt } from './excerpts'
import { gitLine, imageLine, pipelineLines, podsLine, pullRequestLine, refusedIn, trafficLine } from './states'

/** The one setting for links to the repositories. They are private, so for most visitors a link would lead nowhere. */
export const linked = import.meta.env.VITE_REPO_LINKS === 'on'
const org = 'https://github.com/atkaridarshan-org'
/** The address of a file as it is written here, `repository/path`, or of a whole repository */
export const addressOf = (path: string) => `${org}/${/^[^/]+\/(?!actions\/)/.test(path) ? path.replace('/', '/blob/main/') : path}`

const release = { label: 'The shared pipeline', path: 'ci-workflows/.github/workflows/container-release.yml' }
const oneSigner = { label: 'Decision: one pipeline for every service', path: 'ci-workflows/docs/adr/0001-reusable-workflows-for-the-supply-chain.md' }
const ecr = { label: 'Decision: images in Amazon ECR', path: 'ci-workflows/docs/adr/0002-images-in-ecr.md' }
const promotion = { label: 'Decision: how versions move between environments', path: '.github/docs/adr/0006-environment-promotion.md' }
const oneCluster = { label: 'Decision: one cluster', path: '.github/docs/adr/0003-one-eks-cluster.md' }
const policy = { label: 'The signature rule', path: 'platform-gitops-template/platform/policies/verify-images.yaml' }
const onlySigned = { label: 'Decision: only signed images', path: 'platform-gitops-template/docs/adr/0002-only-signed-images-in-project-namespaces.md' }
const delivery = { label: 'The delivery rules of Bookstore', path: 'platform-gitops-template/platform/delivery/bookstore.yaml' }
const deployed = { label: 'How a change gets deployed', path: 'platform-gitops-template/README.md#how-a-change-gets-deployed' }
const chart = { label: 'The chart that runs every service', path: 'helm-charts/charts/service/README.md' }
const canaryDocs = { label: 'Canary releases', path: 'helm-charts/charts/service/README.md#canary-releases' }
const dashboards = { label: 'The dashboards', path: 'platform-gitops-template/platform/monitoring/dashboards/README.md' }

interface Fact {
  name: string
  /** The real tools behind it */
  stands: string
  owner: 'bookstore-team' | 'platform-team'
  says: string
  now(world: World): string
  /** Where this room shows it in another way than it is */
  real?: string
  links: { label: string; path: string }[]
  excerpt: Excerpt
}

export const facts: Record<Place, Fact> = {
  developers: {
    name: 'Developers', stands: 'Write and merge the change', owner: 'bookstore-team',
    says: 'They work on bookstore-backend, the part of a small book shop that keeps the books. A pull request proposes a change, and checks run on it, including a trial build of the image. It is merged when they pass and the owning team agrees. Merging it is the last thing a developer does for dev: everything after that happens by itself.',
    now(world) {
      const run = world.runs.at(-1)
      if (!run) return `The pull request “${nextChange(world, 'backend')}” is open.`
      return run.ref === 'main' ? `“${run.title}” was the last one merged.` : `Git tag ${run.ref} was the last one pushed. A tag marks code that is meant for users.`
    },
    links: [{ label: 'How to propose a change', path: '.github/CONTRIBUTING.md' }, { label: 'What runs after a merge', path: 'bookstore-backend/.github/workflows/ci.yml' }, { label: 'The code', path: 'bookstore-backend' }, { label: 'What Backstage knows about it', path: 'bookstore-backend/catalog-info.yaml' }], excerpt: excerpts['pull-request'],
  },
  build: {
    name: 'Build', stands: 'GitHub Actions', owner: 'platform-team',
    says: 'The service’s own CI checks the code. Then a shared pipeline, the same for every service, builds a container image: a package with the service and everything it needs to run. Its login to AWS is only valid for a short time, so there is no stored key to steal.',
    now: (world) => pipelineLines(world)[0]!,
    real: 'A real run takes a few minutes. Here it takes seconds.',
    links: [release, oneSigner, { label: 'Real runs', path: 'bookstore-backend/actions/workflows/ci.yml' }], excerpt: excerpts.image,
  },
  security: {
    name: 'Security', stands: 'Trivy, Syft and cosign', owner: 'platform-team',
    says: 'Trivy reports known vulnerabilities. It never blocks: people decide what to fix, and when. Syft lists every package in the image, which is called an SBOM. cosign signs the image without a stored key: the signature names the shared pipeline, and Rekor, a public log, records it. The list is signed and attached as well, so later somebody can ask an image what is inside.',
    now(world) {
      const run = world.runs.at(-1)
      if (run && run.step >= stepNamed('Trivy') && run.step < stepNamed('Tag image')) return `bookstore-${run.service}: ${pipeline[run.step]!.name}.`
      return `Last scanned: ${imageLine(world.images.findLast(({ scanned }) => scanned)!)}`
    },
    links: [release, oneSigner], excerpt: excerpts.signature,
  },
  shelf: {
    name: 'ECR shelf', stands: 'Amazon ECR, the registry', owner: 'platform-team',
    says: 'The registry stores every image. Kargo looks here for new versions, and the cluster fetches its images from here. The pipeline adds a version last, and a version never moves to another image. So a version from the pipeline always means the same scanned and signed image.',
    now: (world) => `${world.images.length} images are stored. The newest: ${imageLine(world.images.at(-1)!)}`,
    real: 'The real image is here right after the build, still without a version. The shelf shows the moment when it gets one, and has room for only a few of them.',
    links: [ecr, promotion], excerpt: excerpts.tags,
  },
  release: {
    name: 'Release', stands: 'Kargo, and the approval for prod', owner: 'platform-team',
    says: 'Kargo chooses the version for each environment: merges for dev, releases for staging, and for prod what ran in staging. It writes the version into Git and never changes the services directly. For prod it opens a pull request, and merging that is the approval. The team that owns the service gives it.',
    now(world) {
      const moving = world.promotions.find(({ step }) => step === 'update' || step === 'sync')
      return moving ? `It is bringing frontend ${moving.versions.frontend} and backend ${moving.versions.backend} to ${moving.environment}.` : pullRequestLine(world)
    },
    links: [delivery, promotion], real: 'A third lane moves the Helm chart, the recipe that starts the services, through all three environments. The map here shows only the images.',
    excerpt: excerpts.kargo,
  },
  repo: {
    name: 'GitOps repo', stands: 'Git, where it says what should run', owner: 'platform-team',
    says: 'One Git repository says which version each environment should run. Nobody has to change the cluster directly. Every change has an author, a time and a way back. To go back, somebody first stops Kargo from moving forward again, and then reverts the change.',
    now: (world) => environments.map((environment) => gitLine(world, environment)).join(' '),
    real: 'The real one is private, and in it each project team owns the values of its own services. The rules quoted here come from its template, which has 2 pods of the backend in prod. This office has 4.',
    links: [{ label: 'Such a repository, to copy', path: 'platform-gitops-template' }, deployed], excerpt: excerpts.git,
  },
  operations: {
    name: 'Operations', stands: 'Argo CD, and the dashboards', owner: 'platform-team',
    says: 'Argo CD keeps comparing the cluster with Git, and applies the difference. A change made by hand in the cluster is undone. The dashboards show whether the service works for the people who use it.',
    now(world) {
      const behind = environments.flatMap((environment) => services.filter((service) => !world.apps[environment][service].synced).map((service) => `the ${service} in ${environment}`))
      return `${behind.length ? `Different from Git: ${behind.join(', ')}.` : 'All six apps are what Git describes.'} ${trafficLine(world)}`
    },
    real: 'The real Argo CD looks at Git every few minutes. After a promotion, Kargo tells it to look right away.',
    links: [deployed, { label: 'How it all fits together', path: 'platform-gitops-template/docs/how-it-works.md' }, dashboards], excerpt: excerpts.argocd,
  },
  gate: {
    name: 'Kyverno gate', stands: 'Kyverno, the signature check', owner: 'platform-team',
    says: 'Before a pod of a service may start, Kyverno checks that the shared pipeline signed its image. An image that somebody pushed by hand does not start, and the old version keeps running. Pushing by hand takes direct access to the registry, which a developer does not need for normal work.',
    now(world) {
      const [refused] = refusedIn(world)
      const checked = world.pods.find(({ phase }) => phase === 'admission')
      if (refused) return `It refused ${refused.version} of the ${refused.service} in ${refused.environment}.`
      return checked ? `It is checking ${checked.version} of the ${checked.service} for ${checked.environment}.` : 'No pod is waiting for its check.'
    },
    real: 'The real Kyverno reads the signature in the registry when the pod is created, and the image is fetched after that. Here the container goes through the gate, so that you can see the check.',
    links: [policy, onlySigned], excerpt: excerpts.admission,
  },
  cluster: {
    name: 'Cluster', stands: 'Kubernetes on Amazon EKS', owner: 'platform-team',
    says: 'Kubernetes starts what it is told to run and replaces what stops. dev, staging and prod share the cluster, each in a namespace of its own. A merge reaches dev only: staging and prod run releases. In staging and prod, a new backend first replaces one pod of four. Two checks, release-health and test-traffic, look at its requests. If they fail, the old version comes back by itself.',
    now: (world) => environments.map((environment) => podsLine(world, environment)).join(' '),
    real: 'The first pod is watched for a few minutes, and here for seconds. This office gives staging only one pod, so it shows that check only in prod. The template gives prod a cluster of its own.',
    links: [oneCluster, chart, canaryDocs], excerpt: excerpts.cluster,
  },
}

/** What the parts of the map of Kargo mean */
export const stageFacts: Record<Stage, string> = {
  builds: 'Here Kargo finds the image of every merge, named main- and the number of the commit. These images go to dev, and no further.',
  dev: 'Every merge arrives here by itself. The image that runs here never goes to prod: a release is built anew.',
  releases: 'Here Kargo finds releases, with numbers such as 1.3.0. Each one comes from a Git tag, and goes to staging first.',
  staging: 'Every release arrives here by itself. Only what ran here may go on to prod.',
  prod: 'Kargo opens a pull request with the version that ran in staging, and waits. Merging it is the approval.',
}

/** From bookstore-backend/catalog-info.yaml */
export const component = {
  name: 'bookstore-backend',
  description: 'REST API that stores books in MongoDB',
} as const
