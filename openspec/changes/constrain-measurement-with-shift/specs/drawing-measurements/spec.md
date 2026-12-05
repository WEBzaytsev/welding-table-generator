# drawing-measurements Specification

## Purpose

Defines reliable interactive distance measurements in the 2D drawing viewport.

## ADDED Requirements

### Requirement: Shift constrains a measurement to a level axis

While the ruler has one fixed endpoint, holding Shift SHALL constrain the active endpoint to either the exact horizontal or exact vertical axis through the fixed endpoint. The viewport SHALL select the axis whose pointer displacement is dominant and SHALL apply the constraint to both preview and committed geometry.

#### Scenario: Create a horizontal measurement

- **WHEN** an operator chooses point A, moves point B with a greater horizontal than vertical displacement and holds Shift
- **THEN** the preview and saved measurement have exactly equal Y coordinates

#### Scenario: Create a vertical measurement

- **WHEN** an operator chooses point A, moves point B with a greater vertical than horizontal displacement and holds Shift
- **THEN** the preview and saved measurement have exactly equal X coordinates

#### Scenario: Measure without Shift

- **WHEN** an operator chooses or moves point B without holding Shift
- **THEN** the endpoint remains at the existing free or geometry-snapped position

#### Scenario: Edit either endpoint

- **WHEN** an operator edits endpoint A or B while holding Shift
- **THEN** the edited endpoint is constrained horizontally or vertically relative to the opposite fixed endpoint
