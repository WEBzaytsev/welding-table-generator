# wedge-extension-geometry Specification

## Purpose

Defines the wedge extension’s functional rotating interface, validated fabrication geometry and saved-project compatibility boundary.

## Requirements

### Requirement: Functional D16/50 rotating interface
The wedge extension SHALL provide a centred Ø16 pivot and an Ø16 radial slot whose centreline is 50 mm from that pivot.

#### Scenario: Rotate a two-pin module
- **WHEN** a module uses one Ø16 pin at the pivot and a second Ø16 pin 50 mm away
- **THEN** the second pin fits completely inside the radial slot throughout the supported adjustment range

#### Scenario: Use the zero position
- **WHEN** the module is in the downward zero position
- **THEN** the second pin is centred on the radial slot at 270°

### Requirement: Continuous angular range
The rotating interface SHALL retain a continuous adjustment range of 200–340° around the pivot, equivalent to ±70° from the downward zero position.

#### Scenario: Adjust within the range
- **WHEN** the module is rotated to any angle within the supported range
- **THEN** both pin centres remain on the canonical pivot-and-slot interface

### Requirement: Canonical fabrication output
The same pivot and radial-slot geometry SHALL drive the extension’s 2D view, extruded 3D assembly, native DXF and nesting inventory, and SHALL pass the production contour and web validation for every accepted extension size and stock thickness.

#### Scenario: Export an accepted extension
- **WHEN** a supported extension project is prepared for fabrication
- **THEN** every output contains the centred pivot and the native-arc 50 mm-radius slot without a substitute outline

### Requirement: Fabrication-semantic project version
Wedge-extension projects SHALL use version 6 for the functional rotating interface and SHALL reject earlier versions rather than silently regenerating different cuts from the same saved dimensions.

#### Scenario: Open a version 5 extension project
- **WHEN** a saved wedge-extension project declares version 5
- **THEN** the project is rejected as unsupported
