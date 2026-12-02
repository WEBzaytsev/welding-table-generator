# Tasks

## 1. Phase-aware nesting search

- [x] 1.1 Replace the separate 48-pass quarter-turn wrapper with one continuous deterministic phase schedule; verify focused tests observe quarter-turn seeds, pre-convergence fine-angle passes and eight completed elite passes by pass 32.
- [x] 1.2 Add completed/required phase counters to every nesting result and gate automatic convergence on them; verify quarter-turn-only and all-angle completion tests cover their different fine-angle targets.
- [x] 1.3 Preserve monotone validated incumbents, pause/resume and timeout behavior; verify existing nesting, worker and export regression tests pass unchanged except for intentional phase assertions.
- [x] 1.4 Update `docs/sheet-nesting.md` to describe the phase contract and verify its benchmark commands remain valid.

## 2. Canonical project state

- [x] 2.1 Remove `state`, `inch` and serialized internal part-name aliases; verify current JSON/query round trips pass and focused tests reject every removed alias.
- [x] 2.2 Parse persisted Tool projects through the strict current codec and block table/Tool autosave after rejected persisted state; verify browser-facing tests preserve rejected storage until explicit reset.
- [x] 2.3 Add explicit reset actions for rejected table and Tool storage without adding migration behavior; verify reset replaces only the rejected key with a current valid project.
- [x] 2.4 Remove obsolete-version recovery tests and stale migration/recovery documentation while retaining current invalid-configuration reset coverage; verify project codec and Tool tests pass.

## 3. Strict static delivery

- [x] 3.1 Return 404 for missing static paths while serving `/` and existing files normally; verify server integration tests cover root, HEAD, assets and missing paths.

## 4. Integration and delivery

- [x] 4.1 Run `openspec validate improve-nesting-phases-remove-client-fallbacks --strict`, the focused test files, `npm test`, `npm run build` and `git diff --check`; all must pass.
- [x] 4.2 Benchmark representative current-schema jobs against the pre-change engine and verify complete valid layouts, no sheet-count regression and recorded objective/runtime deltas.
- [x] 4.3 Review the exact staged diff, commit and push to `main`, then verify the remote SHA, CI/deployment result, production revision, health endpoint and missing-static-path 404.

## Workflow follow-up

- Archive the OpenSpec change after the deployed behavior is reviewed and accepted.
- Verify the archived capabilities with strict OpenSpec validation.
