# sheet-nesting-view Specification

## Purpose

Defines how operators inspect generated sheet layouts as direct, fabrication-oriented cutting plans.

## Requirements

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

### Requirement: Completed layouts are reused for an unchanged project
While a completed server result remains available, the sheet-nesting workspace SHALL reuse it when its canonical project revision matches the current fabrication inputs. It SHALL start a fresh search when those inputs change or the operator explicitly requests recalculation.

#### Scenario: Operator reopens an unchanged completed layout
- **WHEN** the operator leaves and reopens sheet nesting without changing fabrication inputs and the completed result remains available
- **THEN** the workspace displays that completed result without starting another search

#### Scenario: Fabrication inputs change
- **WHEN** any canonical table, Tool, sheet, clearance or batch input changes after a completed result
- **THEN** the workspace starts a search for the new project revision instead of reusing the old result

#### Scenario: Operator requests recalculation
- **WHEN** the operator selects **Recalculate** for an unchanged completed result
- **THEN** the workspace discards that retained result and starts a fresh search

#### Scenario: Operator leaves an unfinished search
- **WHEN** the operator leaves sheet nesting before the search completes
- **THEN** the unfinished job is discarded rather than retained as a reusable final result

### Requirement: Fabrication export follows the verified sheet layout
The project interface SHALL direct fabrication export through sheet nesting, and downloadable DXF sheets SHALL remain unavailable until the current table-and-Tool inventory has a completed valid layout.

#### Scenario: Operator opens fabrication from the project dialog
- **WHEN** the operator selects **Open nesting** for a valid table project
- **THEN** the application opens the sheet-nesting workspace for that same project revision

#### Scenario: Layout is not yet verified
- **WHEN** the current nesting job is incomplete or invalid
- **THEN** the application does not offer a stale or independently generated sheet DXF as the current layout export
