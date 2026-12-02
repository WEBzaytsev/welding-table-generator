# Proposal

## Why

Production nesting can report convergence before it reaches elite compaction or fine-angle refinement, leaving measured density improvements unreachable in normal jobs. The product also retains compatibility aliases and recovery branches for historical client state even though no such client or user data exists or will be supported.

## What Changes

- Schedule deterministic quarter-turn seed, contour-contact, fine-angle and elite-compaction work before automatic convergence is allowed.
- Expose completed search-phase work in nesting statistics so convergence depends on work actually performed rather than only on an absolute pass count.
- Preserve progressive validated incumbents, pause/resume, the 60-second compute bound, inventory completeness, native geometry and independent clearance validation.
- **BREAKING** Remove the obsolete whole-project `state` URL input, the `inch` UI-storage alias and internal part-name aliases from serialized project input.
- **BREAKING** Reject invalid persisted table and Tool projects without silently replacing and autosaving defaults; recovery becomes an explicit reset action.
- Return a real not-found response for missing static assets instead of serving `index.html` as a catch-all.
- Remove tests and documentation that imply migration or compatibility with retired client projects.

## Capabilities

### New Capabilities

- `sheet-nesting-search`: Deterministic phase scheduling, progress statistics and convergence requirements for verified sheet nesting.
- `project-state-contract`: Canonical table and Tool project inputs, strict persisted-state handling and explicit recovery.
- `static-asset-serving`: HTTP behavior for the application entry point and missing static resources.

### Modified Capabilities

None. This repository had no OpenSpec capabilities before this change.

## Impact

- Nesting engine and completion policy: `src/nesting.ts`, `src/nestingJob.ts`, worker/result consumers and regression tests.
- Project URL, JSON and browser persistence boundaries: `src/tableProject.ts`, `src/App.tsx`, `src/tools/project.ts`, `src/tools/ToolsWorkspace.tsx` and their tests.
- Static delivery: `server/server.ts` and server tests.
- Operator and engineering documentation for nesting and project files.
- OpenSpec becomes the repository-local source of behavioral change specifications; no new runtime dependency is introduced.
