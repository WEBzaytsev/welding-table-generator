# Design

## Context

See `proposal.md`. The compact extension currently persists six internal construction fields. Window generation uses one fixed web, so a near-degenerate offset edge at 400 mm rejects the entire otherwise-valid product.

## Goals / Non-Goals

**Goals:**
- Give the canonical geometry owner full responsibility for internal profile selection.
- Preserve the existing default 500 × 100 × 100 mm fabrication geometry.
- Keep production contour and web validation as the final admission gate.
- Load existing version 2 compact-extension projects without data loss in user-owned dimensions, grid settings, sheet settings or quantity.

**Non-Goals:**
- Automatically changing user-selected fixture-grid diameter, pitch or origin.
- Making body widths valid when the requested hole grid physically crosses the central spine.
- Weakening hole or cut-clearance requirements.

## Decisions

- Compact-extension configuration contains only length, width, height and grid settings. Internal profile values are derived rather than hidden-but-persisted, so every consumer receives one canonical result.
- The generator keeps a 3 mm window radius, 20 mm joint width and 120 mm taper. Total joint clearance is 0.2 mm on normal stock and closes to 0 mm at the supported 9 mm boundary where the wider slot would violate the hole web. Free-end depth is at least 50 mm and grows to half the mounting height.
- Window-web selection tries values from 16 mm downward to 6 mm and chooses the first profile whose five rounded windows are constructible. The normal 500 mm product keeps 16 mm; 400 mm selects 14 mm instead of failing.
- Compact-extension project schema advances from version 2 to version 3. The strict decoder recognizes exactly the old version 2 shape, discards only the six retired internal fields and emits a current version 3 project.

## Risks / Trade-offs

- [Some dimensions use a narrower window web than the previous default] → choose the largest compatible web and run the unchanged part validator afterward.
- [Legacy custom construction settings no longer affect fabrication] → migration preserves user-facing dimensions and grid settings while intentionally normalizing the retired implementation details.
- [A real fixture-grid/spine collision can still reject a project] → retain this error because changing the requested grid would violate a functional mounting interface.

## Migration Plan

Deploy the decoder and geometry changes together. Version 2 compact-extension projects normalize to version 3 when read; rollback restores the old decoder, which will reject newly saved version 3 compact projects rather than misreading them.
