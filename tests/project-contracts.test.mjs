import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { createHarness } from './harness.mjs'

let close, tableProject, model, toolProject
before(async () => {
  const harness = await createHarness(['/src/tableProject.ts', '/src/model.ts', '/src/tools/project.ts'])
  ;[tableProject, model, toolProject] = harness.modules
  close = harness.close
})
after(async () => close?.())

test('current table projects round-trip without silently changing fabrication settings', () => {
  const source = {
    ...model.defaults,
    length: 1375,
    width: 925,
    grid: 'staggered',
    ribAccessHoles: true,
    ribAccessHoleShape: 'roundedTriangle',
    ribAccessHoleDiameter: 50,
    nameMarking: true,
  }
  const encoded = model.projectConfig(source)
  const loaded = tableProject.parseTableProject(JSON.stringify(encoded)).config
  assert.deepEqual(model.projectConfig(loaded), encoded)
})

test('table project parsing rejects unknown, missing, malformed, and unsupported input', () => {
  const valid = model.projectConfig(model.defaults)
  const cases = [
    [{ ...valid, futureSetting: true }, 'unknown-field'],
    [Object.fromEntries(Object.entries(valid).filter(([key]) => key !== 'length')), 'missing-field'],
    [{ ...valid, schemaVersion: model.tableProjectVersion + 1 }, 'unsupported-version'],
    [{ ...valid, schemaVersion: 5 }, 'unsupported-version'],
    [{ ...valid, schemaVersion: 4 }, 'unsupported-version'],
    [{ ...valid, length: '2000' }, 'invalid-field'],
    [{ ...valid, ribAccessHoleShape: 'hexagon' }, 'invalid-field'],
  ]
  assert.throws(() => tableProject.parseTableProject('{'), error => error?.code === 'invalid-json')
  for (const [value, code] of cases) assert.throws(
    () => tableProject.parseTableProject(JSON.stringify(value)),
    error => error?.code === code,
  )
})

test('all tool schemas are strict and preserve their current projects', () => {
  for (const id of toolProject.toolIds) {
    const source = toolProject.toolDefaults[id]
    assert.deepEqual(toolProject.parseToolProject(toolProject.projectJson(source)), source)
    assert.throws(
      () => toolProject.parseToolProject(JSON.stringify({ ...source, unknown: true })),
      error => error?.code === 'invalid-field',
    )
    assert.throws(
      () => toolProject.parseToolProject(JSON.stringify({ ...source, version: 999 })),
      error => error?.code === 'unsupported-version',
    )
    assert.throws(
      () => toolProject.parseToolProject(JSON.stringify({ ...source, copies: 0 })),
      error => error?.code === 'invalid-field',
    )
  }
})

test('table-owned stock and tooling override tool snapshots consistently', () => {
  const table = { ...model.defaults, holeDiameter: 18, pitch: 50, margin: 25, grid: 'square' }
  for (const id of toolProject.toolIds) {
    const resolved = toolProject.projectAtTable(toolProject.toolDefaults[id], table)
    if ('holeDiameter' in resolved.size) assert.equal(resolved.size.holeDiameter, table.holeDiameter)
    if ('holePitch' in resolved.size) assert.equal(resolved.size.holePitch, table.pitch)
    if ('holeInset' in resolved.size) assert.equal(resolved.size.holeInset, table.margin)
    if ('grid' in resolved.size) assert.equal(resolved.size.grid, table.grid)
  }
})
