import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { createHarness } from './harness.mjs'

let close, geometry, model, assembly, native
before(async () => {
  const harness = await createHarness(['/src/geometry.ts', '/src/model.ts', '/src/tableAssembly.ts', '/src/contourGeometry.ts'])
  ;[geometry, model, assembly, native] = harness.modules
  close = harness.close
})
after(async () => close?.())

const legConfig = values => ({
  ...model.defaults,
  length: 2000,
  width: 1000,
  height: 200,
  thickness: 8,
  tabWidth: 50,
  legMounts: true,
  legMountStyle: 'cornerPlate',
  legPlateSize: 150,
  legPlateHoleDiameter: 16,
  legPlateHoleSpacing: 100,
  legProfileSize: 80,
  engraving: false,
  ...values,
})

const rectangleCircleGap = (center, point, length, width) => {
  const dx = point.x - center.x
  const dz = point.z - center.z
  return Math.hypot(
    Math.max(Math.abs(dx * center.tangentX + dz * center.tangentZ) - length / 2, 0),
    Math.max(Math.abs(dx * center.normalX + dz * center.normalZ) - width / 2, 0),
  )
}

test('removable legs keep the bolted upper plate separate from the welded lower plate', () => {
  const config = legConfig()
  const parts = geometry.makeParts(config)
  assert.equal(geometry.fabricationError(config, parts), undefined)
  const upper = parts.find(part => part.name === 'legCornerPlate')
  const lower = parts.find(part => part.name === 'legMountPlate')
  const jumper = parts.find(part => part.name === 'legJumper')
  assert.ok(upper && lower && jumper)
  assert.equal(upper.count, 4)
  assert.equal(lower.count, 4)
  assert.equal(jumper.count, 4)
  assert.ok(upper.slots.length > 0, 'upper plate must receive the independent jumper')
  assert.deepEqual(lower.slots, [], 'weld plate must remain plain')
  assert.deepEqual(
    upper.holes.map(({ x, y, d }) => ({ x, y, d })),
    lower.holes.map(({ x, y, d }) => ({ x, y, d })),
    'the two plates must bolt together through matching holes',
  )

  const result = assembly.tableAssembly(config, parts)
  const lowerIndexes = new Set(result.plates.map((plate, index) => plate.part === 'legMountPlate' ? index : -1).filter(index => index >= 0))
  assert.equal(result.tubes.length, 4)
  assert.ok(result.tubes.every(tube => lowerIndexes.has(tube.parentIndex)), 'every tube must be welded to a lower plate')
  assert.ok(result.tubes.every(tube => tube.size === config.legProfileSize && tube.length + config.thickness === config.legLength))
})

test('the upper jumper stays near the inner corner without blocking tabletop holes', () => {
  const config = legConfig()
  const spec = geometry.legCornerPlateSpec(config)
  const result = assembly.tableAssembly(config, geometry.makeParts(config))
  assert.ok(spec)
  assert.ok(spec.jumperSlotCenter < 0, 'the jumper drifted to the plate centre or outer side')
  const corners = result.plates.filter(plate => plate.part === 'legCornerPlate')
  const jumpers = result.plates.filter(plate => plate.part === 'legJumper')
  assert.equal(corners.length, 4)
  assert.equal(jumpers.length, 4)

  const holes = geometry.fixtureGridPoints(config.length, config.width, config).map(point => ({
    x: point.x - config.length / 2,
    z: point.y - config.width / 2,
  }))
  for (let index = 0; index < jumpers.length; index += 1) {
    const offsetX = jumpers[index].position[0] - corners[index].position[0]
    const offsetZ = jumpers[index].position[2] - corners[index].position[2]
    const distance = Math.hypot(offsetX, offsetZ)
    assert.ok(distance > 0 && distance < spec.size / 2, 'jumper is not in the inner-corner region')
    const center = {
      x: jumpers[index].position[0], z: jumpers[index].position[2],
      normalX: offsetX / distance, normalZ: offsetZ / distance,
      tangentX: -offsetZ / distance, tangentZ: offsetX / distance,
    }
    for (const hole of holes) assert.ok(
      rectangleCircleGap(center, hole, spec.jumperWidth, config.thickness) >= config.holeDiameter / 2 - 1e-6,
      `jumper ${index} blocks tabletop hole at ${hole.x},${hole.z}`,
    )
  }
})

test('both access-hole modes leave one safe opening in every rib bay', () => {
  const crossingCenters = part => [...new Set(part.contours[0]
    .filter(segment => segment.type === 'line' && Math.abs(segment.from.y) < 1e-7 && Math.abs(segment.to.y) < 1e-7)
    .map(segment => (segment.from.x + segment.to.x) / 2))]
    .sort((a, b) => a - b)

  for (const shape of ['circle', 'roundedTriangle']) {
    const config = legConfig({ legMounts: false, ribAccessHoles: true, ribAccessHoleShape: shape, ribAccessHoleDiameter: shape === 'circle' ? 80 : 50, dogBones: false })
    const plain = geometry.makeParts({ ...config, ribAccessHoles: false })
    const parts = geometry.makeParts(config).filter(part => part.name.endsWith('Rib'))
    const minimumWeb = Math.max(5, config.thickness)
    assert.equal(geometry.fabricationError(config), undefined)
    for (const part of parts) {
      const base = plain.find(candidate => candidate.name === part.name)
      assert.ok(base)
      const boundaries = [-part.width / 2 + config.thickness, ...crossingCenters(base), part.width / 2 - config.thickness]
      assert.ok(boundaries.length >= 2)
      const openings = shape === 'circle'
        ? part.holes.filter(hole => hole.kind === 'access').map(hole => ({ x: hole.x, geometry: hole }))
        : part.contours.slice(base.contours.length).map(cut => {
          const bounds = native.nativeContourBounds(cut)
          return { x: (bounds.minX + bounds.maxX) / 2, geometry: cut }
        })
      const expectedPerBay = shape === 'circle' ? 1 : 3
      assert.equal(openings.length, (boundaries.length - 1) * expectedPerBay)
      for (let index = 0; index < boundaries.length - 1; index += 1) {
        const inBay = openings.filter(opening => opening.x > boundaries[index] && opening.x < boundaries[index + 1])
        assert.equal(inBay.length, expectedPerBay, `${part.name} bay ${index} has the wrong access-opening count`)
        if (shape === 'circle') {
          const hole = inBay[0].geometry
          assert.ok(native.nativePointContourDistance(hole, part.contours[0]) >= hole.d / 2 + minimumWeb - 1e-6)
        } else {
          const cuts = inBay.map(opening => opening.geometry)
          const boxes = cuts.map(native.nativeContourBounds).sort((a, b) => a.minX - b.minX)
          assert.ok(cuts.every(cut => native.nativeContourDistance(cut, part.contours[0]) >= minimumWeb - 1e-6))
          for (let cut = 1; cut < cuts.length; cut += 1)
            assert.ok(native.nativeContourDistance(cuts[cut - 1], cuts[cut]) >= config.ribAccessHoleDiameter - 1e-6)
          assert.ok(boxes[0].minX - boundaries[index] >= 2 * config.thickness - 1e-6)
          assert.ok(boundaries[index + 1] - boxes[boxes.length - 1].maxX >= 2 * config.thickness - 1e-6)
          assert.ok(cuts.every(cut => cut.some(segment => segment.type === 'arc')), 'rounded triangles must retain rounded corners')
          const baseY = cuts.map(cut => cut.find(segment => segment.type === 'line' && Math.abs(segment.from.y - segment.to.y) < 1e-7)?.from.y)
          assert.ok(baseY[0] * baseY[1] < 0 && baseY[1] * baseY[2] < 0, 'triangles must alternate up, down, up')
          const sectionHeight = config.height - 2 * config.thickness
          const openingHeight = config.ribAccessHoleDiameter * 0.75
          assert.ok(1 - openingHeight / sectionHeight >= 0.75 - 1e-7)
          assert.ok(1 - (openingHeight / sectionHeight) ** 3 >= 0.984 - 1e-7)
        }
      }
    }
  }
})
