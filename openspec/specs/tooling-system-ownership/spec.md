# tooling-system-ownership Specification

## Purpose

Defines one editable tooling system for the table and every generated tool while retaining tool-specific fabrication controls.

## Requirements

### Requirement: Shared tooling-system owner
The current table configuration SHALL be the canonical source of every tooling-system value applicable to a tool preview, saved table cut job and fabrication export.

#### Scenario: Open any tool
- **WHEN** a user opens any supported tool from a table project
- **THEN** every applicable hole, grid and pitch-dependent feature uses the current table tooling system
- **AND** changing that system invalidates the previous tool geometry and layout key

#### Scenario: Change the system from the tool workspace
- **WHEN** a user selects D16, D28 or a custom tooling system while configuring a tool
- **THEN** the same table tooling system changes immediately
- **AND** the current tool regenerates from the changed values without requiring a return to the table workspace

### Requirement: Compact tool controls
The tool workspace SHALL show body dimensions first, the shared tooling system once, and retain only the selected tool's additional fabrication parameters in one collapsed section.

#### Scenario: Configure a standalone tool
- **WHEN** a user needs to prepare only a tool for cutting
- **THEN** the user can edit the shared tooling-system values and every retained tool-specific parameter in the tool workspace
- **AND** duplicated per-tool tooling-system fields are not shown

#### Scenario: Incompatible combination
- **WHEN** the selected tooling system does not fit the tool's body dimensions or material webs
- **THEN** fabrication validation rejects the combination and export remains unavailable