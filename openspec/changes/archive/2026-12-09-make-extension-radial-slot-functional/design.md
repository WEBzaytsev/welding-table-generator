# Design

## Context

The mounting end already has one Ø16 pivot hole and one Ø16 curved slot, but the pivot is vertically offset and the slot radius is derived from plate clearances rather than the D16 grid pitch. Canonical contours already feed 2D, 3D, DXF and nesting.

## Goals / Non-Goals

**Goals:**
- Make the existing pivot-and-slot pair accept two pins 50 mm apart through the existing angular sweep.
- Preserve the current part topology and supported size/stock matrix.

**Non-Goals:**
- Add angle markings, indexing holes or a new user setting.
- Change the four straight slots or certify a particular purchased fastener.

## Decisions

- Place the pivot at the geometric centre of the mounting face. This preserves the intended symmetric mechanism and maximizes edge room; shifting it onto the face’s ordinary grid would make the mechanism asymmetric without improving the two-pin interface.
- Fix the slot centreline radius at 50 mm, equal to the D16 pitch. A size-derived radius cannot mate with a standard pair of grid holes.
- Retain the 200–340° sweep, yielding continuous ±70° adjustment from the downward position. No additional angle parameter is needed.
- Advance the saved extension schema to version 6 because the cut geometry changes while public dimensions remain identical.

## Risks / Trade-offs

- [Nominal Ø16 provides no process clearance by itself] → keep the canonical dimensions exact and leave kerf/fit allowance to the selected manufacturing process and hardware.
- [A wider fixed arc could collide at supported boundaries] → run the unchanged production validator over the full 96-case size/stock matrix.

## Migration Plan

Publish geometry and version changes together. Existing version 5 projects remain recoverable as original files but are rejected for fabrication; resetting the extension creates a version 6 project. Rollback restores the version 5 decoder and geometry.
