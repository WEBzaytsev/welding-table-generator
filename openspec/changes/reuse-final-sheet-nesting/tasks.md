# Tasks

## 1. Retain and reuse completed layouts

- [x] 1.1 Reuse an available `done` server job when its canonical project revision matches, and add a focused test proving matching completed jobs are selected while running, failed and different-revision jobs are not.
- [x] 1.2 Preserve only completed jobs when the nesting view unmounts, make **Recalculate** delete the retained job before retrying, and verify navigation reuses the completed job ID while explicit recalculation starts a different one.
- [x] 1.3 Update `docs/sheet-nesting.md` for retained completed jobs and the 2D-only nesting view, then verify no nearby documentation claims that leaving always deletes a finished job or that sheets have a 3D view.

## 2. Integration and delivery

- [x] 2.1 Run strict OpenSpec validation, the relevant focused tests, the full test suite, the production build and `git diff --check`; all must pass.
- [ ] 2.2 Commit and fast-forward push the reviewed change, wait for exact-SHA CI/deployment, then verify the production revision, container health, `/healthz`, reuse of an unchanged completed result and fresh calculation on explicit recalculation.

## Workflow follow-up

- Archive the change after deployed behavior is verified.
- Validate and publish the archived capability update.
