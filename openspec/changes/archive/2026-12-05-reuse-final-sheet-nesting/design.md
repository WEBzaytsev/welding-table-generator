# Design

## Context

See `proposal.md` for motivation. `TableSheetNesting` currently owns the job ID and deletes it in every effect cleanup. `createNestingJob` always creates a worker even though each job already carries a SHA-256 revision of the canonical project. The in-memory job store already expires inactive jobs after 15 minutes.

## Goals / Non-Goals

**Goals:**
- Reuse the existing completed server job for the same canonical project revision.
- Keep abandoned running, pausing, paused and failed jobs disposable.
- Keep explicit recalculation capable of replacing a completed result.

**Non-Goals:**
- Persist layouts across server restarts or beyond the existing job-retention window.
- Add a browser cache, database, cache settings or a second layout representation.
- Reuse partial or failed calculations.

## Decisions

### Reuse the server job by its existing revision

Before constructing a worker, `createNestingJob` will return the available `done` job whose revision matches `revisionFor(projectConfig(config))`, refreshing its existing access timestamp. This keeps rendering and DXF export on one authoritative job ID and result.

A browser-side serialized cache was rejected because it would duplicate large geometry, require stale-data validation and leave DXF export dependent on a server job that may no longer exist.

### Preserve completed jobs atomically when the view unmounts

The existing DELETE route will keep a job that is already `done` unless the request explicitly forces replacement. This makes the decision against the authoritative server status and avoids deleting a job that finishes between the browser's final poll and effect cleanup. Unfinished and failed jobs retain the existing deletion behavior. Reopening the view still calls the normal create endpoint; the server decides whether the canonical revision can be reused.

Tracking the last observed status only in `TableSheetNesting` was rejected because that status can lag the worker. Lifting the entire result into `App` was rejected because server reuse already covers route changes and reloads while the job remains available without widening component state.

### Explicit recalculation removes the retained job first

**Recalculate** will use an explicit force query on the existing DELETE route, tolerate an already-expired job, and only then increment the existing retry generation. Other deletion failures remain visible and do not pretend a fresh search started. A second endpoint was rejected because DELETE plus POST already expresses replacement.

## Risks / Trade-offs

- [The result expires after the existing 15-minute inactive-job window or a server restart] → A later visit performs the normal fresh calculation; persistent result storage is intentionally out of scope.
- [Two clients request the same revision simultaneously before either finishes] → Both may calculate; only completed jobs are reused, so no partial-job concurrency policy is added.
- [A stale client tries to recalculate after expiry] → Treat `job-not-found` as already deleted and continue with the fresh calculation.

## Migration Plan

Deploy the server and client together through the existing image pipeline. No stored data, schema or configuration changes. Rollback is the previous image revision.
