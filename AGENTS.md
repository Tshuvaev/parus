# Parus — project working agreement

Public customer preview; do not assume that it contains the production catalog, admin backend, 1C integration, or mail delivery service.

See [engineering map](docs/engineering-map.md) for precise source ownership; check it before exploring unrelated code.

## Source and scope
- Work from the canonical remote and verify the branch, HEAD, and clean/dirty state first. Keep unrelated edits; do not create divergent project copies.
- For changes, use a task branch. Before editing, define the affected user journeys and a small set of testable acceptance criteria. For bug fixes, reproduce the bug first where possible.
- Keep one design system: reuse existing typography, spacing, controls, and data structures. Do not duplicate product attributes or create conflicting sources of truth.
- Prefer the smallest reversible change that satisfies the approved outcome. Do not add unrelated packages, agents, hooks, credentials, or external services.
- Public preview must not contain private supplier files, real customer inquiries, access keys, credentials, or internal prices. Use synthetic fixtures for tests; do not send test inquiries to real recipients without consent.

## Verification and release
- Run `node --test tests/*.test.cjs` and `git diff --check`. Check the touched JavaScript with `node --check`.
- For visible changes, test the actual routes at desktop and mobile sizes, keyboard navigation, focus, and overflow. Check live integrations independently instead of assuming that markup proves successful delivery.
- Record checks that passed, failed, and could not run. Static markup tests do not substitute for a browser test.
- Review the diff for regression, accessibility, data exposure, and unintended dependencies. Commit to the task branch, push only when authorized access works, review before merging or deploying. Never claim a local commit has been pushed.
- Leave a concise handoff: change, commit, validation status, remaining blocker, next step. No production deployment until the agreed commit is validated.

See [release gate](docs/release-gate.md) for the sequence and required handoff evidence. CI does not deploy.

## Import design
See [import workflow](docs/import-workflow.md). This is a proposal for the future authorized backend, not a feature implemented in the preview.

Adapted from the general verification and test-first principles described in [ECC](https://github.com/affaan-m/ECC); no third-party automation scripts installed.
