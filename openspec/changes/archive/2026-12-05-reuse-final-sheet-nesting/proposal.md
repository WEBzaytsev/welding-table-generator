# Proposal

## Why

The sheet-nesting workspace currently deletes its server job when the operator leaves the view, so reopening an unchanged, fully calculated table starts the expensive search again. An available completed result should be reused while fabrication inputs remain unchanged unless the operator explicitly requests a fresh calculation.

## What Changes

- Retain a completed sheet-nesting job when leaving the nesting view and reuse it for the same canonical project revision.
- Continue discarding unfinished jobs when their view is abandoned.
- Preserve **Recalculate** as an explicit fresh-search action by deleting the retained job before starting another calculation.
- Update the sheet-nesting documentation to describe the retained-result lifecycle and the 2D-only view accurately.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `sheet-nesting-view`: Reopening an unchanged table reuses its completed layout, while changed fabrication inputs or explicit recalculation start a new search.

## Impact

- `server/jobs.ts`: select an existing completed job by canonical project revision before creating a worker.
- `src/SheetNesting.tsx`: preserve completed jobs on view cleanup and explicitly discard one for recalculation.
- Focused server-job selection and workspace lifecycle tests.
- `docs/sheet-nesting.md`: retained-result and 2D-view wording.
- No new dependency, persistent cache, schema change or compatibility path.
