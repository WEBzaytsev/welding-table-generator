import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { createServer } from 'vite'

let server, jobs
before(async () => {
  server = await createServer({ appType: 'custom', logLevel: 'silent', server: { middlewareMode: true } })
  jobs = await server.ssrLoadModule('/server/jobs.ts')
})
after(async () => { await server?.close() })

test('only a completed nesting job with the same project revision is reusable', () => {
  assert.equal(jobs.isReusableNestingJob({ revision: 'same', status: 'done' }, 'same'), true)
  for (const job of [
    { revision: 'other', status: 'done' },
    { revision: 'same', status: 'running' },
    { revision: 'same', status: 'paused' },
    { revision: 'same', status: 'error' },
  ]) assert.equal(jobs.isReusableNestingJob(job, 'same'), false)
})

test('ordinary cleanup preserves completed jobs and forced recalculation deletes them', () => {
  assert.equal(jobs.shouldDeleteNestingJob({ status: 'done' }), false)
  assert.equal(jobs.shouldDeleteNestingJob({ status: 'done' }, true), true)
  for (const status of ['running', 'pausing', 'paused', 'error']) assert.equal(jobs.shouldDeleteNestingJob({ status }), true)
})
