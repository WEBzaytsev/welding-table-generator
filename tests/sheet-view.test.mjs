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
  assert.deepEqual(two.bounds, { width: 3000, height: 3120 })

  const four = view.layoutSheetViews(4, sheet)
  assert.equal(four.columns, 2)
  assert.deepEqual(four.bounds, { width: 6120, height: 3120 })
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

test('fit summary distinguishes one configured sheet from a multi-sheet result', () => {
  assert.equal(view.nestingFitSummary(1, 1, '3000 × 1500 мм'), 'Все 1 деталь помещаются на один лист 3000 × 1500 мм.')
  assert.equal(view.nestingFitSummary(2, 52, '3000 × 1500 мм'), 'На один лист 3000 × 1500 мм не помещается. Нужно 2 листа. Всего 52 детали.')
  assert.equal(view.sheetCountLabel(5), '5 листов')
  assert.equal(view.partCountLabel(11), '11 деталей')
})
