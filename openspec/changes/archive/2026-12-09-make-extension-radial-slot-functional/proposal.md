# Proposal

## Why

The wedge extension’s curved slot is visually present but its centreline radius does not match the D16/50 interface, so a two-pin module cannot use it as a real angular adjustment. The mounting end needs one mechanically coherent pivot-and-slot pair.

## What Changes

- Centre the Ø16 pivot on the mounting end.
- Set the curved slot centreline radius to the 50 mm D16 grid pitch while retaining its Ø16 width and current sweep.
- Verify that a two-pin D16/50 module remains fully contained throughout the supported angular range in canonical 2D, 3D and DXF geometry.
- **BREAKING**: advance wedge-extension projects to version 6 because identical saved dimensions now produce different fabrication contours; reject version 5 rather than silently changing old cuts.

## Capabilities

### New Capabilities
- `wedge-extension-geometry`: Functional geometry, fabrication validation and project contract for the wedge extension.

### Modified Capabilities

None.

## Impact

- `src/tools/extension.ts` pivot and radial-slot geometry.
- `src/tools/project.ts` wedge-extension project version.
- Extension geometry, mesh and DXF regression coverage.
- Wedge-extension documentation.
