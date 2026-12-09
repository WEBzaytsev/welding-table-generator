# Proposal

## Why

The detachable-leg validator currently treats the square tube, upper corner plate, lower mounting plate, bolt holes, and support-jumper slot as one coplanar footprint. That rejects an 80 mm tube that can be welded safely to the lower plate and bolted to the separate upper plate.

## What Changes

- Model the square tube as welded to the lower mounting plate, with the upper corner plate joined through the shared four-hole bolt pattern.
- Validate every lower-plate hole, including custom holes, against the square tube footprint using true geometric distance instead of a one-axis bounding-box gap.
- Keep upper-plate notches and the support-jumper slot independent from the tube footprint.
- Move the support-jumper slot only when its preferred position would conflict with a bolt hole, preserving existing valid geometry otherwise.
- Keep fabrication fail-closed when the lower plate, bolt pattern, upper-plate cuts, frame ribs, or support-jumper placement really conflict.

## Capabilities

### New Capabilities
- `detachable-leg-geometry`: Safe fabrication and assembly geometry for the separate upper corner plate, lower tube mounting plate, bolt interface, and support jumper.

### Modified Capabilities

None.

## Impact

- `src/geometry.ts`: detachable-leg validation and jumper-slot placement.
- `src/tableAssembly.ts`: support-jumper placement follows the generated slot.
- Leg-plate tests, the public construction description, and fabrication exports use the corrected geometry.
- No project-schema change is required because previously valid geometry remains unchanged; the new layout is used only for configurations that were previously rejected.
