# 1C catalog import: inspectable workflow

**Status:** design proposal; this public preview has no live 1C import backend.

## Outcome

A catalog editor can see what changed, diagnose a specific error, and apply approved changes without re-uploading or duplicating products. Keep the existing storefront design and admin component system; do not introduce a generic visual-programming canvas.

## Desktop and mobile

Use a five-stage stepper with a compact status summary and a detail view for the selected stage. Desktop: steps next to a work area; mobile: vertically stacked steps with expandable details. Show clear textual statuses, counts, and actions rather than relying on color.

| Stage | Visible result | Available action |
| --- | --- | --- |
| 1. Source | Filename, format, upload time, revision, row count | Choose a file; resume the same import |
| 2. Validation | Valid rows, invalid rows, missing attributes, duplicate keys | Open row errors; download a report; correct and revalidate |
| 3. Comparison | New items, updates with before/after, unchanged items, conflicts | Inspect exact changes and decide which valid rows to apply |
| 4. Confirmation | Selected changes and unresolved errors; no hidden deletions | Explicitly approve the exact revision or return |
| 5. Result | Applied, skipped and failed counts, timestamp, audit record | View result, retry failed items safely, export report |

## Data and failure rules

- Stable 1C identifiers link source rows to products and variants; display SKU and size without duplicating attributes.
- A source revision has its own validation and preview. Changing input invalidates only downstream results; existing completed stages remain reviewable.
- Repeated approval or retry of the same import must not create duplicate products or duplicate requests. Apply with server-side validation and an idempotency key bound to revision and selected changes.
- Failed or unknown rows never appear as successfully applied. The editor may approve valid rows explicitly if partial application is supported, with the unresolved rows preserved for review.
- No deletion or publication by omission. Removal/archiving is a separately visible action; publication and actual email delivery are distinct from a stored draft/request.
- Keep source files and audit logs in authorized storage, not the public repository. Display redacted errors. No live data in UI mockups or tests.

## Acceptance scenarios for implementation

1. Valid small test file: preview lists exact changes; approval applies them once.
2. Repeat same file/retry: no duplicate products or variants.
3. Invalid row: error points to the row and field; catalog unchanged for that row.
4. Interrupted run: editor resumes the saved revision and sees actual status.
5. Corrected file: validate again; stale approval for the old revision cannot apply.
6. Unauthorized account: cannot apply, publish, or access a private import artifact.
7. Keyboard/mobile: steps, error details, comparison and confirmation remain usable.

Concept inspired by [Tsugumi](https://github.com/gen740/Tsugumi) — traceable processing stages, inspectable results, and restarting from the relevant stage. This workflow is a Parus-specific design, not a copy of Tsugumi's interface or code.
