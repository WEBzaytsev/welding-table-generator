import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { createServer } from 'vite'
import JSZip from 'jszip'

let server
let project
let toolExport
let nesting

before(async () => {
  server = await createServer({ appType: 'custom', logLevel: 'silent', server: { middlewareMode: true } })
  project = await server.ssrLoadModule('/src/tools/project.ts')
  toolExport = await server.ssrLoadModule('/src/tools/export.ts')
  nesting = await server.ssrLoadModule('/src/nesting.ts')
})
after(async () => { await server?.close() })

test('project codec rejects malformed, unknown, versioned and out-of-range data', () => {
  assert.deepEqual(project.parseToolProject(project.projectJson(project.defaultToolProject)), project.defaultToolProject)
  for (const value of [
    '{', JSON.stringify({ ...project.defaultToolProject, version: 999 }),
    JSON.stringify({ ...project.defaultToolProject, extra: true }),
    JSON.stringify({ ...project.defaultToolProject, tool: 'future' }),
    JSON.stringify({ ...project.defaultToolProject, copies: 0 }),
    JSON.stringify({ ...project.defaultToolProject, size: { ...project.defaultToolProject.size, length: Number.NaN } }),
  ]) assert.throws(() => project.parseToolProject(value))
  assert.throws(() => project.parseToolProject(JSON.stringify({ ...project.defaultToolProject, version: 1 })), error => error.code === 'unsupported-version')
})

test('explicit Tool reset restores current defaults, preserves sheet and keeps stock out of Tool projects', () => {
  const table = { length: 1450, width: 1150, height: 150, thickness: 8, holeDiameter: 16, pitch: 50, margin: 25, grid: 'square' }
  const sheet = { length: 2875, width: 1444, edgeGap: 11, partGap: 6 }
  const customizedExtension = { ...project.defaultToolProject, size: { ...project.defaultToolProject.size, length: 537, height: 190 }, sheet, copies: 4 }
  const resetExtension = project.resetToolProject(customizedExtension, table)
  assert.deepEqual(resetExtension, project.projectAtTable({ ...project.defaultToolProject, sheet }, table))
  assert.equal(resetExtension.copies, 1)

  const customizedBracket = { ...project.defaultCornerBracketProject, size: { ...project.defaultCornerBracketProject.size, cornerCut: 75, slotLength: 160 }, sheet, copies: 3 }
  const resetBracket = project.resetToolProject(customizedBracket, table)
  assert.equal(resetBracket.version, 6)
  assert.equal(resetBracket.size.cornerCut, project.defaultCornerBracketProject.size.cornerCut)
  assert.equal(resetBracket.size.slotLength, project.defaultCornerBracketProject.size.slotLength)
  assert.deepEqual(resetBracket.sheet, sheet)
})

test('every Tool resolves the current table tooling system and keys geometry changes by it', () => {
  const table = { length: 1450, width: 1150, height: 150, thickness: 4, holeDiameter: 12, pitch: 40, margin: 20, grid: 'staggered' }
  const resolved = Object.fromEntries(project.toolIds.map(id => [id, project.projectAtTable(project.toolDefaults[id], table)]))
  assert.deepEqual(resolved.compactExtension.size, { ...project.defaultCompactExtensionProject.size, holeDiameter: 12, holePitch: 40, holeInset: 20 })
  assert.deepEqual(resolved.viseModule.size, { ...project.defaultViseModuleProject.size, holeDiameter: 12, holePitch: 40, holeInset: 20, grid: 'staggered' })
  assert.equal(resolved.square.size.holeDiameter, 12)
  assert.deepEqual([resolved.cornerBracket.size.holeDiameter, resolved.cornerBracket.size.holePitch], [12, 40])

  const nearEnd = project.projectModelParts(resolved.extension, table).find(part => part.name === 'nearEnd')
  const pivot = nearEnd.holes.find(hole => hole.id === 'mount-pivot')
  const radial = nearEnd.contours.find(contour => contour.length === 4 && contour.every(segment => segment.type === 'arc') && contour.some(segment => segment.center.id === 'mount-pivot'))
  assert.deepEqual([pivot.x, pivot.y, pivot.d], [100, 100, 12])
  assert.deepEqual(radial.filter(segment => segment.center.id === 'mount-pivot').map(segment => segment.radius).sort((a, b) => a - b), [34, 46])
  assert.ok(nearEnd.holes.filter(hole => hole.kind === 'grid').every(hole => hole.d === 12))
  assert.notEqual(project.projectKey(resolved.extension, table), project.projectKey(resolved.extension, { ...table, pitch: 50 }))
})

test('setting a selected Tool quantity to zero removes it instead of persisting an invalid project', () => {
  const first = { id: 'first', project: { ...project.defaultToolProject, copies: 2 } }
  const second = { id: 'second', project: { ...project.defaultSquareProject, copies: 3 } }
  assert.deepEqual(project.setToolSelectionCopies([first, second], 'first', 0), [second])
  assert.equal(project.setToolSelectionCopies([first, second], 'second', 4)[1].project.copies, 4)
})

test('nested ZIP contains only sheet DXFs and rejects a tampered layout', async () => {
  const input = { ...project.defaultToolProject, sheet: { length: 3000, width: 1500, edgeGap: 10, partGap: 5 } }
  const table = { thickness: 8 }
  const key = project.projectKey(input, table)
  const result = nesting.nestParts(project.projectParts(input, table), { ...project.projectNestingOptions(input), attempts: 12 })
  assert.equal(project.validProjectLayout(input, table, result, key), true)
  const archive = toolExport.toolArchive(input, result, key, table)
  const readback = await JSZip.loadAsync(await archive.generateAsync({ type: 'nodebuffer' }))
  assert.deepEqual(Object.keys(readback.files).filter(name => !name.endsWith('/')), result.sheets.map(sheet => `Лист_${sheet.index + 1}.dxf`))
  assert.equal(project.validProjectLayout(input, table, result, 'old-project-key'), false)
  assert.equal(project.validProjectLayout(input, table, { ...result, placements: result.placements.slice(1) }, key), false)
  assert.equal(project.validProjectLayout(input, table, { ...result, unplaced: [{ part: project.projectParts(input, table)[0], instance: 0 }] }, key), false)
  const tampered = structuredClone(result)
  tampered.placements[0].translation.x = -1
  assert.equal(project.validProjectLayout(input, table, tampered, key), false)
  assert.throws(() => toolExport.toolArchive(input, tampered, key, table), /Раскладка изменилась/)
})
