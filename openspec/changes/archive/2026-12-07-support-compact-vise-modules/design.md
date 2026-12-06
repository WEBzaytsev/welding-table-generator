# Design

## Context

The top plate currently combines eight radial vise slots with a nine-hole pattern. Below 200 mm, the peripheral holes occupy the same material as the slots, while the separate table-facing wall still has room for a 2 × 3 D16 mounting grid.

## Goals / Non-Goals

**Goals:**
- Keep one canonical fabrication model for 2D, 3D, DXF, estimates, and nesting.
- Support 150 × 150 mm and 160 × 160 mm modules without weakening web validation.
- Preserve the 2 × 3 D16 mounting pattern on the table-facing wall.

**Non-Goals:**
- Changing the table grid or the eight radial vise slots.
- Adding another module type or user-selectable hole-pattern mode.
- Making every rectangular compact/full-size combination valid when the shared validator finds a real collision.

## Decisions

- Lower the size limit to 150 mm and use 10 mm editing increments so both requested sizes are directly selectable.
- Treat a top plate as compact when either dimension is below 200 mm. Compact plates keep only the centre top hole; the radial slots and all wall grids remain unchanged.
- Keep the existing nine-hole top pattern at 200 mm and above so established fabrication output does not change.
- Continue running every generated part through the existing 8 mm web and contour validator rather than adding compact-specific exceptions.

## Risks / Trade-offs

- Compact top plates lose peripheral fixture-grid holes → the table-facing wall retains its 2 × 3 mounting interface, while the top prioritizes the vise slots requested for the smaller body.
- Some highly rectangular combinations can remain invalid → the existing validator continues to reject actual slot/outline collisions instead of silently shortening or removing slots.
