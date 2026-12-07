# Proposal

## Why

The compact table extension exposes construction details that users should not have to tune, and a valid 400 × 100 × 100 mm body currently fails because one internal window profile happens to be incompatible with the fixed defaults.

## What Changes

- Keep only user-facing body dimensions and fixture-grid settings for the compact extension.
- Derive the free-end depth, taper, window web/radius, joint width and joint clearance automatically from the body and table stock.
- Select the strongest compatible window web instead of rejecting an otherwise valid body size.
- Migrate saved compact-extension version 2 projects to the new generated-geometry schema.

## Capabilities

### New Capabilities

- `compact-extension-geometry`: User-sized compact extensions with automatically generated safe internal geometry.

### Modified Capabilities

None.

## Impact

- `src/tools/compactExtension.ts` canonical geometry inputs and generated profile.
- `src/tools/project.ts` compact-extension project schema and version migration.
- `src/tools/ToolsWorkspace.tsx` compact-extension controls.
- Compact-extension geometry, codec, assembly, export and browser regression coverage.
