# Proposal

## Why

The nesting result currently displays one selected sheet at a time even though the configured sheet dimensions are applied to every generated sheet. This makes a valid multi-sheet result easy to misread as if the entire inventory fit on one configured sheet.

## What Changes

- Display every generated sheet together in one interactive 2D cutting-plan surface.
- Remove the sheet selector and the single-selected-sheet viewing state.
- State explicitly when more than one configured sheet is required and show the total number of sheets and parts.
- Preserve the existing nesting algorithm, configured sheet dimensions, per-sheet geometry, validation and multi-sheet DXF ZIP export.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `sheet-nesting-view`: Multi-sheet results are shown together and identify that the inventory does not fit on one configured sheet.

## Impact

- `src/SheetNesting.tsx`: combined multi-sheet drawing, fit summary and export actions.
- A small pure layout helper and focused tests for multi-sheet view geometry.
- `src/styles.css` and sheet-nesting documentation/specification.
- No API, nesting search, project data or DXF geometry changes.
