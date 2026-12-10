import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import DxfParser from 'dxf-parser'
import { closedContours, createHarness, finiteGeometry } from './harness.mjs'

let close, geometry, model, dxf, native

before(async () => {
  const harness = await createHarness(['/src/geometry.ts', '/src/model.ts', '/src/dxf.ts', '/src/contourGeometry.ts'])
  ;[geometry, model, dxf, native] = harness.modules
  close = harness.close
})
after(async () => close?.())

const configurations = () => [
  { ...model.defaults },
  { ...model.defaults, length: 1450, width: 1150, height: 150, thickness: 6, tabWidth: 35, grid: 'staggered', dogBones: false },
  { ...model.defaults, length: 800, width: 600, height: 100, thickness: 4, tabWidth: 25, ribs: false, skirtHoles: false, engraving: false },
]

test('supported tables produce finite, closed, fabrication-ready parts', () => {
  for (const config of configurations()) {
    const parts = geometry.makeParts(config)
    assert.ok(parts.length >= 3)
    assert.equal(geometry.fabricationError(config, parts), undefined)
    for (const part of parts) {
      assert.ok(part.count > 0)
      assert.ok(part.contours[0]?.length >= 3, `${part.name} has no outer contour`)
      assert.ok(finiteGeometry(part), `${part.name} contains a non-finite value`)
      assert.ok(closedContours(part), `${part.name} contains an open contour`)
      assert.ok(geometry.internalCutsInsideOuter(part, 3), `${part.name} has an unsafe internal cut`)
      for (const hole of part.holes) {
        assert.ok(geometry.pointInContour(hole, part.contours[0]), `${part.name}/${hole.id} is outside`)
        assert.ok(native.nativePointContourDistance(hole, part.contours[0]) >= hole.d / 2 + 3 - 1e-6, `${part.name}/${hole.id} has insufficient edge web`)
      }
    }
  }
})

test('fixture grids preserve the requested datum and physical hole spacing', () => {
  for (const grid of ['square', 'staggered']) {
    const settings = { pitch: 50, margin: 25, grid }
    const points = geometry.fixtureGridPoints(527, 413, settings)
    assert.ok(points.length > 0)
    assert.ok(points.every(point => point.x >= 25 && point.y >= 25 && point.x <= 502 && point.y <= 388))
    assert.ok(points.some(point => point.x === 25 && point.y === 25))
    for (let index = 0; index < points.length; index += 1) for (let other = index + 1; other < points.length; other += 1) {
      assert.ok(Math.hypot(points[index].x - points[other].x, points[index].y - points[other].y) >= 50 / Math.SQRT2 - 1e-7)
    }
  }
})

test('DXF contains the same cuts and holes as fabrication parts', () => {
  const config = { ...model.defaults, length: 1000, width: 700, height: 150, tabWidth: 35, engraving: false, ribAccessHoles: true, ribAccessHoleShape: 'roundedTriangle', ribAccessHoleDiameter: 30 }
  const parser = new DxfParser()
  for (const part of geometry.makeParts(config)) {
    const parsed = parser.parseSync(dxf.dxfForPart(part, config))
    const circles = parsed.entities.filter(entity => entity.type === 'CIRCLE')
    const boundaryEntities = parsed.entities.filter(entity => entity.type === 'LINE' || entity.type === 'ARC')
    assert.equal(circles.length, part.holes.length, `${part.name} hole count diverged in DXF`)
    assert.equal(boundaryEntities.length, part.contours.flat().length, `${part.name} contour count diverged in DXF`)
    assert.doesNotMatch(dxf.dxfForPart(part, config), /NaN|Infinity/)
  }
})

test('unsafe fabrication inputs are rejected before export', () => {
  const badGrid = { ...model.defaults, pitch: 18, holeDiameter: 16 }
  assert.equal(geometry.fabricationError(badGrid)?.code, 'grid-spacing')
  assert.throws(() => dxf.fullDxf(badGrid), error => error?.code === 'grid-spacing')

  const outsideHole = { ...model.defaults, customHoles: [{ id: 'outside', part: 'top', x: model.defaults.length, y: 0, d: 12 }] }
  assert.equal(geometry.fabricationError(outsideHole)?.code, 'custom-hole')
  assert.throws(() => dxf.fullDxf(outsideHole), error => error?.code === 'custom-hole')
})
