# Tasks

## 1. Generated compact-extension profile

- [x] 1.1 Remove retired rib/window/joint fields from the compact-extension config and derive a compatible profile in the canonical geometry module; verify 400 × 100 × 100 mm and the supported dimension/stock matrix pass production validation.
- [x] 1.2 Remove the retired controls from the compact-extension interface; verify the browser exposes only body dimensions and fixture-grid settings and can add a 400 mm project to the cut job.

## 2. Schema migration

- [x] 2.1 Advance compact-extension projects to version 3 and migrate the exact version 2 shape while preserving body, grid, sheet and quantity values; verify current and migrated projects round-trip through standalone and table-selection decoders.

## 3. Integration

- [x] 3.1 Verify focused compact-extension tests, the full test suite, production build, strict OpenSpec validation and candidate diff checks.

## Workflow follow-up

- Sync and archive the change after implementation verification.
- Publish through the established main-branch deployment path and verify exact production behavior.
