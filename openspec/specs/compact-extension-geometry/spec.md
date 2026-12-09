# compact-extension-geometry Specification

## Purpose

Defines compact table-extension geometry that users control through functional dimensions while the generator owns safe construction details.

## Requirements

### Requirement: Functional compact-extension controls
The system SHALL expose compact-extension body dimensions and use the shared table tooling system without exposing internal rib, window or joint-construction parameters.

#### Scenario: Configure a compact extension
- **WHEN** a user opens the compact-extension parameters
- **THEN** the interface shows length, width, height and the shared tooling-system editor
- **AND** it does not show free-end depth, taper length, window inset, window radius, joint width or joint clearance

### Requirement: Automatic internal geometry
The system SHALL derive a safe central-rib and joint profile from the compact-extension body dimensions and inherited table stock.

#### Scenario: Four-hundred millimetre extension
- **WHEN** the user sets a D16 compact extension to 400 × 100 × 100 mm on supported table stock
- **THEN** the generator produces all three plates and five valid rib windows
- **AND** the project can be added to the cut job without manual geometry tuning

#### Scenario: Supported body-size matrix
- **WHEN** supported length, width, height and stock values provide a compatible fixture-grid corridor
- **THEN** the generator selects the strongest compatible window web and validates every resulting contour and hole

### Requirement: Legacy compact-project migration
The system SHALL read compact-extension version 2 projects, retain their body, grid, sheet and quantity settings, and replace retired construction fields with generated geometry.

#### Scenario: Open a version 2 project
- **WHEN** a saved version 2 compact-extension project contains the former rib and joint fields
- **THEN** it loads as the current compact-extension version without those fields
- **AND** subsequent serialization uses only the current schema
