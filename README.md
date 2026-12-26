# Platform World

An office at night, in 3D, where small characters run a DevOps platform. You ship a change and watch it go from desk to desk until it runs.

**[Open the office](https://atkaridarshan-org.github.io/platform-world/)**, with your sound on.

![The whole office: five desks around the cluster, with the city behind the windows](docs/office.jpg)

It shows how the platform of atkaridarshan-org works. The order of the steps, the rules and the quoted files come from its repositories. **All data is simulated:** nothing here talks to a real system.

## What you can do

| In Backstage, choose | What happens |
|---|---|
| Ship: **Ship a change** | A merge becomes a container image. It is scanned, signed without a stored key and stored, and then it runs in dev. |
| Ship: **Release to prod** | A Git tag takes its own lane to staging. Then everything waits until you approve prod, where one pod of four goes first. |
| Ship: **Release a bug** | A release passes every check so far and still fails for real users. One pod of four had it, and the old version comes back. |
| Protect: **Skip the pipeline** | Somebody pushes an image by hand, and then signs it in their own name. The cluster refuses it both times. |
| Protect: **A new vulnerability** | An invented package has a security hole. The lists of contents show where it runs, a person decides, and the fix takes the normal way. |
| Run: **A change by hand** | Somebody stops two pods in prod without telling Git. Argo CD notices and brings them back. |

Backstage also shows how the service is doing, and its links open **CI runs, Metrics, Logs and Kargo** on the big screens of the room. After “Release a bug”, **Find out why** leads in four clicks from the red part of the graph to the request that failed.

![The dashboard: a red part while one pod had the bad version](docs/metrics.jpg)

You can take over at any time: drag to look around, scroll to go closer, and click a desk to see what it stands for, who owns it, and the real file behind it. On the screen of Release, every part of the Kargo map can be clicked. At the key moment of a story, **Why?** gives the reason in a sentence or two. The arrow buttons go from place to place. **Text version** tells the same stories without 3D, and it is also what you get in a browser without WebGL.

| You approve prod | A bad release |
|---|---|
| ![Kargo holds the card with version 1.3.0 behind a glowing button](docs/approve.jpg) | ![The error line jumps, and the check release-health sees failing requests](docs/bug.jpg) |

| Signed by somebody else, refused | Which images have the bad package? |
|---|---|
| ![The Kyverno gate shows a red cross](docs/refused.jpg) | ![The screen of Security finds the invented package tiny-parser in dev, staging and prod](docs/vulnerability.jpg) |

## Run it

You need Node 24 or newer.

```sh
npm ci
npm run dev
```

Then open the address that it prints.

**On a phone:** run `npm run phone`, and open the “Network” address that it prints on a phone in the same Wi-Fi. The firewall of the computer has to allow incoming connections. While it runs, everybody in that network can open the page.

| Command | Checks |
|---|---|
| `npm run typecheck`, `npm run lint` | Types and code style |
| `npm test` | The simulation, and the stories: what is true at their key moments, and that every caption stays long enough to read |
| `npm run test:browser` | The page in a real browser. Needs `npx playwright install chromium` once |
| `npm run test:browsers` | The same in Firefox and in the engine of Safari. Needs `npx playwright install firefox webkit` once, and does not run in CI |
| `npm run build`, `npm run size` | The build, and that it stays below 350 kB. The sound is reported separately |

The published page links to the files in the repositories of the platform. Everywhere else the links are off, and the page only names the files. Build with `VITE_REPO_LINKS=on` to turn them on.

## Sound

Sound starts with your first click, and the button with the loudspeaker turns it off for good. The music turns tense while something is wrong, and warm afterwards.

`scripts/make-sound.py` made every file in `src/night/sound`, and they are part of the repository, so the page needs no voice service. To make them again, install [uv](https://docs.astral.sh/uv/), download `kokoro-v1.0.onnx` and `voices-v1.0.bin` from the [release of kokoro-onnx](https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.1), and run `uv run scripts/make-sound.py <folder with both files>`.

- **Voices:** AI-generated with [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) (weights under Apache 2.0) and [kokoro-onnx](https://github.com/thewh1teagle/kokoro-onnx) (MIT).
- **Effects and music:** calculated by the script, without samples.

The script reads the captions from the stories, so run it again after you change one. A test fails when a line has no clip, or is not done before the next one.

## How it is built

- `src/platform` is the simulation of the platform: pipeline, registry, Git, cluster and traffic. It knows nothing about the office.
- `src/night` is the office. A story is a list of acts, and each act says who moves when, where the camera is and what the caption says. The acts start real steps of the simulation and show what it answers, so the picture can't claim something that did not happen.
- `src/night/page` is what lies on top: the portal, the buttons, the details and the text version.

There are no 3D model or image files. Every character, desk and screen is made in code.

[GLOSSARY.md](GLOSSARY.md) says what the words mean.

## Licence

[MIT](LICENSE)
