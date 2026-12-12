# project-state-contract Specification

## Purpose

Defines the single canonical table and Tool project formats and prevents hidden compatibility or destructive recovery at product input boundaries.

## Requirements

### Requirement: Project URLs use only the current field contract
The application SHALL accept table project data from canonical query fields only and SHALL reject unknown whole-project or legacy query encodings.

#### Scenario: Canonical shared URL
- **WHEN** a URL contains one complete current table project encoded as canonical query fields
- **THEN** the application loads the exact validated fabrication configuration

#### Scenario: Obsolete state parameter
- **WHEN** a URL contains the obsolete `state` whole-project parameter
- **THEN** the application rejects it as an unknown project field and does not interpret its contents

### Requirement: Serialized part names are canonical
Project JSON SHALL accept only the external part names emitted by the current serializer; internal runtime names SHALL NOT be accepted as aliases.

#### Scenario: Current external part name
- **WHEN** a current project identifies a custom or removed hole with a canonical external part name
- **THEN** the parser maps it to the corresponding runtime part

#### Scenario: Internal part name in project JSON
- **WHEN** project JSON identifies a part with an internal runtime name that differs from its external name
- **THEN** the parser rejects the project as invalid

### Requirement: UI preferences use current values only
Stored UI preferences SHALL recognize only values written by the current application.

#### Scenario: Current imperial display value
- **WHEN** the stored unit preference is `in`
- **THEN** the application uses inch display

#### Scenario: Obsolete imperial alias
- **WHEN** the stored unit preference is `inch`
- **THEN** the application does not treat it as a valid saved preference

### Requirement: Invalid persisted projects are not silently replaced
When persisted table or Tool project data is invalid, the application SHALL preserve the rejected value, prevent automatic overwrite and require an explicit reset before saving a clean initial project in its place.

#### Scenario: Invalid saved table project
- **WHEN** startup finds invalid table project data in browser storage
- **THEN** the editor shows a recoverable error, does not overwrite that storage entry and offers an explicit reset to current defaults

#### Scenario: Invalid saved Tool project
- **WHEN** the Tool workspace finds invalid project data in browser storage
- **THEN** it shows a recoverable error, does not overwrite that storage entry and offers an explicit reset to the current Tool defaults

#### Scenario: Explicit reset
- **WHEN** the operator confirms reset after an invalid persisted project is detected
- **THEN** the application replaces only that rejected storage entry with a valid current default project

### Requirement: Retired schemas remain unsupported
Table and Tool parsers SHALL reject missing, retired or future schema versions without migration, omission or coercion, and the current table schema SHALL preserve the selected rib-access-hole shape as fabrication data.

#### Scenario: Retired project version
- **WHEN** a table or Tool project uses a version other than the current version for its type
- **THEN** parsing fails with an unsupported-version error and no fabrication output is produced

#### Scenario: Current table project with rib access holes
- **WHEN** a current table project is saved with round or rounded-triangle rib access holes
- **THEN** loading that project restores the selected shape and reproduces the same fabrication geometry

### Requirement: Operators can move current projects between sessions
The table and Tool workspaces SHALL let the operator open and save the current canonical project format and share a URL that contains the same validated fabrication inputs.

#### Scenario: Save and reopen a project
- **WHEN** the operator saves a current project and opens that file again
- **THEN** the application restores the same fabrication inputs without a compatibility conversion

#### Scenario: Share the current project
- **WHEN** the operator selects **Share**
- **THEN** the application uses the platform share service when available or copies a canonical project URL
- **AND** opening that URL restores the shared workspace and view

### Requirement: Production metadata uses the nesting inventory
Displayed mass, cutting length, hole count and engraving length SHALL be calculated from the same canonical table-and-Tool inventory supplied to sheet nesting, including configured quantities.

#### Scenario: Batch or Tool quantity changes
- **WHEN** the operator changes the number of tables or included Tool copies
- **THEN** the displayed production metadata updates from the revised nesting inventory
- **AND** no independent UI-only quantity calculation is used
