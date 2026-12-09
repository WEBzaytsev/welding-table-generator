import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { createServer } from 'vite'

let server, view
before(async () => {
  server = await createServer({ appType: 'custom', logLevel: 'silent', server: { middlewareMode: true } })
  view = await server.ssrLoadModule('/src/sheetView.ts')
})
after(async () => { await server?.close() })

test('multi-sheet view places every physical sheet once without overlap', () => {
  const sheet = { width: 3000, height: 1500 }
  const two = view.layoutSheetViews(2, sheet)
  assert.equal(two.positions.length, 2)
  assert.deepEqual(two.positions, [{ index: 0, x: 0, y: 0 }, { index: 1, x: 0, y: 1620 }])
  assert.ok(Math.abs(two.label.fontSize - 52.5) < 1e-9)
  assert.ok(Math.abs(two.label.offset - 26.25) < 1e-9)
  assert.ok(Math.abs(two.label.band - 89.25) < 1e-9)
  assert.deepEqual(two.bounds, { width: 3000, height: 3209.25 })

  const four = view.layoutSheetViews(4, sheet)
  assert.equal(four.columns, 2)
  assert.deepEqual(four.bounds, { width: 6120, height: 3209.25 })
  for (const position of four.positions) {
    assert.ok(position.x >= 0 && position.y >= 0)
    assert.ok(position.x + sheet.width <= four.bounds.width)
    assert.ok(position.y + sheet.height <= four.bounds.height)
  }
  for (let index = 0; index < four.positions.length; index += 1) for (let other = index + 1; other < four.positions.length; other += 1) {
    const a = four.positions[index], b = four.positions[other]
    assert.ok(a.x + sheet.width <= b.x || b.x + sheet.width <= a.x || a.y + sheet.height <= b.y || b.y + sheet.height <= a.y)
  }
})

test('sheet labels have a reserved band above the stock instead of covering parts', () => {
  const sheet = { width: 100, height: 100 }
  const layout = view.layoutSheetViews(2, sheet)
  assert.deepEqual(layout.label, { fontSize: 14, offset: 10, band: 26.8 })
  assert.equal(layout.gap, 36.8)
  assert.deepEqual(layout.positions, [{ index: 0, x: 0, y: 0 }, { index: 1, x: 136.8, y: 0 }])
  assert.equal(layout.bounds.height, 126.8)
})

test('fit summary distinguishes one configured sheet from a multi-sheet result', () => {
  assert.equal(view.nestingFitSummary(1, 1, '3000 × 1500 мм'), 'Все 1 деталь помещаются на один лист 3000 × 1500 мм.')
  assert.equal(view.nestingFitSummary(2, 52, '3000 × 1500 мм'), 'На один лист 3000 × 1500 мм не помещается. Нужно 2 листа. Всего 52 детали.')
  assert.equal(view.sheetCountLabel(5), '5 листов')
  assert.equal(view.partCountLabel(11), '11 деталей')
})

test('nesting progress reflects completed convergence work and reserves 100 percent for completion', () => {
  const phases = {
    seed: { completed: 12, required: 12 }, contour: { completed: 8, required: 8 },
    fineAngle: { completed: 4, required: 8 }, elite: { completed: 0, required: 8 },
  }
  assert.equal(view.nestingProgressPercent(false), 0)
  assert.equal(view.nestingProgressPercent(false, phases), 67)
  assert.equal(view.nestingProgressPercent(false, Object.fromEntries(Object.entries(phases).map(([name, phase]) => [name, { ...phase, completed: phase.required + 20 }]))), 99)
  assert.equal(view.nestingProgressPercent(true, phases), 100)
})
