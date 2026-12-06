# Design

## Context

The server already returns validated placements grouped by sheet, and export already creates one DXF per sheet. The client currently keeps a selected-sheet index, renders only that sheet in `DrawingViewport`, and ties the individual DXF action to the selection. The configured dimensions are correctly enforced by the search for every generated sheet.

## Goals / Non-Goals

**Goals:**
- Preserve each sheet's native placement coordinates while composing all sheets into one pan-and-zoom drawing.
- Make the one-sheet fit result unambiguous in both desktop and mobile summaries.
- Keep multi-sheet export available without requiring a selected sheet.

**Non-Goals:**
- Change nesting search, sheet limits, placement scoring, validation or DXF geometry.
- Add 3D sheet visualization or a sheet quantity parameter.

## Decisions

1. A pure layout helper assigns every sheet a translated origin in a compact grid and returns the combined drawing bounds. This keeps the server result and export coordinates unchanged while making view geometry directly testable. Rendering only a vertically unbounded list was rejected because large batch results would become unnecessarily small when fitted.
2. All sheet placements and measurement features receive only the view translation. A labeled outline, edge clearance and remnant are drawn for each sheet.
3. `DrawingViewport` accepts an optional visible size label so the combined view does not misleadingly present its composed bounds as the physical sheet size. Other drawing surfaces keep their existing automatic bounds label.
4. Multi-sheet results use the existing ZIP export. Single-sheet results keep a direct DXF action. Per-sheet selection and its selected-sheet export are removed together.
5. The result summary distinguishes “fits on one configured sheet” from “requires N sheets”; completion still means every part was validly placed.

## Risks / Trade-offs

- [Many sheets can make individual geometry small in the initial fitted view] → Use a compact grid and retain the existing zoom, pan and fit controls.
- [View translations could leak into manufacturing coordinates] → Keep translations in a view-only helper and leave the result passed to server export untouched.
- [Sheet labels can collide with parts] → Place short labels just inside the sheet frame with a paper-colored text outline for legibility.
