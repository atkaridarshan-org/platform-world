# Platform World

An office at night that shows how a change travels through the platform, and what the platform does when something goes wrong. The words of the tools themselves (image, tag, signature, pod, canary, promotion) keep the meaning they have there.

## The place

**Office**:
The one open room with everything in it.
_Avoid_: Studio, city, scene

**Desk**:
The place of one of the five groups: Developers, Build, Security, Release and Operations. A **Desk** stands for tools, and belongs to one of two real **Teams**.
_Avoid_: Station, room, zone

**Team**:
One of the two real owners, bookstore-team and platform-team.
_Avoid_: Using it for a **Desk**

**Shelf**:
The registry, ECR, beside Security.

**Board**:
The GitOps repo, between Release and Operations. It has a line for each environment.
_Avoid_: Wall, table

**Gate**:
The place where Kyverno checks the **Seal** before a pod may start.
_Avoid_: Barrier, checkpoint, approval

**Map**:
The screen of Release. It shows the stages of Kargo in two **Lanes**, and the freight that moves between them.

**Lane**:
The way that one kind of version takes: builds to dev, or releases to staging and then prod.
_Avoid_: Pipeline, track

**Portal**:
Backstage, where a visitor starts and comes back to.
_Avoid_: Menu, kiosk (in code, the stand it is on)

## The things in it

**Container**:
The glowing object that stands for one container image. On the cluster it stands for a pod that runs that image.
_Avoid_: Box, package, disc

**Seal**:
The mark on a **Container** that stands for its signature.
_Avoid_: Badge, stamp

**Card**:
The object that carries a version to the **Board**. Release handles **Cards**, never **Containers**.
_Avoid_: Label, ticket (in code)

## What a visitor does

**World**:
The simulated state of the whole platform. The **Office** only shows it.
_Avoid_: Store, model

**Story**:
One of the things a visitor can start, from a change to a new vulnerability. **Stories** are sorted into Ship, Protect and Run. It ends by saying what happened.
_Avoid_: Scenario, mission, demo

**Act**:
A part of a **Story**, with its movements, views and captions.
_Avoid_: Scene, stage (a stage is something else in Kargo)

**Tool**:
What a link in the **Portal** opens: CI runs, Metrics, Logs or Kargo.
_Avoid_: Page, app

**Incident**:
What was measured around the last release that failed for users. A visitor can look into it after the **Story** is over.

**Approval**:
The visitor's yes to a release for prod. It stands for merging Kargo's pull request.
_Avoid_: Gate, confirmation

**Place**:
A **Desk** or an object that a visitor can go to and read about.
_Avoid_: Spot, stop
