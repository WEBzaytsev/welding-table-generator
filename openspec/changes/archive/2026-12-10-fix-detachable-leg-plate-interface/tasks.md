# Tasks

## 1. Detachable-leg geometry

- [x] 1.1 Separate lower-plate tube clearance from upper-plate cuts, use true square-to-circle clearance for fixed and custom holes, and verify the 150/100/Ø16/80 configuration is accepted while real overlaps remain rejected.
- [x] 1.2 Select a safe canonical support-jumper slot position without changing existing valid layouts, make the 3D assembly consume that position, and verify 2D and 3D coordinates agree.
- [x] 1.3 Update the construction documentation to state the welded lower plate and bolted upper plate contract, and verify it matches generated parts.

## 2. Integration verification

- [x] 2.1 Run the focused leg-plate regression tests, full test suite, production build, strict OpenSpec validation, and diff checks on the unchanged candidate.

## Workflow follow-up

- Archive the change after implementation verification.
- Publish through the established main-branch deployment path and verify the production configuration.
