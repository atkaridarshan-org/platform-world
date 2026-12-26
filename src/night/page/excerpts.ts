export interface Excerpt {
  path: string
  code: string
}

const release = 'ci-workflows/.github/workflows/container-release.yml'
const delivery = 'platform-gitops-template/platform/delivery/bookstore.yaml'
/** Word for word from the files. Where lines were left out, a line holds only “…”. */
export const excerpts = {
  'pull-request': { path: 'bookstore-backend/.github/workflows/ci.yml', code: `on:
  pull_request:
  push:
    branches: [main]
    tags: ["v*"]` },
  image: { path: release, code: `- name: Build and push
  id: build
  uses: docker/build-push-action@c3c9e263c25d99ce0380d002d59b67737d91b0dc # v7.4.0
  with:
    context: \${{ inputs.context }}
    platforms: \${{ inputs.platforms }}
    # No tag yet: tags are immutable, so a run that failed after tagging could never be repeated
    outputs: type=image,name=\${{ steps.ref.outputs.image }},push-by-digest=true,name-canonical=true,push=true` },
  signature: { path: release, code: `- name: Sign image (keyless, GitHub OIDC)
  env:
    REF: \${{ steps.ref.outputs.image }}@\${{ steps.build.outputs.digest }}
  run: cosign sign --yes "$REF"` },
  tags: { path: release, code: `# Last, so a tag always means a scanned and signed image
- name: Tag image
  env:
    IMAGE: \${{ steps.ref.outputs.image }}
    VERSION: \${{ steps.meta.outputs.version }}
    DIGEST: \${{ steps.build.outputs.digest }}
  run: docker buildx imagetools create --tag "$IMAGE:$VERSION" "$IMAGE@$DIGEST"` },
  kargo: { path: delivery, code: `- uses: yaml-update
  if: \${{ imageFrom(vars.backend) != nil }}
  config:
    path: ./repo/apps/bookstore/\${{ ctx.stage }}/bookstore-backend/values.yaml
    updates:
      - key: image.tag
        value: \${{ imageFrom(vars.backend).Tag }}` },
  argocd: { path: 'platform-gitops-template/clusters/prod/bootstrap/services-prod.yaml', code: `syncPolicy:
  automated: { prune: true, selfHeal: true }
  retry: { limit: 10, backoff: { duration: 15s, factor: 2, maxDuration: 3m } }` },
  git: { path: 'platform-gitops-template/apps/bookstore/prod/bookstore-backend/values.yaml', code: `partOf: bookstore
image:
  repository: __REGISTRY__/bookstore-backend
  tag: 1.2.0
replicas: 2
containerPort: 8000` },
  cluster: { path: 'platform-gitops-template/clusters/prod/namespaces/bookstore-prod.yaml', code: `kind: Namespace
metadata:
  name: bookstore-prod
  labels:
    project: bookstore
    environment: prod
    pod-security.kubernetes.io/enforce: restricted` },
  admission: { path: 'platform-gitops-template/platform/policies/verify-images.yaml', code: `validationActions: [Deny]
failurePolicy: Fail
…
        identities:
…
            subjectRegExp: ^https://github\\.com/atkaridarshan-org/ci-workflows/\\.github/workflows/container-release\\.yml@refs/tags/v2(\\.[0-9]+){0,2}$
…
validations:
  - expression: images.containers.map(image, verifyImageSignatures(image, [attestors.pipeline])).all(e, e > 0)
    message: The image must be signed by the platform's release pipeline (ci-workflows).` },
  sources: { path: delivery, code: `# The images and the chart staging runs, once their pull request is merged
apiVersion: kargo.akuity.io/v1alpha1
kind: Stage
metadata:
  name: prod
…
    - origin:
        kind: Warehouse
        name: releases
      sources:
        stages: [staging]` },
  canary: { path: 'helm-charts/charts/service/templates/deployment.yaml', code: `canary:
  maxSurge: 1
  maxUnavailable: 0
  steps:
    # At least one pod. The share of requests follows the share of pods.
    - setWeight: 25
    - analysis:
        templates:
          - templateName: release-health` },
  scan: { path: release, code: `- name: Trivy scan
…
    format: sarif
    output: trivy-results.sarif
    exit-code: "0"` },
} satisfies Record<string, Excerpt>
export type ExcerptName = keyof typeof excerpts
