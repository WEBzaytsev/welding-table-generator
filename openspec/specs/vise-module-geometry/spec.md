# vise-module-geometry Specification

## Purpose

Defines safe fabrication geometry for full-size and compact vise modules while preserving their table-mounting and vise-mounting functions.

## Requirements

### Requirement: Compact vise modules
The system SHALL generate valid vise-module fabrication geometry for square modules from 150 mm through 600 mm, including 150 mm and 160 mm sizes.

#### Scenario: 150 mm compact module
- **WHEN** the user sets the vise module to 150 × 150 mm with the standard D16 table grid
- **THEN** the system generates all five plates, eight radial vise slots, and a valid centre hole without a fabrication error
- **AND** the table-facing mounting wall contains two rows of three grid holes

#### Scenario: 160 mm compact module
- **WHEN** the user sets the vise module to 160 × 160 mm with the standard D16 table grid
- **THEN** the system generates valid fabrication geometry and allows the module to be added to the cut job

### Requirement: Size-dependent top-hole pattern
The system SHALL preserve safe material webs by using a compact top-hole pattern when either top-plate dimension is below 200 mm and the existing full top-hole pattern when both dimensions are at least 200 mm.

#### Scenario: Compact top plate
- **WHEN** either vise-module top-plate dimension is below 200 mm
- **THEN** the top plate retains the centre hole and eight radial slots
- **AND** it does not generate peripheral table-grid holes that collide with those slots

#### Scenario: Full-size top plate
- **WHEN** both vise-module top-plate dimensions are at least 200 mm
- **THEN** the existing centre hole and eight peripheral holes remain present
