# Sheet nesting search specification

## Purpose

Defines the deterministic search phases and completion conditions that produce progressively verified, fabrication-safe sheet layouts.

## ADDED Requirements

### Requirement: Useful search phases precede convergence
The search SHALL complete its required seed, contour-contact, fine-angle and elite-compaction work before it reports automatic convergence.

#### Scenario: Complete lower-bound layout found during seed search
- **WHEN** a valid complete layout reaches the sheet-count lower bound during the seed phase
- **THEN** the search continues until every phase required by the configured orientations has completed its minimum work

#### Scenario: Quarter-turn-only configuration
- **WHEN** the configured orientations contain no non-quarter angle
- **THEN** fine-angle work has a zero target and does not prevent convergence

### Requirement: Search phases are reported explicitly
Every progressive result SHALL report completed and required work for each convergence-relevant phase.

#### Scenario: Progressive result is consumed
- **WHEN** the engine yields a verified incumbent
- **THEN** its statistics identify completed and required seed, contour-contact, fine-angle and elite-compaction passes

### Requirement: Fine angles enter the normal search schedule
If non-quarter orientations are configured, the search SHALL evaluate them during the pre-convergence refinement schedule instead of deferring them until after a separate long quarter-turn search.

#### Scenario: Part fits at quarter turns
- **WHEN** a part can fit the sheet at a quarter turn and non-quarter orientations are configured
- **THEN** deterministic fine-angle variants are evaluated after the seed phase and before convergence is permitted

#### Scenario: Part requires a non-quarter angle
- **WHEN** no configured quarter-turn orientation can fit a part on an empty sheet
- **THEN** the search evaluates its configured non-quarter orientations without waiting for the seed phase to finish

### Requirement: Elite compaction is convergence-relevant
The search SHALL perform a bounded minimum number of deterministic elite mutations using the sheet-wide occupied extent before convergence is permitted.

#### Scenario: Earlier incumbent remains better
- **WHEN** an elite mutation fails to improve the objective
- **THEN** the engine retains the earlier verified incumbent and still records completion of the elite pass

### Requirement: Safety and bounded-anytime behavior remain invariant
Phase scheduling SHALL NOT weaken geometry validation, inventory completeness, deterministic progress, pause/resume boundaries, configured work limits or native DXF geometry.

#### Scenario: Compute time expires before phase completion
- **WHEN** the worker reaches the 60-second compute limit before all search phases complete
- **THEN** it stops with the best already verified incumbent and the finish reason is the time limit rather than convergence

#### Scenario: Search is paused
- **WHEN** pause is requested between yielded passes
- **THEN** the current verified incumbent and phase progress can be resumed without changing the deterministic result sequence
