# sheet-nesting-view Specification

## Purpose

Defines how operators inspect generated sheet layouts as direct, fabrication-oriented cutting plans.

## Requirements

### Requirement: Sheet layouts use only the 2D cutting plan
The sheet-nesting workspace SHALL present each selected sheet through the interactive 2D cutting plan and SHALL NOT offer a sheet-specific 3D mode.

#### Scenario: Verified layout is available
- **WHEN** the worker returns a verified layout for the selected sheet
- **THEN** the workspace displays its contours, holes, engraving and remaining edge strip in the interactive 2D cutting plan

#### Scenario: Operator inspects another sheet
- **WHEN** the operator selects a different sheet from a multi-sheet result
- **THEN** the same 2D cutting-plan surface updates to that sheet without a 2D/3D mode selector
