import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import DxfParser from 'dxf-parser'
import { createHarness, rectanglePart } from './harness.mjs'

let close, nesting, dxf, cutJob, fabrication, geometry, model, tools
before(async () => {
  const harness = await createHarness(['/src/nesting.ts', '/src/dxf.ts', '/src/tableCutJob.ts', '/src/fabricationLayout.ts', '/src/geometry.ts', '/src/model.ts', '/src/tools/project.ts'])
  ;[nesting, dxf, cutJob, fabrication, geometry, model, tools] = harness.modules
  close = harness.close
})
after(async () => close?.())

test('nesting places the complete inventory without mutating fabrication geometry', () => {
  const part = rectanglePart('coupon', 70, 40, 4)
  const source = structuredClone(part)
  const options = { sheet: { width: 180, height: 120 }, edgeClearance: 5, partClearance: 5, rotations: [0, 90], maxSheets: 2, attempts: 2 }
  const result = nesting.nestParts([part], options)
  assert.equal(result.unplaced.length, 0)
  assert.equal(result.placements.length, part.count)
  assert.equal(result.validation.valid, true)
  assert.deepEqual(nesting.validateNesting(result.placements, options), result.validation)
  assert.deepEqual(part, source)
  assert.ok(result.placements.every(placement => options.rotations.includes(placement.rotation)))
})

test('production metadata is calculated from the exact table and tool nesting inventory', () => {
  const base = { ...model.defaults, nestingCopies: 2 }
  const tool = tools.projectAtTable({ ...tools.defaultToolProject, copies: 2 }, base)
  const config = { ...base, nestingTools: [{ id: 'fixture', project: tool }] }
  const parts = geometry.makeParts(config)
  const inventory = cutJob.tableCutInventory(config, parts)
  const summary = cutJob.tableFabricationSummary(config, parts)
  const expected = fabrication.fabricationEstimate(inventory.parts, { length: config.sheetLength, width: config.sheetWidth })

  assert.equal(summary.kg, expected.kg)
  assert.equal(summary.cut, expected.cut)
  assert.equal(summary.holes, expected.holes)
  assert.equal(summary.fit, expected.fit)
  assert.ok(summary.engraving >= 0)
  assert.ok(inventory.parts.some(part => part.name.startsWith('tool:fixture:')))
  assert.equal(inventory.tableParts.find(part => part.name === 'top').count, parts.find(part => part.name === 'top').count * config.nestingCopies)
})

test('independent validation rejects overlap, edge violations, and invalid transforms', () => {
  const part = rectanglePart('coupon', 60, 40)
  const options = { sheet: { width: 200, height: 120 }, edgeClearance: 10, partClearance: 5, rotations: [0], maxSheets: 1 }
  const place = (instance, x, y) => ({ part, instance, sheet: 0, rotation: 0, translation: { x, y } })
  assert.equal(nesting.validateNesting([place(0, 50, 50), place(1, 150, 50)], options).valid, true)
  assert.equal(nesting.validateNesting([place(0, 70, 50), place(1, 100, 50)], options).valid, false)
  assert.equal(nesting.validateNesting([place(0, 20, 50)], options).valid, false)
  assert.equal(nesting.validateNesting([place(0, Number.NaN, 50)], options).valid, false)
})

test('nested DXF applies the exact rigid transform to outlines and holes', () => {
  const part = { ...rectanglePart('coupon', 60, 40), holes: [{ id: 'centre', kind: 'custom', x: 10, y: -5, d: 12 }] }
  const placement = { part, instance: 0, sheet: 0, rotation: 90, translation: { x: 100, y: 80 } }
  const expected = nesting.transformNestingPoint(part.holes[0], placement)
  const parsed = new DxfParser().parseSync(dxf.nativeDxfForNestedSheet([placement]))
  const hole = parsed.entities.find(entity => entity.type === 'CIRCLE')
  assert.ok(hole)
  assert.equal(hole.center.x, expected.x)
  assert.equal(hole.center.y, expected.y)
  assert.equal(hole.radius, part.holes[0].d / 2)
  assert.equal(parsed.entities.filter(entity => entity.type === 'LINE').length, part.contours[0].length)
})
