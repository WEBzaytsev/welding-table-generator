# Tooling-grid interface

This is the generator's geometric contract, **not universal compatibility certification for every D16/D28 accessory**. Diameter, pitch, origin, hole finish/tolerance, stock and fastener grip are separate requirements.

## Fixed datums

- **D16/50:** Ø16 mm, 50 mm pitch, 25 mm origin.
- **D28/100:** Ø28 mm, 100 mm pitch, 50 mm origin.
- **Custom:** diameter, pitch and origin are explicit. Editing one selects Custom; the values are not silently replaced by a nominal profile.
- On the top, origins are measured from its −X and −Z edges in assembly. On long skirts, the horizontal origin is measured from the same −X edge; on short skirts, from the same −Z edge. Opposite faces have the same global phase, not mirrored phases.
- Vertical skirt origins are measured down from the **assembled top working surface**, not the skirt blank, its tabs, centre or nominal top. Existing assembly offsets for ordinary and corner-plate mounts are accounted for without moving accepted joints.
- Non-pitch dimensions keep the near datum unchanged. The unused remainder stays at the far edge. For example, changing a D16 top length from 1450 to 1460 mm does not change its 25 mm origin. A custom-sized far corner is not automatically phase-compatible with an accessory referenced to that far edge.
- **Square** has full-pitch rows and columns. **Diagonal** retains all square points and adds each complete cell's centre; adjacent rows are half a pitch apart with alternating half-pitch horizontal offsets. The wire value `stagger` identifies this documented lattice in the current schema; retired schemas are rejected.

The table configuration is the single owner of diameter, pitch, origin and lattice. The same values drive the table and every Tool in 2D, Three.js, estimates, native DXF, nesting and archives. The Tools workspace exposes that same system so it can be changed without returning to the table screen; it does not keep an independent per-tool copy. Rib stations, locating slots, mounting and lifting cutouts can interrupt individual grid holes. They do not shift the lattice to hide a collision. Deliberate manual removals can also leave gaps.

## Stock and hole validation

A table grid leaves at least 3 mm of metal between holes and adjacent cuts. Diagonal nearest-neighbour separation is `pitch / sqrt(2)`. The first side row requires:

`origin ≥ stock thickness + hole radius + 3 mm`

Thus D16/25 permits stock up to 14 mm under this geometric web rule; D28/50 permits up to 33 mm. These are **not strength ratings or catalog stock recommendations**. Additional joints, cutouts and leg plates have their own constraints. Invalid combinations return a `FabricationError` with a stable `code` and `details`, and block fabrication exports and nesting rather than recentering, shrinking or omitting required geometry.

Custom holes retain their explicit local coordinates. Holes outside the active part, inside slots/windows, too close to another cut, or with colliding serialized IDs are rejected. A valid custom hole replaces conflicting automatic grid holes rather than producing overlapping circles. Removed-hole records are explicit and retained.

The wedge extension reuses the active table tooling system and stock. Its first row therefore uses the current origin; the default D16/50/25 system permits 4–9 mm stock under the extension's 8 mm web rule. Incompatible custom systems are rejected rather than silently retaining D16/50 cuts. See [extension geometry](tools-extension.md).

## Current project contract

Table fabrication files contain `schemaVersion: 3`. JSON import, canonical URL parameters and browser storage use one strict decoder; malformed values, unknown fields, duplicate URL parameters and any other schema version are rejected rather than coerced or migrated.

The product has no historical-project transition path. Rejected browser state is kept unchanged until the operator explicitly resets that saved project to current defaults; autosave cannot overwrite it before that action. Current JSON, share links and subsequent field edits retain the same fabrication values. Display units are presentation only: selecting inches does not convert D16/50 into an imperial fixture system.

Tool projects likewise accept only the current version for their product. No retired grid or geometry implementation remains as an export fallback.

## Actual hardware fit

Before claiming compatibility with a purchased item, identify the manufacturer and part number and verify:

1. Hole diameter, required tolerance/finish, pitch and mating pattern.
2. Edge origins, first side-row depth and orientation against the actual manufacturer's dimensioned drawing.
3. The fastener's specified grip range against the **complete clamped stack**, not just a nominal D16 label. A bolt joining two plates may need a different working length from a clamp fixed to one plate. Do not substitute a catalog table thickness for the bolt's permitted grip range.
4. Seating, thread/ball-lock engagement, underside access and collision with ribs/slots/legs.
5. Flatness, weld distortion, material, load and CAM allowances independently of the coordinate checks.

No accessory model or fastener grip range has been supplied, so the generator does not report physical fit as verified. Manufacturer families vary: [Siegmund systems](https://www.siegmund.com/en-us/Product-Information/Product-Information/Systems-in-comparison), [DEMMELER tables](https://www.demmeler.com/products-shop/original-3d-clamping-systems/3d-welding-tables), [BuildPro BP16](https://www.stronghandtools.com/pages/bp16-system-overview) and [imperial 5/8-inch tables](https://www.stronghandtools.com/pages/5-8-tables-overview). A 5/8-inch hole and 2-inch pitch are 15.875 and 50.8 mm, not D16/50. The selected 25/50 mm origins are this application's declared design datums, not a claim of a universal industry standard.
