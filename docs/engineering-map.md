# Parus: map for contributors

This is the public GitHub Pages preview. It is not proof of the availability of a production backend.

| Surface | Source of truth | Verify when changed |
| --- | --- | --- |
| Page structure, public contact and content | `index.html` | Home and touched info routes, links, mobile layout |
| Catalog sample data | `catalog-data.js` | Categories, variants, product and basket paths |
| Navigation and client-side interactions | `app.js` | Routing, gallery, search, basket and keyboard |
| Type and shared UI | `typography.css`, `components.css`, `styles.css` | Token reuse, contrast, focus, layout |
| Catalog and presentation | `catalog.css`, `sections.css`, `showcase.css` | Desktop/mobile screenshots, no overflow/regressions |
| Hero animation and copy behavior | `harbor.js`, `text-flow.js` | Reduced motion, layout and performance |
| Static regression checks | `tests/static-checks.test.cjs` | `npm test` (no external dependencies) |
| Browser regression checks | `tests/browser-checks.cjs` | `npm run test:browser` after pinned Playwright + Chromium install |
| Future 1C import | `docs/import-workflow.md` | Design and acceptance cases; not implemented |

## Maintain the map

If source ownership, a route, or an integration changes, update this table and its tests in the same branch. An outdated document is a blocker for work that depends on it; inspect code rather than trusting stale descriptions.

## Decision record for changes

At each handoff, capture the requested behavior, implementation boundaries, evidence (check command and result), unmet dependencies, and the commit to review. Do not conflate a static check with a real-browser check or a confirmed external delivery.

Inspiration: Elisa's [architectural-coherence talk](https://claude.com/code-with-claude/session/sf-ext-coherence-at-claude-code-speed). A short codebase map is sufficient for this repository; do not scatter overlapping instruction files.
