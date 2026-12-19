'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const Go = require('./engine')
const { neonEvents } = require('./src/neon-events')
const { checkCloud } = require('./src/cloud-check')
const owner = crypto.randomUUID()
const id = crypto.randomUUID()
const base = 'https://example.invalid/neondb/rest/v1'
const ok = (rows) => Response.json(rows)
const ready = () => ok([{ owner, secured: true }])
const api = (request) => (method, body) => neonEvents(base, 'test', owner, method, body, request)
test('Neon 创建、更新、读回、清理均使用登录令牌和原版本', async () => {
  const rows = []
  const errors = []
  const events = api(async (path, options) => {
    try {
      assert.equal(options.headers.Authorization, 'Bearer test')
      assert.equal(options.redirect, 'error')
      if (path.startsWith(base + '/weiqi_access_v1?')) return ready()
      const url = new URL(path)
      assert.equal(url.pathname, '/neondb/rest/v1/weiqi_tournaments_v1')
      const data = options.body && JSON.parse(options.body)
      const filter = url.searchParams
      if (options.method !== 'POST') assert.equal(filter.get('owner'), 'eq.' + owner)
      if (options.method === 'GET') return ok(rows)
      assert.equal(options.headers.Prefer, 'return=representation')
      if (options.method === 'POST') {
        assert.equal(data.owner, owner)
        assert.equal(data.revision, undefined)
        rows.push({ ...data, revision: 1 })
        return ok([{ revision: 1 }])
      }
      assert.equal(filter.get('id'), 'eq.' + rows[0].id)
      assert.equal(filter.get('revision'), 'eq.' + rows[0].revision)
      if (options.method === 'PATCH') {
        assert.deepEqual(Object.keys(data), ['data'])
        rows[0].data = data.data
        rows[0].revision++
        return ok([{ revision: rows[0].revision }])
      }
      assert.equal(options.method, 'DELETE')
      return ok([{ revision: rows.pop().revision }])
    } catch (err) { errors.push(err); return new Response(null, { status: 500 }) }
  })
  await checkCloud(events, () => {}).catch(e => { throw errors[0] || e })
  assert.equal(rows.length, 0)
})
test('身份或 RLS 未确认时不请求赛事表', async () => {
  for (const state of [[], [{ owner, secured: false }], [{ owner: id, secured: true }]]) {
    let calls = 0
    await assert.rejects(api(async () => { calls++; return ok(state) })('GET'), { status: 403 })
    assert.equal(calls, 1)
  }
  await assert.rejects(api(async () => new Response(null, {status:401}))('GET'), /JWKS/)
})
test('Neon 对空更新、版本冲突、跨账号数据均拒绝使用', async () => {
  const mock = (response) => api(async p => p.includes('weiqi_access') ? ready() : response)
  await assert.rejects(mock(ok([]))('DELETE', { id, revision: 1 }), {status:409})
  await assert.rejects(mock(new Response(null, {status:409}))('DELETE', { id, revision: 1 }), {status:409})
  await assert.rejects(mock(ok([{ owner: id, id, data: Go.defaults(), revision: 1 }]))('GET'), {status:403})
  await assert.rejects(mock(ok([]))('PUT', { id, revision: 1, data: {} }), {status:400})
})
