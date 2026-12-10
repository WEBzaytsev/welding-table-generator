import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { createServer } from 'vite'
import DxfParser from 'dxf-parser'

let server, geometry, native, dxf, settings, model, assembly
before(async () => {
  server = await createServer({ appType: 'custom', logLevel: 'silent', server: { middlewareMode: true } })
  ;[geometry, native, dxf, settings, model, assembly] = await Promise.all([
    '/src/geometry.ts', '/src/contourGeometry.ts', '/src/dxf.ts', '/src/nestingSettings.ts', '/src/model.ts', '/src/tableAssembly.ts',
  ].map(path => server.ssrLoadModule(path)))
})
after(async () => { await server?.close() })

const config = (values = {}) => ({
  ...model.defaults, length: 1450, width: 1150, height: 150, tabWidth: 30,
  legMounts: true, legMountStyle: 'cornerPlate', engraving: false, ...values,
})
const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-7, `${actual} != ${expected}`)
const parse = text => new DxfParser().parseSync(text)
const circle = hole => [{ type: 'arc', center: { x: hole.x, y: hole.y }, radius: hole.d / 2, start: 0, end: 360 }]

const segmentDistance = (line, point) => {
  const dx = line.to.x - line.from.x, dy = line.to.y - line.from.y
  const squared = dx * dx + dy * dy
  const t = squared ? Math.max(0, Math.min(1, ((point.x - line.from.x) * dx + (point.y - line.from.y) * dy) / squared)) : 0
  return Math.hypot(point.x - line.from.x - t * dx, point.y - line.from.y - t * dy)
}

test('four plain leg mounting plates match the corner plates and retain native fabrication geometry', () => {
  for (const values of [
    { height: 100, thickness: 6 },
    { height: 150, thickness: 8 },
    { height: 200, thickness: 12, legPlateSize: 180, legPlateHoleSpacing: 120, legProfileSize: 80 },
  ]) {
    const c = config(values)
    const spec = geometry.legCornerPlateSpec(c)
    assert.ok(spec, JSON.stringify(values))
    const parts = geometry.makeParts(c)
    const upper = parts.find(p => p.name === 'legCornerPlate')
    const lower = parts.find(p => p.name === 'legMountPlate')
    assert.ok(upper && lower)
    assert.equal(lower.count, 4)
    assert.equal(lower.thickness, c.thickness)
    assert.deepEqual(lower.slots, [])
    assert.equal(lower.contours.length, 1)
    assert.equal(lower.contours[0].length, 4)
    assert.ok(lower.contours[0].every(s => s.type === 'line'))
    assert.deepEqual(native.nativeContourBounds(lower.contours[0]), {
      minX: -c.legPlateSize / 2, minY: -c.legPlateSize / 2,
      maxX: c.legPlateSize / 2, maxY: c.legPlateSize / 2,
    })
    const holes = p => p.holes.map(({ x, y, d, kind }) => ({ x, y, d, kind }))
    assert.equal(lower.holes.length, 4)
    assert.deepEqual(holes(lower), holes(upper))
    near(geometry.partWeight(lower, c), (c.legPlateSize ** 2 - Math.PI * c.legPlateHoleDiameter ** 2) * c.thickness * 7.85e-6)
    assert.equal(spec.legTubeLength + lower.thickness, c.legLength)
    const entities = parse(dxf.dxfForPart(lower, c)).entities
    assert.equal(entities.filter(e => e.type === 'LINE').length, 4)
    assert.equal(entities.filter(e => e.type === 'CIRCLE').length, 4)
    assert.equal(entities.length, 8)
    const layout = geometry.layoutParts(c).instances.filter(p => p.part.name === lower.name)
    assert.equal(layout.length, 4)
    assert.deepEqual(layout.map(p => p.instance), [0, 1, 2, 3])
    assert.equal(settings.nestingParts({ ...c, nestingCopies: 2 }).find(p => p.name === lower.name).count, 8)
  }
})

test('welded 80 mm tube uses true bolt clearance and an independent upper jumper', () => {
  const c = config({
    thickness: 8,
    legPlateSize: 150,
    legPlateHoleDiameter: 16,
    legPlateHoleSpacing: 100,
    legProfileSize: 80,
  })
  const spec = geometry.legCornerPlateSpec(c)
  assert.ok(spec)
  const preferredJumperSlotCenter = -(c.legProfileSize / 2 + c.thickness / (2 * Math.SQRT2))
  assert.ok(spec.jumperSlotCenter > preferredJumperSlotCenter)
  assert.ok(spec.jumperSlotCenter < 0)
  const slotCircleGap = (center, x, y) => {
    const dx = x - center, dy = y - center
    const tangent = (dx - dy) * Math.SQRT1_2
    const normal = (dx + dy) * Math.SQRT1_2
    return Math.hypot(
      Math.max(Math.abs(tangent) - spec.jumperSlotLength / 2, 0),
      Math.max(Math.abs(normal) - spec.jumperSlotWidth / 2, 0),
    )
  }
  const requiredMountGap = c.legPlateHoleDiameter / 2 + 5 + c.dogBoneDiameter / 2
  const nearestMountGap = center => Math.min(...[-50, 50].flatMap(x => [-50, 50].map(y => slotCircleGap(center, x, y))))
  near(nearestMountGap(spec.jumperSlotCenter), requiredMountGap)
  assert.ok(nearestMountGap(spec.jumperSlotCenter - 0.001) < requiredMountGap)
  assert.equal(geometry.fabricationError(c), undefined)

  const tubeCornerToHoleEdge = Math.hypot(
    c.legPlateHoleSpacing / 2 - c.legProfileSize / 2,
    c.legPlateHoleSpacing / 2 - c.legProfileSize / 2,
  ) - c.legPlateHoleDiameter / 2
  assert.ok(tubeCornerToHoleEdge >= 5)

  const parts = geometry.makeParts(c)
  const upper = parts.find(part => part.name === 'legCornerPlate')
  const lower = parts.find(part => part.name === 'legMountPlate')
  assert.ok(upper && lower)
  assert.deepEqual(
    lower.holes.map(({ x, y, d }) => ({ x, y, d })),
    upper.holes.map(({ x, y, d }) => ({ x, y, d })),
  )
  assert.ok(upper.slots.some(slot => slot.x === spec.jumperSlotCenter && slot.y === spec.jumperSlotCenter))
  assert.deepEqual(lower.slots, [])

  const assembled = assembly.tableAssembly(c, parts)
  const corners = assembled.plates.filter(part => part.part === 'legCornerPlate')
  const jumpers = assembled.plates.filter(part => part.part === 'legJumper')
  assert.equal(corners.length, 4)
  assert.equal(jumpers.length, 4)
  corners.forEach((corner, index) => near(
    Math.hypot(jumpers[index].position[0] - corner.position[0], jumpers[index].position[2] - corner.position[2]),
    -spec.jumperSlotCenter * Math.SQRT2,
  ))
  const topHoles = geometry.fixtureGridPoints(c.length, c.width, c).map(hole => ({
    x: hole.x - c.length / 2,
    z: hole.y - c.width / 2,
  }))
  corners.forEach((corner, index) => {
    const jumper = jumpers[index]
    const offsetX = jumper.position[0] - corner.position[0]
    const offsetZ = jumper.position[2] - corner.position[2]
    const offset = Math.hypot(offsetX, offsetZ)
    const normalX = offsetX / offset, normalZ = offsetZ / offset
    const tangentX = -normalZ, tangentZ = normalX
    for (const hole of topHoles) {
      const dx = hole.x - jumper.position[0], dz = hole.z - jumper.position[2]
      const gap = Math.hypot(
        Math.max(Math.abs(dx * tangentX + dz * tangentZ) - spec.jumperWidth / 2, 0),
        Math.max(Math.abs(dx * normalX + dz * normalZ) - c.thickness / 2, 0),
      )
      assert.ok(gap >= c.holeDiameter / 2 - 1e-7, `jumper ${index} blocks top hole ${hole.x},${hole.z}`)
    }
  })

  const preserved = config({ ...c, legProfileSize: 60 })
  near(
    geometry.legCornerPlateSpec(preserved).jumperSlotCenter,
    -(preserved.legProfileSize / 2 + preserved.thickness / (2 * Math.SQRT2)),
  )
  assert.equal(geometry.legCornerPlateSpec({ ...c, legProfileSize: 90 }), undefined)
  assert.equal(geometry.fabricationError({ ...c, legProfileSize: 90 })?.code, 'leg-plates')

  const blockedCustomHole = { ...c, customHoles: [{ id: 'tube-overlap', part: 'legMountPlate', x: 0, y: 0, d: 12 }] }
  assert.equal(geometry.fabricationError(blockedCustomHole)?.code, 'custom-hole')
  assert.throws(() => dxf.fullDxf(blockedCustomHole), /Пользовательское отверстие/)
  assert.equal(geometry.fabricationError({
    ...c,
    customHoles: [{ id: 'tube-clear', part: 'legMountPlate', x: 0, y: 60, d: 12 }],
  }), undefined)
})

test('mounting plates remain absent when mounts are disabled or use bolt patterns', () => {
  for (const values of [{ legMounts: false }, { legMountStyle: 'boltPattern' }]) {
    const c = config(values)
    assert.equal(geometry.legCornerPlateSpec(c), undefined)
    assert.ok(geometry.makeParts(c).every(p => !p.name.startsWith('leg')))
    assert.ok(geometry.layoutParts(c).instances.every(p => !p.part.name.startsWith('leg')))
  }
  assert.equal(model.readPart('leg_mount_plate'), undefined)
  assert.equal(model.readProjectPart('leg_mount_plate'), 'legMountPlate')
  const c = config({ customHoles: [{ id: 'probe', part: 'legMountPlate', x: 0, y: 0, d: 12 }] })
  assert.equal(model.projectConfig(c).customHoles[0].part, 'leg_mount_plate')
})

test('every rib bay has one circle with native clearance from the entire mating contour', () => {
  for (const values of [
    { length: 500, width: 400, height: 50, thickness: 1, ribSpacing: 200, ribAccessHoleDiameter: 20 },
    { height: 100, thickness: 6, ribAccessHoleDiameter: 50 },
    { height: 150, thickness: 8, ribAccessHoleDiameter: 80 },
    { height: 200, thickness: 12, ribSpacing: 600, ribAccessHoleDiameter: 100 },
  ]) for (const dogBones of [false, true]) {
    const c = config({ ...values, tabWidth: Math.min(30, Math.floor((values.height - values.thickness) / 2) - 5), legMounts: false, ribAccessHoles: true, ribAccessHoleShape: 'circle', dogBones, dogBoneDiameter: 5, clearance: 2.5 })
    const spec = geometry.ribAccessHoleSpec(c)
    assert.ok(spec.valid, JSON.stringify({ values, dogBones, spec }))
    const frame = geometry.framePositions(c)
    const plain = geometry.makeParts({ ...c, ribAccessHoles: false })
    for (const part of geometry.makeParts(c).filter(p => p.name.endsWith('Rib'))) {
      assert.deepEqual(part.contours, plain.find(p => p.name === part.name).contours)
      const boundaries = [-part.width / 2 + c.thickness, ...(part.name === 'longRib' ? frame.short : frame.long), part.width / 2 - c.thickness]
      assert.equal(part.holes.length, boundaries.length - 1)
      for (let i = 0; i < boundaries.length - 1; i++) {
        const holes = part.holes.filter(h => h.x > boundaries[i] && h.x < boundaries[i + 1])
        assert.equal(holes.length, 1)
        assert.equal(holes[0].d, c.ribAccessHoleDiameter)
        assert.equal(holes[0].y, 0)
        const gap = native.nativeContourDistance(part.contours[0], circle(holes[0]))
        assert.ok(gap >= spec.web - 1e-7, `${part.name} ${JSON.stringify(values)}: gap ${gap} < ${spec.web}`)
      }
      const circles = parse(dxf.dxfForPart(part, c)).entities.filter(e => e.type === 'CIRCLE')
      assert.equal(circles.length, part.holes.length)
      circles.forEach((e, i) => {
        near(e.center.x, Number(part.holes[i].x.toFixed(3)))
        near(e.center.y, part.holes[i].y)
        near(e.radius, part.holes[i].d / 2)
      })
    }
  }
})

test('rounded triangle access cuts alternate by bay and remain canonical contours', () => {
  const c = config({ legMounts: false, ribAccessHoles: true, ribAccessHoleShape: 'roundedTriangle', ribAccessHoleDiameter: 80, dogBones: false, nameMarking: true })
  const spec = geometry.ribAccessHoleSpec(c)
  const plain = geometry.makeParts({ ...c, ribAccessHoles: false })
  const parts = geometry.makeParts(c).filter(part => part.name.endsWith('Rib'))
  assert.ok(spec.valid)

  let removedArea = 0, addedCut = 0
  for (const part of parts) {
    const plainPart = plain.find(candidate => candidate.name === part.name)
    const cuts = part.contours.slice(plainPart.contours.length)
    assert.equal(part.holes.length, 0)
    assert.equal(cuts.length, spec[part.name].length)
    cuts.forEach((cut, index) => {
      assert.equal(cut.filter(segment => segment.type === 'line').length, 3)
      const arcs = cut.filter(segment => segment.type === 'arc')
      assert.equal(arcs.length, 3)
      arcs.forEach(arc => near(arc.radius, c.ribAccessHoleDiameter * 0.1))
      const bounds = native.nativeContourBounds(cut)
      assert.ok(bounds.maxX - bounds.minX <= c.ribAccessHoleDiameter + 1e-7)
      assert.ok(bounds.maxY - bounds.minY <= c.ribAccessHoleDiameter * 0.75 + 1e-7)
      near((bounds.minX + bounds.maxX) / 2, spec[part.name][index].x)
      const base = cut.find(segment => segment.type === 'line' && Math.abs(segment.from.y - segment.to.y) < 1e-7)
      assert.ok(base)
      assert.equal(base.from.y < 0, index % 2 === 0)
      assert.ok(native.nativeContourDistance(part.contours[0], cut) >= spec.web - 1e-7)
      removedArea += Math.abs(geometry.signedContourArea(cut)) * part.count
      addedCut += geometry.contourLength(cut) * part.count
    })
    const entities = parse(dxf.dxfForPart(part, c)).entities
    const plainEntities = parse(dxf.dxfForPart(plainPart, { ...c, ribAccessHoles: false })).entities
    assert.equal(entities.filter(entity => entity.type === 'LINE').length - plainEntities.filter(entity => entity.type === 'LINE').length, cuts.length * 3)
    assert.equal(entities.filter(entity => entity.type === 'ARC').length - plainEntities.filter(entity => entity.type === 'ARC').length, cuts.length * 3)
  }

  const withCuts = geometry.totals(c), without = geometry.totals({ ...c, ribAccessHoles: false })
  near(without.kg - withCuts.kg, removedArea * c.thickness * 7.85e-6)
  near(withCuts.cut - without.cut, addedCut / 1000)
  assert.equal(withCuts.holes, without.holes)
  assert.deepEqual(settings.nestingParts(c).filter(part => part.name.endsWith('Rib')).map(part => part.contours), parts.map(part => part.contours))
  assert.equal(JSON.parse(JSON.stringify(model.projectConfig(c))).ribAccessHoleShape, 'roundedTriangle')
})

test('access holes update material, cutting, markings and serialized settings without changing disabled geometry', () => {
  const c = config({ ribAccessHoles: true, nameMarking: true })
  const parts = geometry.makeParts(c)
  const holes = parts.filter(p => p.name.endsWith('Rib')).flatMap(p => p.holes.flatMap(h => Array.from({ length: p.count }, () => h)))
  const withHoles = geometry.totals(c), without = geometry.totals({ ...c, ribAccessHoles: false })
  assert.equal(withHoles.holes - without.holes, holes.length)
  near(without.kg - withHoles.kg, holes.reduce((sum, h) => sum + Math.PI * (h.d / 2) ** 2 * c.thickness * 7.85e-6, 0))
  near(withHoles.cut - without.cut, holes.reduce((sum, h) => sum + Math.PI * h.d / 1000, 0))
  for (const part of parts.filter(p => p.name.endsWith('Rib'))) {
    for (const mark of geometry.engravingLines(part, c)) for (const h of part.holes) {
      assert.ok(segmentDistance(mark, h) - h.d / 2 >= 3 - 1e-7)
    }
  }
  const json = JSON.parse(JSON.stringify(model.projectConfig(c)))
  assert.equal(json.ribAccessHoles, true)
  assert.equal(json.ribAccessHoleDiameter, 80)
  assert.deepEqual(geometry.makeParts({ ...c, ribs: false }), geometry.makeParts({ ...c, ribs: false, ribAccessHoles: false }))
  assert.equal(dxf.fullDxf({ ...c, ribs: false }), dxf.fullDxf({ ...c, ribs: false, ribAccessHoles: false }))
})

test('invalid corner mounting geometry cannot silently omit the leg plates from exports', () => {
  const c = config({ legPlateSize: 80, legPlateHoleSpacing: 100 })
  assert.equal(geometry.legCornerPlateSpec(c), undefined)
  assert.equal(geometry.fabricationError(c)?.code, 'leg-plates')
  assert.throws(() => dxf.fullDxf(c), /Крепления ножек/)
  assert.throws(() => settings.nestingParts(c), /Крепления ножек/)
  assert.equal(geometry.fabricationError({ ...c, legMounts: false }), undefined)
  assert.equal(geometry.fabricationError({ ...c, legMountStyle: 'boltPattern' }), undefined)
})

test('oversize access holes fail closed in every fabrication export path', async () => {
  for (const ribAccessHoleShape of ['circle', 'roundedTriangle']) {
    const good = config({ ribAccessHoles: true, ribAccessHoleShape })
    const max = geometry.ribAccessHoleSpec(good).maxSize
    const fitting = { ...good, ribAccessHoleDiameter: max }
    assert.equal(geometry.fabricationError(fitting), undefined)
    for (const bad of [max + 0.001, 0, -1, Infinity, NaN]) {
      const c = { ...good, ribAccessHoleDiameter: bad }
      assert.equal(geometry.fabricationError(c)?.code, 'rib-access')
      const part = geometry.makeParts(good)[0]
      assert.throws(() => dxf.dxfForPart(part, c), /не помещаются/)
      assert.throws(() => dxf.fullDxf(c), /не помещаются/)
      assert.throws(() => dxf.dxfForNestedSheet(c, []), /не помещаются/)
      assert.throws(() => settings.nestingParts(c), /не помещаются/)
      assert.equal(dxf.validateNestedExport(c, {}), false)
      assert.throws(() => dxf.nestedArchive(c, {}), /Раскладка изменилась/)
      await assert.rejects(dxf.downloadZip(c), /не помещаются/)
    }
  }
})
