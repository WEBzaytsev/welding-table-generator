# Tasks

## 1. Remove the sheet-specific 3D surface

- [x] 1.1 Make `TableSheetNesting` render only the interactive 2D cutting plan, remove its mode state and selector, and verify the client build contains no sheet-specific 3D branch.
- [x] 1.2 Remove the now-unused sheet renderer from `ThreeAssembly`, its dedicated regression and CSS, and verify normal table/Tool 3D assembly tests still pass.
- [x] 1.3 Update README and sheet-nesting documentation to describe 2D-only sheet inspection, then verify no documentation still advertises 3D sheet nesting.

## 2. Integration and delivery

- [x] 2.1 Run strict OpenSpec validation, the affected tests, the production build and `git diff --check`; all must pass.
- [x] 2.2 Commit and fast-forward push the reviewed change, then verify exact-SHA CI, the production revision, health and absence of the sheet 3D control.

## Workflow follow-up

- Archive the change after deployed behavior is verified.
- Validate the archived capability strictly and publish the archive.
