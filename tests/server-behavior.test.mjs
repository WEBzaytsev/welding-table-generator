import assert from 'node:assert/strict'
import { mkdtemp, mkdir, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import { createHarness } from './harness.mjs'

let closeHarness, application, base, root, model
before(async () => {
  root = await mkdtemp(join(tmpdir(), 'welding-server-'))
  await mkdir(join(root, 'assets'))
  await writeFile(join(root, 'index.html'), '<!doctype html><title>fixture</title>')
  await writeFile(join(root, 'assets', 'app.js'), 'export const ok = true')
  const harness = await createHarness(['/server/server.ts', '/src/model.ts'])
  const [serverModule, modelModule] = harness.modules
  model = modelModule
  closeHarness = harness.close
  application = serverModule.createApplicationServer(root)
  await new Promise((resolve, reject) => {
    application.once('error', reject)
    application.listen(0, '127.0.0.1', resolve)
  })
  const address = application.address()
  base = `http://127.0.0.1:${address.port}`
})
after(async () => {
  if (application) await new Promise(resolve => application.close(resolve))
  await closeHarness?.()
})

const tableProject = () => model.projectConfig(model.defaults)

test('health and static files expose correct status, cache, MIME, and security headers', async () => {
  const health = await fetch(`${base}/healthz`)
  assert.equal(health.status, 200)
  assert.equal(await health.text(), 'ok\n')
  assert.equal(health.headers.get('cache-control'), 'no-store')
  assert.equal(health.headers.get('x-content-type-options'), 'nosniff')

  const page = await fetch(`${base}/`)
  assert.equal(page.status, 200)
  assert.match(page.headers.get('content-type'), /^text\/html/)
  assert.equal(page.headers.get('cache-control'), 'no-cache')

  const asset = await fetch(`${base}/assets/app.js`, { method: 'HEAD' })
  assert.equal(asset.status, 200)
  assert.equal(await asset.text(), '')
  assert.match(asset.headers.get('cache-control'), /immutable/)
  assert.equal((await fetch(`${base}/missing.txt`)).status, 404)
})

test('table preview and DXF endpoints return production results from strict project input', async () => {
  const preview = await fetch(`${base}/api/preview/table`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ project: tableProject() }),
  })
  assert.equal(preview.status, 200)
  const value = await preview.json()
  assert.equal(value.error, null)
  assert.ok(value.parts.some(part => part.name === 'top'))
  assert.ok(value.assembly.plates.length > 0)
  assert.match(value.revision, /^[0-9a-f]{64}$/)

  const exported = await fetch(`${base}/api/export/table.dxf`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ project: tableProject() }),
  })
  assert.equal(exported.status, 200)
  assert.equal(exported.headers.get('content-type'), 'application/dxf')
  assert.match(exported.headers.get('content-disposition'), /attachment/)
  assert.match(await exported.text(), /SECTION\n2\nHEADER/)
})

test('server rejects malformed requests without leaking them into static handling', async () => {
  const malformed = await fetch(`${base}/api/preview/table`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: '{',
  })
  assert.equal(malformed.status, 400)
  assert.equal((await malformed.json()).error.code, 'invalid-json')

  const unknownField = await fetch(`${base}/api/preview/table`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ project: { ...tableProject(), surprise: true } }),
  })
  assert.equal(unknownField.status, 400)
  assert.equal((await unknownField.json()).error.code, 'unknown-field')

  const unknownApi = await fetch(`${base}/api/not-real`)
  assert.equal(unknownApi.status, 404)
  assert.equal((await unknownApi.json()).error.code, 'not-found')
  assert.equal((await fetch(`${base}/`, { method: 'POST' })).status, 405)
})
