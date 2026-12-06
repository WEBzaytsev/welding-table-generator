# Tasks

## 1. Combined 2D sheet plan

- [x] 1.1 Add a pure multi-sheet view-layout helper and focused tests that verify every sheet receives non-overlapping translated bounds within the combined drawing.
- [x] 1.2 Render all result sheets, parts, margins, remnants and sheet labels in one `DrawingViewport`; remove selected-sheet state and verify the production build type-checks.
- [x] 1.3 Replace the selector-dependent export controls with direct DXF export for one sheet and ZIP export for multiple sheets; verify existing nesting export tests remain green.

## 2. Unambiguous fit result

- [x] 2.1 Show single-sheet and multi-sheet summaries that explicitly distinguish “fits on one configured sheet” from “requires N sheets”, with focused grammar/copy tests.
- [x] 2.2 Show the physical dimensions of each sheet rather than the combined view bounds in the drawing context, and verify neighboring drawing surfaces retain their existing size label.
- [x] 2.3 Update `docs/sheet-nesting.md` for the combined view and export behavior, then verify no sheet-selection instructions remain.

## 3. Integrated verification

- [x] 3.1 Run the focused tests, full test suite, production build, strict OpenSpec validation and diff checks on the final candidate.
- [x] 3.2 Inspect a real multi-sheet result in the browser at desktop and mobile widths, verifying that both sheets are simultaneously visible, no sheet selector exists and the one-sheet insufficiency message is visible.

## Workflow follow-up

- Sync the verified delta into the main spec and archive the completed change.
- Publish the verified commit through the repository's existing deployment path and verify the exact production revision and rendered multi-sheet result.
