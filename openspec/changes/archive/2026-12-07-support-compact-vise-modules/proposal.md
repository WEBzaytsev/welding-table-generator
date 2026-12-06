# Proposal

## Why

The vise module currently rejects dimensions below 200 mm even though compact vises need a 150–160 mm mounting body. The compact body must retain safe radial vise slots and a table-facing D16 mounting wall with two rows of three holes.

## What Changes

- Allow vise-module length and width from 150 mm, including 150 mm and 160 mm square modules.
- Use a compact top-plate pattern below 200 mm that retains the eight radial vise slots without colliding with table-grid holes.
- Preserve the table-facing mounting grid; with the standard D16 grid, a 150–160 mm mounting wall has two rows of three holes.
- Keep the existing full top-hole pattern for modules at least 200 × 200 mm.

## Capabilities

### New Capabilities

- `vise-module-geometry`: Safe size-dependent fabrication geometry for full-size and compact vise modules.

### Modified Capabilities

None.

## Impact

- `src/tools/viseModule.ts` size limits and top-plate hole generation.
- Vise-module geometry, assembly, serialization, and export regression coverage.
- No new dependencies or API shape changes.
