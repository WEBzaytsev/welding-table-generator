# Sheet nesting

The sheet planner sends the complete welding-table project and selected Tools to the application server. A Node worker thread calculates the layout from the same nominal contours used by the assembly and DXF exporters; the browser only displays the returned result. Tool selection does **not** change table geometry, holes or weld joints. Table-only DXFs remain separate from verified sheet-plan DXFs.

## Using it

1. Set **Sheet size** in the sidebar and open **Sheet nesting**.
2. The first verified layout appears in the interactive 2D cutting plan while the server worker continues improving it. Every required sheet is visible together in that plan; there is no sheet selector. A multi-sheet result states explicitly that the inventory does not fit on one sheet of the configured dimensions. The green rectangles are clear edge strips, with the requested part gap excluded; they are not cut lines or a complete inventory of usable offcuts.
3. In **Spacing & batch**, set the edge and inter-part gaps and number of identical tables to cut together. These settings are saved in project JSON and share links. Batch quantity changes only sheet nesting; rotation is automatic.
4. The search stops automatically only after it has found a complete validated layout at the area-based lower bound for sheet count, completed the required seed, contour-contact, fine-angle and elite-compaction work, and seen no objective improvement in eight variants. A 60-second compute limit still bounds searches that cannot reach that condition. **Pause search** finishes the current pass; **Continue improving** resumes the same server job and contact cache. Leaving this view deletes an unfinished job but retains a completed result for the unchanged project during the server's 15-minute inactivity window. **Restart** discards that result explicitly, and changed fabrication settings use a different project revision. The retained result is the best verified layout found, not a proof of global optimality. The displayed time is worker compute time, not wall-clock time spent paused or rendering.
5. A single-sheet result downloads directly as DXF. A multi-sheet result downloads every sheet in one ZIP. Export uses the best verified result available at that moment, even while the search continues. Missing parts, invalid geometry, stale settings, duplicates and clearance violations prevent export.

The search starts with twelve deterministic 0°/90°/180°/270° seed orders. Passes 13–20 add contour contacts and one deterministic 15°-grid orientation for one part family per pass; passes 21–24 complete the proven quarter-turn contour baseline. From pass 25, refinement includes elite order/orientation mutations scored against the whole occupied sheet extent; at least eight elite passes are required before convergence. If a part cannot fit the sheet at a quarter turn, it tries all configured orientations immediately. No mirroring is performed. Limits: 256 part instances, 32 sheets, 24 orientations and 4,096 search passes. A numeric edit is debounced; changing theme or mm/in display does not restart the calculation.

## Tools on table sheets

1. Open **Tools**, choose and configure an existing product, set its quantity, then use the visible **Add to nesting** action above the 2D/3D preview. This saves those exact settings and opens the table's **Sheet nesting** view. Several tools, including separately configured copies of the same family, can be selected.
2. **Tools in nesting** lists saved selections both in the table parameters and directly in the nesting inspector. Change quantities or remove a selection in either place. Removal immediately invalidates the old server job and starts a new calculation. Editing the separate Tools workspace does not silently change a saved selection; remove and add it again to replace its geometry. Tool quantities apply to the whole cutting job, not to every table copy.
3. All current products use steel. Thickness belongs only to the table; every selected Tool is regenerated from that exact thickness, including locating joints. Tool projects store geometry and quantity but never stock thickness. An unsafe geometry/stock combination is rejected. There is no mismatch mode and no extra stock group. The generator does not choose or verify a steel grade: use one appropriate grade for the physical sheet. The table's sheet dimensions and edge/part gaps override each tool's standalone sheet settings.
4. The most recent verified table-only layout is reused while it matches the current fabrication parameters. If no such layout exists, the same nesting engine first evaluates 48 table-only orders. This **capacity** phase is not exportable. The full table + Tools inventory is then repacked, with the sheet count capped at that table-only layout's count. Table positions may change, but tools cannot cause another sheet to be added. The baseline is transient; reload or changed table geometry computes a fresh one.
5. Export is all-or-nothing for the complete selected job. A partial tool may be visible during search, but no archive can be exported until all table parts and every copy of every selected tool are present. Incomplete search results identify the missing parts. Continue the search, reduce quantities, remove selections, or explicitly change the table's sheet settings. A failed heuristic search is **not** proof that a feasible layout cannot exist.
6. Save/share/import and browser autosave preserve tool IDs, parameters and quantities in table project **schema 3**. Retired schemas, malformed selections and legacy tool grids are rejected rather than silently omitted or migrated. The retired catalog remains unsupported.

The table's **2D Layout** and **3D Assembly** still show the table; **Sheet nesting** shows the combined cut as a 2D cutting plan. The files dialog keeps editable project files, table-only DXFs and sheet-plan DXFs as separate actions so an operator can choose exactly what to send. The estimate includes the full selected cut-job inventory and table batch count; it is not a sheet-fit guarantee.

Mixed exports retain native LINE/ARC/CIRCLE entities; table engraving does not leak onto a tool also named `top`. Before returning a DXF, the server regenerates canonical geometry and revalidates inventory, unique instances, consistent sheet arrays, stock capacity and analytic clearance. It does not merely trust the worker's validity flag. Operator archives contain only DXF files; project JSON, manifests and explanatory text remain outside manufacturing downloads.

## Geometry and search

- **Contact regions:** `clipper2-ts` computes pairwise Minkowski contact paths in explicitly scaled integer coordinates, **1 unit = 0.001 mm**. The floating convenience wrappers are not used.
- **Solid containment:** a raw closed-path Minkowski boundary sweep has a hole when one solid is completely inside another. The forbidden region includes `A − B[0]` and `A[0] − B` as well as the sweep before union/offset. Treating every NFP hole as free material would be unsafe.
- **Feasible translations:** intersect the rectangular sheet's inset placement region with the complement of the translated forbidden regions. Vertices include contacts between contours, other forbidden regions and sheet edges. Bounding-box-only candidates are retained as cheap initial seeds, not the only possible placements.
- **Search:** one continuous search retains its contact cache, elite set and incumbent. Twelve quarter-turn seed orders are followed by eight contour/fine-angle refinement passes and four more quarter-turn contour orders that preserve the proven 24-pass baseline; elite order and per-instance orientation mutations begin on pass 25. Each yielded result reports completed and required work for the seed, contour, fine-angle and elite phases, and automatic convergence checks those counters directly. Elite mutations score each new placement against the sheet-wide occupied bounds rather than only the new part, so they can compact an already populated sheet without replacing a better incumbent. If a part cannot fit the sheet in any quarter-turn orientation, fine angles are available immediately. The objective is lexicographic: valid result, fewer unplaced parts, fewer sheets, larger total clear edge strips, smaller occupied bounding area. The incumbent never worsens under that objective.
- **Bounded work:** contact paths share rotation-covariant caches, capped at 250,000 vertices. Large source pairs are progressively simplified for candidate generation and their offsets enlarged; the temporary pair product is limited to 16,384 vertices. This may miss a tight fit. Coarse candidates are never a safety oracle: acceptance uses original fine outlines, and final validation independently checks native curves.
- **Validation:** original `LINE` / circular `ARC` boundaries provide analytic edge extrema and line–line, line–arc and arc–arc distances. A separately regenerated fine polygon supplies topology and containment checks. Numeric floating-point predicates are not a formal exact-arithmetic proof. Every selected incumbent is revalidated, and export regenerates canonical parts and validates again.
- **Serialization:** DXF entities retain native lines, arcs and circles, rotated and translated from canonical coordinates. Coordinates, radii and angles have three decimal places. The server worker reserves an additional 0.002 mm at edges and between parts for serialization.

The contact search is heuristic and uses a finite set of orientations. It is not globally optimal, and it does not place parts inside internal cutouts, share cutting lines, compensate kerf, choose lead-ins, order cuts or model clamps and thermal distortion. Those remain CAM responsibilities. No manufacturing cost reduction is inferred solely from an area percentage.

## Metrics

**Blank-outline coverage** is computed by analytic curve-area integration, without subtracting holes or slots. It represents sheet area reserved by external silhouettes, not retained metal mass.

**Area lower bound** is the ceiling of the total outside-silhouette area divided by usable sheet area after edge reserves. It ignores spacing and shape constraints. Matching it proves that fewer identical sheets cannot suffice under the external-only model; it does not prove optimal positioning or best offcuts.

**Clear edge strip** is the larger of the fully empty right and top edge strips on a sheet, inset by the edge margin and separated from parts by the part gap. Its bounds conservatively include the search tessellation error. It is not the maximum empty rectangle anywhere on the sheet, and a thin strip is not necessarily useful for a particular machine or future job.

## Reproducible exports

The nesting workspace downloads a one-sheet result directly as DXF. When the result spans several sheets, **All DXF · ZIP** contains only `Sheet_N.dxf` files with nominal cutting and engraving geometry. It never adds project JSON, a layout manifest, README or other explanatory files to an operator archive.

The coordinate origin is the lower-left corner of the sheet. Placements rotate about the source part origin and then translate. The active server job retains exact transforms for validation and DXF generation; they are not exposed as a second operator-facing data format.

## Verification and benchmarks

```sh
npm test
npm run build
npm run bench:nesting -- 96
npm run bench:nesting -- 96 constrained-corner
```

`benchmarks/nesting-baseline.json` contains complete current-schema projects and the measured sheet counts from the pinned baseline commit. The benchmark decodes every fixture through the same strict current project parser used by the product, includes the complete current inventory and validates completeness and clearance. It has no adapter for retired project formats.

A small synthetic U/L interlocking test also improves from two sheets to one; it isolates contour placement from table-specific geometry. Other regression tests cover containment, tangent and sub-chord arc gaps, diagonal-only fit, zero-gap crossing rejection, invalid inputs, deterministic monotone progress, batch counts, stale exports and all native entity transforms at non-quarter-turn angles.

## Library and license

The generator's own code remains MIT licensed. Polygon boolean, offset and Minkowski primitives use [Clipper2's TypeScript port](https://github.com/countertype/clipper2-ts), pinned in the lockfile, under the [Boost Software License 1.0](../public/licenses/clipper2-ts.txt). The browser build distributes its notice at `/licenses/clipper2-ts.txt`. The installed API and [upstream Minkowski documentation](https://www.angusj.com/clipper2/Docs/Units/Clipper/Functions/MinkowskiSum.htm) informed the implementation; this is not a claim to have invented those algorithms.
