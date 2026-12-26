# Platform World

One office at night, in 3D, where small characters run the platform at https://github.com/atkaridarshan-org as teams. You see the whole room, a change moves from team to team, and everyone reacts to what happens.

It is a showcase that anyone can follow, and every detail should hold up when an engineer looks closely. [GLOSSARY.md](GLOSSARY.md) says what the words mean.

## The night office

The owner approved this style on 25 December 2026. It is final: change only what the owner names, and never start a new concept without asking.

**Look**
- Low-poly, flat-shaded and chunky, close to Roblox: big heads, simple faces, blocky bodies, visible facets. All characters are our own.
- A deep navy and purple room, big glowing dark screens, and city lights behind the windows that stay dimmer than the screens.
- One warm light on each face against the cool room. Soft bloom, a slight blur behind close-ups, a few specks of dust.
- Each team has its own colour, and each character its own hair and clothes.

**Teams.** There are two real ones, and the room shows it: `bookstore-team` has the Developers desk, and `platform-team` has the other four.

| Desk | Stands for | Owned by |
|---|---|---|
| Developers | Write and merge the change | bookstore-team |
| Build | GitHub Actions | platform-team |
| Security | Trivy, Syft, cosign, and the ECR shelf beside it | platform-team |
| Release | Kargo, and the approval for prod | platform-team |
| Operations | Argo CD, the Kyverno gate, and the cluster with dev, staging and prod | platform-team |

**Flow**
1. The change becomes one glowing container that goes from Developers to Build to Security.
2. At Security it is scanned, listed, sealed and given its version, and then it goes on the ECR shelf. It never goes to Release.
3. Only a small version card goes to Release. Kargo writes that version to the GitOps repo, a board between Release and Operations.
4. Operations sees the change in Git. Then the container comes from the shelf through the Kyverno gate into dev.

A light path on the floor shows each way. One simplification: the real image is already in ECR after the build, without a version. The shelf shows the moment when it gets one and Kargo can find it.

**Scenarios**, sorted in Backstage as Ship, Protect and Run: ship a change, release to prod with the visitor's approval, a bad release that rolls back; an image from outside that is refused twice, and a new vulnerability in a package; a change by hand that Argo CD undoes.

**Backstage** is the home of a developer. It shows the status, version and pods of the service in each environment, and the canary while there is one. Its links open CI runs, Metrics, Logs and Kargo on the big screens of the room. “Back to Backstage” and Escape always lead back.

**Animation**
- The room is always alive: typing, blinking, looking around, turning a chair, sipping coffee.
- Characters react with eyes, brows and body: they look up when work arrives, cheer when it goes live and panic when it breaks. If it breaks, the light of the whole room changes.
- Movement has anticipation, weight and follow-through: first the eyes, then the head, then the body. Nothing is stiff or linear.
- The camera starts wide, moves in for the key moment at each team and returns to wide. The visitor can take control at any time.
- Captions are short, one line at a time. A little humour is welcome.

**Charts** are on the big screens: pipeline steps, requests, error rate, pod health and versions per environment. They move with the simulation. Few, large and readable.

**Kept from before:** the simulation in `src/platform` and its tests, the facts below, the "Simulated data" label, keyboard use, reduced motion and the plain-text version.

**One step at a time, each with the owner's yes**
1. One still of the room and one close-up. Approved.
2. A 15-second scene at Security, up to the card that reaches Release. Approved.
3. The full room with "Ship a change", Backstage as the place where a visitor starts, and a phone view that shows one team at a time. Approved.
4. The other scenarios, then the pull request. Approved, released as v0.1.0.
5. v0.2.0, security and release: the signing in detail, the map of Kargo, the canary, the second refused try, and the vulnerability story.
6. v0.3.0, running the platform: Backstage as the home of a developer, looking for the cause of a bug, and new stories under Run. Backstage with its links, “Find out why”, and the change by hand. The rest of its plan was dropped.
7. v0.4.0, sound: voices, effects and music in all six stories.

**Decided along the way**
- **The visitor says yes in the story.** Before prod, the story stops and waits. The button on the Release desk and the one on the page do the same, and it stands for merging the pull request.
- **Known steps go by faster.** The second time a visitor sees the pipeline, it takes seconds. The simulation then runs faster, but no step is left out.
- **The bad release shows real numbers.** Errors rise when the first pod answers, and they stop only when the old version is back, because that is what the simulation does.
- **The unsigned image is pushed by hand and named in Git by hand.** There is no other way for it to get that far.
- **A caption stays long enough to read.** A test checks this for all stories, and also what the simulation says at their key moments. Whether the words fit is checked by people.
- **It opens on the whole office.** All five teams are in the picture alone for about two seconds. Then Backstage opens below them as a small panel and hides nobody, also on a phone.
- **What can be read is sharp.** The blur is for the city and for what is far behind a close-up. The picture has every pixel of the screen, and a computer that is too slow for that gets fewer.
- **Captions are plain sentences.** They say what happens before they use the name of a tool, and “copy” instead of “pod”.
- **A signature is shown by its shape.** The one of the pipeline is a gold hexagon that fits the lock of the gate. One that somebody made has four sides and does not fit.
- **The package with the security hole is invented,** and the page, the news card and the screen say so. The files show how to read an SBOM, but describe no routine for the search, so the story is an example of what a person can do.
- **“Find out why” uses what the simulation measured.** It takes four clicks: Backstage, the graph, the errors in the logs, the failing request. At most 11 % of all requests failed, because one pod of four had the bug and failed a bit less than half of its requests. Only the mistake in the code is invented, and the page says so.
- **Only the main flow.** The owner decided on 26 December 2026 to leave out the alert, the new service, the places for Terraform and requests, the form for variables and the docs.
- **Nothing is shown twice.** Only “Release to prod” has the button to approve and the whole canary. “Release a bug” begins at the first pod of prod, and the fix for the vulnerability goes over the map of Kargo.
- **A fix raises the last number,** so the vulnerability is fixed with 1.2.1, and a release with a feature is 1.3.0. The same rule is in the CONTRIBUTING.md of the organisation.
- **The stories are one list,** each with a line that says what there is to see. On a phone only the names fit.
- **Links to the repositories are off,** because the repositories are private. The page shows the name of the file and a short excerpt. `VITE_REPO_LINKS=on` at build time turns all links on.
- **“Why?” stops the story** while somebody reads the answer, and then it goes on as before.
- **The studio that came before is gone from the code.** It stays on its own branch.

## How it really works

Taken from the repositories named under “Truth and privacy”. The office must not contradict them.

- **Order in CI:** build and push to ECR, scan, generate the SBOM, sign, attach the SBOM, and add the version tag last. A version tag therefore always means a finished, signed image.
- **The scan reports, it doesn't block.** Results go to the repo's Security tab. Don't show the scanner rejecting a container.
- **Kargo writes to Git, Argo CD deploys.** Release changes the plan, and the cluster follows it.
- **A merge goes to dev only.** Its version is `main-<short sha>`. Staging and prod run releases, `X.Y.Z`, which start from a `vX.Y.Z` tag. The image that runs in dev is not the one that later reaches prod.
- **Kyverno checks when a pod is created,** only in project namespaces and only for images from the platform's own registry. Its refusal says: "The image must be signed by the platform's release pipeline (ci-workflows)."
- **An unsigned image can't arrive the normal way,** because it never gets a version tag. In the office, someone pushes it by hand and names it in Git, and it is labelled that way.
- **Signing is keyless.** GitHub proves to cosign which workflow runs, so no key is stored. The signature names the `ci-workflows` pipeline, not the repo that calls it, and Rekor, a public log, records it. The SBOM is attached as a signed statement.
- **Kargo has separate lanes.** `builds` takes `main-<sha>` to dev only, and `releases` takes `X.Y.Z` to staging and then prod. A third one, `charts`, moves the Helm chart. Prod waits until its pull request is merged.
- **The canary** replaces one of 4 pods, and the share of requests follows the share of pods. The checks `release-health` and `test-traffic` decide whether it goes on. The office does not show their limits. Staging does the same with its four pods. The office gives staging one pod, so it shows the check only in prod, and the details say so.
- **Argo CD undoes manual changes** to what it manages, because self-heal is on.
- **Backstage** shows the latest CI runs, the status in Argo CD, the pods and how far a canary has come. It links to metrics, logs and the delivery pipeline.
- **The dashboard is made from log lines.** The backend writes one line per request with its status and duration, and an error line with the reason when it fails.

## Quality bar

- **Speed:** 60 fps on a normal laptop and at least 30 on a mid-range phone. At most 350 kB of code (gzip), which CI checks.
- **Accessible:** everything works by keyboard, text meets WCAG 2.2 AA contrast, state is never shown by colour alone, and `prefers-reduced-motion` replaces camera flights with cuts.
- **Fallback:** without WebGL, the same journey is readable as a plain page.
- **Tested:** unit tests for the simulation, including the refusal, and browser tests that play the stories and use the controls. CI runs types, lint, tests and build.
- **Checked by eye:** run it and look at screenshots at desktop and phone sizes before calling any visual work done.

## Truth and privacy

- The owner allows these repositories as sources, read only: `.github`, `backstage`, `software-templates`, `terraform-aws-platform`, `ci-workflows`, `helm-charts`, `bookstore-backend`, `bookstore-frontend`, and `platform-gitops-template` for GitOps.
- Never open `infra-live` or `platform-gitops`.
- Never show account IDs, domains, hostnames, secrets or names of people, whichever file they come from.
- Label simulated data as simulated.
- No publishing or deploying without asking the owner.

## Later

- **Real data:** replay recorded CI runs and releases.
- **Agents:** an SRE agent inspects a failing pod and asks before it repairs it.
