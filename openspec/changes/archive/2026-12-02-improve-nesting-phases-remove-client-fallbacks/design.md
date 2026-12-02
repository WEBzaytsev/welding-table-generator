# Design

## Context

See `proposal.md` for motivation. The nesting generator is a deterministic anytime search that currently runs a separate quarter-turn core for as many as 48 passes before entering all-angle work. Automatic completion only checks total attempts and unchanged incumbents, so it can stop before elite work begins. Project codecs are strict, but UI and persistence boundaries still recognize obsolete aliases or replace rejected browser state with defaults that autosave immediately.

The implementation must preserve the existing 256-instance, 32-sheet, 24-orientation, 4,096-pass and 60-second worker bounds; progressive validated results; pass-boundary pause/resume; native LINE/ARC/CIRCLE output; and independent final validation.

## Goals / Non-Goals

**Goals:**

- Make every normal all-angle search perform useful seed, contact, angle and elite work before convergence.
- Keep phase progress explicit and machine-checkable in every yielded result.
- Remove compatibility behavior rather than add migration code for data that does not exist.
- Keep malformed current state recoverable without silently destroying diagnostic evidence.

**Non-Goals:**

- Global optimality, nesting inside holes, common-line cutting or a new objective function.
- Relaxing geometry validation or increasing hard worker limits.
- Supporting retired table, Tool, URL or browser-storage formats.
- Adding pathname-based client routing.

## Decisions

### Use one continuous search core with an explicit schedule

The all-angle wrapper and its fresh second core will be removed. One core retains a single incumbent, elite set, deterministic random stream and contact cache for the whole run.

For configurations with quarter turns and finer orientations, passes are scheduled as follows:

1. Passes 1–12: cheap seed orders using quarter turns. A part that cannot fit an empty sheet at any configured quarter turn may use all configured orientations immediately.
2. Passes 13–20: contour-contact candidates plus one deterministic fine orientation for one record per pass.
3. Passes 21–24: the remaining deterministic quarter-turn contour orders complete the proven 24-pass baseline.
4. Pass 25 onward: contact refinement plus elite order/orientation mutations and sheet-wide occupied-extent scoring.

Each progressive result reports completed and required counts for `seed`, `contour`, `fineAngle` and `elite`. Targets are 12 seed, 8 contour, 8 fine-angle when non-quarter orientations exist, and 8 elite passes. Quarter-turn-only configurations have a zero fine-angle target. Automatic convergence requires every target, so the earliest ordinary all-angle convergence is pass 32.

Alternatives rejected:

- Raising a single minimum attempt count to 49 keeps useful phases late and spends more work without making the contract visible.
- Running independent quarter and all-angle cores discards cache/elite continuity and makes progress statistics harder to interpret.
- Trying every angle for every part in every early pass increases contact work sharply and threatens the 60-second budget.

### Count performed phase work, not inferred pass numbers

The result statistics carry a phase-progress object with completed and required counts. Completion checks that object directly. This avoids coupling worker policy to internal pass offsets and lets future schedules change without silently reintroducing premature convergence.

### Keep the monotone validated incumbent contract

Candidates may change, but a yielded result remains the best result under the existing lexicographic objective and is accepted only after the existing independent validation. Timeout and pause continue to return only the last verified incumbent.

### Separate runtime part names from serialized part names

`readPart` becomes an internal-name reader. A distinct serialized-name reader accepts only values emitted by `projectConfig`. Project parsing uses the serialized reader, eliminating the accidental dual vocabulary without changing runtime geometry names.

### Remove aliases at the boundary instead of migrating them

`state` is no longer special in query decoding, `inch` is no longer recognized in UI storage, and tests assert rejection or default display behavior. Retired schema/version rejection remains unchanged. No translation or compatibility warning is added.

### Block autosave after rejected persisted state

Startup distinguishes a shared URL from browser storage. Invalid URL input reports an error but does not create a migration path. Invalid browser project input initializes a clean working view only so the application can render, marks the relevant storage entry as blocked, preserves the original raw value and exposes one explicit reset action. Autosave for that entry remains disabled until reset removes the rejected value and commits the current default project.

Tool loading uses the canonical Tool parser rather than casting parsed JSON. Per-Tool invalid entries remain untouched until the operator explicitly resets that Tool.

Alternative rejected: silently deleting or overwriting rejected state hides current-code regressions and makes failures harder to diagnose even when historical compatibility is irrelevant.

### Serve only the root entry point and real files

`/` maps to `index.html`. Other paths must resolve to an actual file below the build root; otherwise the server returns 404. This keeps missing asset failures visible and matches the current query-based navigation contract.

## Risks / Trade-offs

- [Earlier contour and fine-angle work increases cost before convergence] → Limit each refinement pass to one deterministic fine orientation for one record and retain the 60-second hard stop.
- [Moving elite work from pass 25 to pass 21 changes the deterministic sequence] → Pin phase statistics, monotone incumbents and representative objective comparisons in regression tests; this is an intentional search-quality change.
- [A 404 response could expose an undocumented pathname dependency] → Verify the built root, assets, health endpoint and current query links; the product has no pathname router.
- [Blocked autosave could confuse an operator] → Show the error only when invalid persisted data is present and provide a single explicit reset action that names what will be reset.
- [Removing aliases is breaking] → No migration is supplied by design; canonical current files and generated links remain unchanged.

## Migration Plan

1. Add OpenSpec artifacts and focused tests before implementation.
2. Apply the search schedule and strict input changes in one repository change.
3. Run focused tests, the complete test/build gates and current-schema density benchmarks.
4. Push the verified commit to `main`, wait for the existing deployment pipeline and verify the exact production revision, health and static 404 behavior.
5. Roll back by reverting the single commit if CI, benchmark safety or production checks fail; no persisted schema is changed and no data migration must be reversed.
