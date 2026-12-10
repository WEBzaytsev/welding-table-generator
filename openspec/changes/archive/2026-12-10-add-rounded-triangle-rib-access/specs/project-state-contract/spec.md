# Spec Delta

## MODIFIED Requirements

### Requirement: Retired schemas remain unsupported
Table and Tool parsers SHALL reject missing, retired or future schema versions without migration, omission or coercion, and the current table schema SHALL preserve the selected rib-access-hole shape as fabrication data.

#### Scenario: Retired project version
- **WHEN** a table or Tool project uses a version other than the current version for its type
- **THEN** parsing fails with an unsupported-version error and no fabrication output is produced

#### Scenario: Current table project with rib access holes
- **WHEN** a current table project is saved with round or rounded-triangle rib access holes
- **THEN** loading that project restores the selected shape and reproduces the same fabrication geometry
