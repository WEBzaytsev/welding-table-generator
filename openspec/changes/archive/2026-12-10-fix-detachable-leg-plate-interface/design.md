# Design

## Context

The existing source already emits two separate plates: a plain lower `legMountPlate` carrying the welded tube and an upper `legCornerPlate` carrying frame notches and a support-jumper slot. Validation nevertheless compares the tube against upper-plate cuts and uses a one-axis tube-to-hole gap. The 3D jumper position is also recomputed from tube size instead of following the generated slot.

## Goals / Non-Goals

**Goals:**
- Make validation match the existing two-plate physical assembly.
- Preserve the required 5 mm fabrication web around bolt holes and cuts.
- Preserve geometry for every configuration that is already accepted.
- Keep one canonical slot position shared by fabrication parts and the 3D assembly.

**Non-Goals:**
- Model bolt solids, weld beads, tolerances, or load ratings.
- Change the plate count, bolt pattern, user settings, or project schema.
- Weaken frame-rib, edge, notch, or cut-clearance checks.

## Decisions

### Use square-to-circle distance for the lower plate
For every fixed or custom lower-plate hole, compute the Euclidean distance from its centre to the nearest point of the centred square tube footprint, then subtract the hole radius. This represents the real lower-plate layout. The previous axis-only formula is rejected because it treats corner holes as though they sat directly beside a tube face; validating only the fixed pattern is rejected because a custom cut could consume the welded interface.

### Separate lower-plate and upper-plate constraints
The tube must fit inside the lower plate and clear its bolt holes. Upper-plate notch and support-jumper checks remain strict but no longer reserve the tube footprint, because the tube is welded to the opposite plate.

### Preserve the existing jumper position when valid
The existing tube-derived slot position remains the first candidate so accepted project geometry does not change. If that position conflicts with a bolt hole or boundary, the plate-centred position is tested as a fallback. The generated spec stores the selected position, and the assembly derives its jumper transform from that stored value.

A full continuous placement search was rejected because only the established preferred position and the structurally direct centred position have defined assembly semantics.

### Keep the schema version unchanged
Existing accepted configurations retain identical fabrication geometry. Only configurations previously rejected can receive the centred fallback, so no previously serializable project changes meaning.

## Risks / Trade-offs

- [The centred jumper may be visually surprising compared with older layouts] → Use it only when the preferred position is unsafe and verify the assembled transform against the slot.
- [A newly accepted configuration could still collide with frame ribs] → Retain the independent frame-clearance gate unchanged.
- [Future candidate positions could diverge between 2D and 3D] → Store the selected slot centre in the canonical leg specification and consume it in both paths.

## Migration Plan

Deploy as a backward-compatible geometry fix. Existing valid projects keep their previous cuts; previously rejected projects can regenerate. Rollback is the prior application image and source commit because no persisted data migration is involved.
