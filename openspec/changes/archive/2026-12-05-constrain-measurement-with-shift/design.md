# Design

## Context

Measurement points already pass through one geometry-snap function before preview and commit. The missing behavior is a transient axis constraint based on Shift; it must not add project state or a second measurement model.

## Decisions

- Add one pure `constrainMeasurementPoint(origin, candidate, enabled)` helper beside the existing measurement geometry functions. A disabled constraint returns the exact candidate unchanged.
- Pick the horizontal axis when `|ΔX| >= |ΔY|`; otherwise pick the vertical axis. This preserves the dominant pointer coordinate and makes the result deterministic at a tie.
- Apply geometry snapping first, then the Shift constraint, so the final stored line is always mathematically level. If the constraint changes a snapped coordinate, return it as a free point rather than falsely reporting a geometry datum.
- Resolve the fixed origin from the draft: point A for a new measurement, or the opposite endpoint while editing.
- Use the same point path for pointer preview and pointer release so displayed and committed measurements cannot differ.

## Verification

- Unit-test horizontal, vertical, tie and already-aligned candidates.
- Run the drawing interaction tests, full test suite, production build, strict OpenSpec validation and diff checks.
