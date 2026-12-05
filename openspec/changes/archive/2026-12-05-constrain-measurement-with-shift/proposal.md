# Proposal

## Why

The ruler currently requires pixel-perfect pointer placement to produce an exactly horizontal or vertical measurement. Operators need a standard modifier that makes level measurements reliable.

## What Changes

- Holding Shift while choosing or moving the active ruler endpoint constrains it to the dominant horizontal or vertical axis through the opposite endpoint.
- Apply the same constraint when creating a measurement and when editing endpoint A or B.
- Keep existing geometry snapping and Alt-to-disable-snapping behavior; Shift adds only the axis constraint.
- Mention the Shift behavior in the existing drawing help and measurement status text.

## Capabilities

### New Capabilities

- `drawing-measurements`: Interactive 2D measurement creation, editing and modifier-key constraints.

### Modified Capabilities

None.

## Impact

- `src/drawingInteraction.ts`: one pure orthogonal endpoint constraint.
- `src/DrawingViewport.tsx`: apply the constraint to preview and committed ruler points.
- `tests/drawing-interaction.test.mjs`: focused horizontal, vertical and endpoint-edit checks.
- No new dependency, setting, persistence field or fabrication-data change.
