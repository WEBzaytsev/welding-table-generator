import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { createServer } from 'vite'

let server, codec, model, tools, toolExport, app, toolsWorkspace
before(async () => {
  server = await createServer({ appType: 'custom', logLevel: 'silent', server: { middlewareMode: true } })
  ;[codec, model, tools, toolExport, app, toolsWorkspace] = await Promise.all(['/src/tableProject.ts', '/src/model.ts', '/src/tools/project.ts', '/src/tools/export.ts', '/src/App.tsx', '/src/tools/ToolsWorkspace.tsx'].map(path => server.ssrLoadModule(path)))
})
after(async () => { await server?.close() })
const saved = (change = {}) => model.projectConfig({ ...model.defaults, ...change })
const load = value => codec.parseTableProject(JSON.stringify(value))

test('canonical table JSON and URL preserve exact fabrication data and omit retired/display fields', () => {
  const config = { ...model.defaults, ...model.presetValues.D28, preset: 'D28', grid: 'staggered', length: 1460.25, thickness: 8.1,
    ribAccessHoleShape: 'roundedTriangle',
    customHoles: [{ id: 123, part: 'longSkirt', x: 18.12345, y: 20.98765, d: 10.5 }],
    removedHoles: ['top:-5.000:20.000', { id: 'old', part: 'shortSkirt', x: 25, y: 31, r: 8 }],
  }
  const project = model.projectConfig(config)
  assert.equal(project.schemaVersion, 4)
  for (const key of ['skirtHoleLayout', 'units', 'preset', 'exploded', 'showDimensions']) assert.equal(key in project, false)
  const result = load(project)
  assert.equal(result.kind, 'current')
  assert.deepEqual(model.projectConfig(result.config), project)
  const decoded = codec.parseTableProject(codec.tableProjectFromQuery(codec.tableProjectQuery(config)))
  assert.deepEqual(model.projectConfig(decoded.config), project)
  assert.equal(decoded.kind, 'current')
})

test('non-current and incomplete projects are rejected instead of entering a migration flow', () => {
  const missingVersion = saved(); delete missingVersion.schemaVersion
  const oldVersion = { ...saved(), schemaVersion: 2 }; delete oldVersion.nestingTools
  const retiredVersion = { ...saved(), schemaVersion: 3 }; delete retiredVersion.ribAccessHoleShape
  const retiredField = { ...saved(), skirtHoleLayout: 'compact' }
  for (const value of [missingVersion, oldVersion, retiredVersion, retiredField]) assert.throws(() => load(value))
  assert.throws(() => codec.parseTableProject(codec.tableProjectFromQuery(new URLSearchParams({ length: '1450', width: '1150' }))))
})

test('invalid JSON, future versions, unknown fields, coercions, aliases and duplicate hole IDs are rejected structurally', () => {
  assert.throws(() => codec.parseTableProject('{'), error => error.code === 'invalid-json')
  for (const [change, code] of [
    [{ schemaVersion: 99 }, 'unsupported-version'], [{ skirtHoleLayout: 'compact' }, 'unknown-field'],
    [{ length: '1500' }, 'invalid-field'], [{ enableRibs: 1 }, 'invalid-field'], [{ nestingCopies: 1.5 }, 'invalid-field'],
    [{ height: 120 }, 'unknown-field'], [{ holePattern: 'hexagonal' }, 'invalid-field'], [{ ribAccessHoleShape: 'square' }, 'invalid-field'],
    [{ customHoles: [{ id: 1, part: 'top', x: 0, y: 0, d: 10 }, { id: '1', part: 'top', x: 0, y: 0, d: 10 }] }, 'invalid-field'],
    [{ customHoles: [{ id: 1, part: 'unknown', x: 0, y: 0, d: 10 }] }, 'invalid-field'],
    [{ removedHoles: [{ id: 1, part: 'top', x: 0, y: 0, r: -1 }] }, 'invalid-field'],
  ]) assert.throws(() => load({ ...saved(), ...change }), error => error.code === code)
  const incomplete = saved(); delete incomplete.enableSkirtHoles
  assert.throws(() => load(incomplete), error => error.code === 'missing-field')
  assert.throws(() => codec.tableProjectFromQuery(new URLSearchParams('length=1450&length=1460')), error => error.code === 'invalid-field')
  assert.throws(() => codec.tableProjectFromQuery(new URLSearchParams('state=%7B%7D')), error => error.code === 'invalid-field')
  assert.throws(() => codec.tableProjectFromQuery(new URLSearchParams('state=%7B%7D&state=%7B%7D')), error => error.code === 'invalid-field')
  assert.throws(() => codec.tableProjectFromQuery(new URLSearchParams('state=%7B%7D&length=1450')), error => error.code === 'invalid-field')
  assert.throws(() => codec.tableProjectFromQuery(new URLSearchParams('project=%7B%7D')), error => error.code === 'invalid-field')
  assert.throws(() => codec.tableProjectFromQuery(new URLSearchParams('customHoles=broken')), error => error.code === 'invalid-field')
  assert.equal(codec.tableProjectFromQuery(new URLSearchParams('workspace=tools&toolProject=%7B%7D')), undefined)
})

test('serialized projects reject runtime part aliases', () => {
  const project = saved({ customHoles: [{ id: 'one', part: 'longSkirt', x: 10, y: 20, d: 8 }] })
  assert.deepEqual(load(project).config.customHoles[0].part, 'longSkirt')
  project.customHoles[0].part = 'longSkirt'
  assert.throws(() => load(project), error => error.code === 'invalid-field')
})

test('invalid browser projects stay blocked until an explicit canonical reset', () => {
  const values = new Map([
    ['tableGenUI', JSON.stringify({ units: 'inch' })],
    ['tableGenParams', JSON.stringify({ ...saved(), schemaVersion: 2 })],
    ['unrelated', 'keep'],
  ])
  const storage = {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  }
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage })
  Object.defineProperty(globalThis, 'location', { configurable: true, value: { href: 'https://example.test/', search: '' } })
  const loaded = app.loadedTable()
  assert.equal(loaded.config.units, 'mm', 'obsolete inch preference must not be interpreted')
  assert.equal(loaded.rejectedStorage, true)
  assert.equal(loaded.autosaveBlocked, true)
  const rejected = values.get('tableGenParams')
  assert.equal(JSON.parse(rejected).schemaVersion, 2)
  app.replaceStoredTableProject(storage, loaded.config)
  assert.equal(JSON.parse(values.get('tableGenParams')).schemaVersion, 4)
  assert.equal(values.get('unrelated'), 'keep')

  const oldTool = JSON.stringify({ ...tools.defaultToolProject, version: 4 })
  const toolLoaded = toolsWorkspace.loadToolWorkspaceProject(null, oldTool, model.defaults)
  assert.equal(toolLoaded.rejectedStorage, true)
  assert.equal(toolLoaded.project.version, tools.defaultToolProject.version)
  values.set('weldingToolsProject', oldTool)
  toolsWorkspace.replaceStoredToolProject(storage, 'weldingToolsProject', toolLoaded.project)
  assert.equal(JSON.parse(values.get('weldingToolsProject')).version, tools.defaultToolProject.version)
  assert.equal(toolsWorkspace.releaseToolStorageBlock('weldingToolsProject', 'weldingToolsProject'), 'weldingToolsProject')
  assert.equal(toolsWorkspace.releaseToolStorageBlock('weldingToolsProject.extension', 'weldingToolsProject'), null)
  assert.deepEqual(toolsWorkspace.toolAutosaveKeys('weldingToolsProject', 'extension', 'weldingToolsProject.extension'), ['weldingToolsProject'])
  assert.deepEqual(toolsWorkspace.toolAutosaveKeys('weldingToolsProject', 'extension', null), ['weldingToolsProject', 'weldingToolsProject.extension'])
  assert.equal(values.get('unrelated'), 'keep')
})

test('browser storage drops the known zero-quantity Tool residue without resetting the table', () => {
  const project = saved()
  project.nestingTools = [
    { id: 'remove', project: { ...tools.defaultToolProject, copies: 0 } },
    { id: 'keep', project: { ...tools.defaultSquareProject, copies: 2 } },
  ]
  const values = new Map([['tableGenParams', JSON.stringify(project)]])
  const storage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) }
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage })
  Object.defineProperty(globalThis, 'location', { configurable: true, value: { href: 'https://example.test/', search: '' } })
  const loaded = app.loadedTable()
  assert.equal(loaded.rejectedStorage, false)
  assert.equal(loaded.autosaveBlocked, false)
  assert.deepEqual(loaded.config.nestingTools, [project.nestingTools[1]])
  assert.deepEqual(codec.parseTableProject(values.get('tableGenParams')).config.nestingTools, [project.nestingTools[1]])
})

test('retired tool revisions are rejected and current revisions preserve exact dimensions', () => {
  const old = { ...tools.defaultToolProject, version: 2, size: { length: 460, width: 230, height: 175 }, copies: 2 }
  const text = JSON.stringify(old)
  assert.throws(() => tools.parseToolProject(text), error => error.code === 'unsupported-version')
  assert.throws(() => toolExport.toolPartsArchive(old, { thickness: 8 }), error => error.code === 'unsupported-version')
  assert.throws(() => toolExport.toolStripDxf(old, { thickness: 8 }), error => error.code === 'unsupported-version')
  for (const [project, version] of [[tools.defaultSquareProject, 4], [tools.defaultCornerBracketProject, 6]]) {
    assert.deepEqual(tools.parseToolProject(tools.projectJson(project)), project)
    assert.equal(project.version, version)
  }
})
