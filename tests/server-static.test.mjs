import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { once } from 'node:events'
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { createServer as createViteServer } from 'vite'

let vite
let server
let root
let baseUrl

before(async () => {
  root = await mkdtemp(join(tmpdir(), 'welding-static-'))
  await mkdir(join(root, 'assets'))
  await writeFile(join(root, 'index.html'), '<!doctype html><title>Welding</title>')
  await writeFile(join(root, 'assets', 'app.js'), 'export const ready = true\n')
  vite = await createViteServer({ appType: 'custom', logLevel: 'silent', server: { middlewareMode: true } })
  const module = await vite.ssrLoadModule('/server/server.ts')
  server = module.createApplicationServer(root)
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  baseUrl = `http://127.0.0.1:${address.port}`
})

after(async () => {
  if (server?.listening) await new Promise(resolve => server.close(resolve))
  await vite?.close()
  if (root) await rm(root, { recursive: true, force: true })
})

test('static server serves only the root entry point and real built files', async () => {
  const rootResponse = await fetch(`${baseUrl}/`)
  assert.equal(rootResponse.status, 200)
  assert.match(rootResponse.headers.get('content-type'), /^text\/html/)
  assert.match(await rootResponse.text(), /Welding/)

  const head = await fetch(`${baseUrl}/`, { method: 'HEAD' })
  assert.equal(head.status, 200)
  assert.equal(await head.text(), '')

  const asset = await fetch(`${baseUrl}/assets/app.js`)
  assert.equal(asset.status, 200)
  assert.match(asset.headers.get('cache-control'), /immutable/)
  assert.match(await asset.text(), /ready/)

  const missing = await fetch(`${baseUrl}/missing.js`)
  assert.equal(missing.status, 404)
  assert.equal(await missing.text(), 'Not found\n')

  const clientPath = await fetch(`${baseUrl}/tools`)
  assert.equal(clientPath.status, 404)
})
