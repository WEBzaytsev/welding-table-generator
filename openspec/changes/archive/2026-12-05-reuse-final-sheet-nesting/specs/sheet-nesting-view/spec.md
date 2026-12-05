# Spec Delta

## ADDED Requirements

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
