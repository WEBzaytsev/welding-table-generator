# Spec Delta

## MODIFIED Requirements

### Requirement: Sheet layouts use only the 2D cutting plan
The sheet-nesting workspace SHALL present every generated sheet together in one interactive 2D cutting plan and SHALL NOT offer a sheet selector or a sheet-specific 3D mode.

#### Scenario: Verified layout is available
- **WHEN** the worker returns a verified layout that uses one configured sheet
- **THEN** the workspace displays its contours, holes, engraving and remaining edge strip in the interactive 2D cutting plan
- **AND** states that all parts fit on one sheet of the configured dimensions

#### Scenario: Operator inspects another sheet
- **WHEN** the worker returns a verified layout that uses more than one configured sheet
- **THEN** the workspace displays all generated sheets together in the same interactive 2D cutting plan without a sheet selector
- **AND** states that one configured sheet is insufficient and identifies the total number of sheets required
