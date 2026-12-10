# detachable-leg-geometry Specification

## Purpose

Defines safe fabrication and assembly geometry for removable square-tube legs joined to the table through separate bolted mounting plates.

## Requirements

### Requirement: Separate detachable-leg interfaces
The system SHALL model each removable leg as a square tube welded to a lower mounting plate that bolts through a shared hole pattern to a separate upper corner plate fixed to the table frame.

#### Scenario: Tube and plates occupy separate assembly layers
- **WHEN** corner-plate leg mounting is enabled
- **THEN** the generated assembly places the tube on the lower mounting plate
- **AND** the upper and lower plates retain the same bolt-hole pattern
- **AND** upper-plate notches and support-jumper cuts do not consume the tube's planar clearance envelope

### Requirement: True tube-to-hole clearance
The system SHALL validate every circular hole against the actual square tube footprint on the lower mounting plate, preserving at least the fabrication web required by the leg-plate design.

#### Scenario: Eighty millimetre tube on a 100 millimetre bolt square
- **WHEN** a centred 80 mm square tube is used with four 16 mm holes on a 100 mm square pattern and a 150 mm lower plate
- **THEN** the configuration is accepted when the corner-to-circle clearance satisfies the required fabrication web
- **AND** it is not rejected by a one-axis bounding-box approximation

#### Scenario: Tube covers a bolt hole
- **WHEN** the actual square tube footprint intersects a bolt hole or leaves less than the required fabrication web
- **THEN** fabrication preview and export remain blocked

#### Scenario: Custom lower-plate hole intersects the welded tube
- **WHEN** a custom hole on the lower mounting plate intersects the square tube footprint or its required fabrication web
- **THEN** fabrication preview and export remain blocked

### Requirement: Conflict-free upper support jumper
The system SHALL place the upper support-jumper slot and matching jumper independently from the lower tube footprint while preserving every bolt hole and required material web.

#### Scenario: Preferred jumper position remains safe
- **WHEN** the existing preferred jumper position clears all upper-plate holes and boundaries
- **THEN** the existing slot and assembly position remain unchanged

#### Scenario: Preferred jumper position conflicts with a bolt hole
- **WHEN** the existing preferred jumper position would collide with a bolt hole
- **THEN** the system selects the closest safe supported position instead of moving the jumper to the plate centre
- **AND** the slot preserves every upper-plate bolt hole and required material web
- **AND** 2D parts, 3D assembly, nesting, and DXF exports use that same position

#### Scenario: Nearby tabletop fixture hole can remain open
- **WHEN** the support jumper can move along its supported diagonal to clear both the corner-plate interface and tabletop fixture holes
- **THEN** the system uses the position nearest to the preferred inner-corner position that does not overlap a tabletop fixture bore
- **AND** the standard 150 mm plate, 80 mm tube, 100 mm bolt square, and D16/50 square grid retain an open fixture hole above the jumper

#### Scenario: No safe jumper position exists
- **WHEN** no supported jumper position can preserve the required webs and plate boundaries
- **THEN** fabrication preview and export remain blocked
