import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import JSZip from 'jszip'
import DxfParser from 'dxf-parser'
import { closedContours, createHarness, finiteGeometry } from './harness.mjs'

let close, project, model, geometry, native, toolExport
before(async () => {
  const harness = await createHarness(['/src/tools/project.ts', '/src/model.ts', '/src/geometry.ts', '/src/contourGeometry.ts', '/src/tools/export.ts'])
  ;[project, model, geometry, native, toolExport] = harness.modules
  close = harness.close
})
after(async () => close?.())

test('all five tool families produce fabrication-safe geometry and complete assemblies', () => {
  const table = { ...model.defaults }
  assert.deepEqual([...project.toolIds].sort(), Object.keys(project.toolDefaults).sort())
  for (const id of project.toolIds) {
    const source = project.toolDefaults[id]
    const parts = project.projectModelParts(source, table)
    const placements = project.projectAssembly(source, table)
    assert.ok(parts.length > 0, `${id} has no parts`)
    assert.ok(placements.length > 0, `${id} has no assembly`)
    assert.ok(placements.every(placement => parts.some(part => part.name === placement.part)), `${id} assembly references an absent part`)
    for (const part of parts) {
      assert.ok(finiteGeometry(part), `${id}/${part.name} has non-finite geometry`)
      assert.ok(part.contours[0]?.length >= 3, `${id}/${part.name} has no outer contour`)
      assert.ok(closedContours(part), `${id}/${part.name} contains an open contour`)
      assert.ok(geometry.internalCutsInsideOuter(part), `${id}/${part.name} has an external internal cut`)
      for (const hole of part.holes) {
        assert.ok(geometry.pointInContour(hole, part.contours[0]), `${id}/${part.name} hole is outside`)
        assert.ok(native.nativePointContourDistance(hole, part.contours[0]) > hole.d / 2, `${id}/${part.name} hole touches the edge`)
      }
    }
  }
})

test('tool copies change inventory only, not the model geometry', () => {
  const table = { ...model.defaults }
  for (const id of project.toolIds) {
    const source = project.toolDefaults[id]
    const modelParts = project.projectModelParts(source, table)
    const batch = project.projectParts({ ...source, copies: 3 }, table)
    assert.equal(batch.length, modelParts.length)
    assert.deepEqual(
      batch.map(part => ({ name: part.name, count: part.count })),
      modelParts.map(part => ({ name: part.name, count: part.count * 3 })),
    )
    assert.deepEqual(batch.map(part => part.contours), modelParts.map(part => part.contours))
  }
})

test('tool DXF and ZIP exports preserve every source part and cut', async () => {
  const table = { ...model.defaults }
  const parser = new DxfParser()
  for (const id of project.toolIds) {
    const source = project.toolDefaults[id]
    const parts = project.projectParts(source, table)
    const strip = parser.parseSync(toolExport.toolStripDxf(source, table))
    assert.ok(strip.entities.length > 0)
    const bytes = await toolExport.toolPartsArchive(source, table).generateAsync({ type: 'nodebuffer' })
    const zip = await JSZip.loadAsync(bytes)
    const names = Object.keys(zip.files).filter(name => !zip.files[name].dir)
    assert.equal(names.length, parts.length)
    for (const part of parts) {
      const name = names.find(candidate => candidate.includes(`${part.name}_${part.count}шт.dxf`))
      assert.ok(name, `${id}/${part.name} is absent from ZIP`)
      const parsed = parser.parseSync(await zip.file(name).async('string'))
      assert.equal(parsed.entities.filter(entity => entity.type === 'CIRCLE').length, part.holes.length)
      assert.equal(parsed.entities.filter(entity => entity.type === 'LINE' || entity.type === 'ARC').length, part.contours.flat().length)
    }
  }
})
