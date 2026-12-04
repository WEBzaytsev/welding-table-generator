# Proposal

## Why

The sheet-nesting workspace is a cutting plan, where the 2D view communicates contours, holes, engraving, clearances and remaining edge strip directly. Its separate 3D mode adds a redundant control and rendering path without helping the cutting task.

## What Changes

- **BREAKING** Remove the 3D mode and its 2D/3D switch from sheet nesting.
- Keep the sheet workspace permanently on the interactive 2D cutting plan.
- Delete the sheet-only Three.js renderer, its tests and obsolete styling/documentation while retaining 3D assembly views for tables and Tools.

## Capabilities

### New Capabilities
- `sheet-nesting-view`: Defines the operator-facing sheet inspection surface and its exclusive 2D cutting-plan behavior.

### Modified Capabilities

None.

## Impact

- `src/SheetNesting.tsx` and its `App.tsx` caller lose sheet-specific 3D state and rendering.
- `src/ThreeAssembly.tsx` returns to assembly-only rendering.
- Sheet-view CSS, the sheet-renderer regression, README and nesting documentation lose 3D-specific content.
- Search, validation, exports, project data and normal table/Tool 3D assembly views are unchanged.
