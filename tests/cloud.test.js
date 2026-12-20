import test from 'node:test'
import assert from 'node:assert/strict'
import { emptyWorkspace, localWorkspace, guestKey, cloudStore, syncQueue } from '../src/workspace.js'
const owner = '11111111-1111-4111-8111-111111111111'
const auth = {
  getSession: async () => ({ data: { session: { user: { id: owner }, access_token: 'fixture' } } }),
}
const url = 'https://example.invalid/rest/v1'
test('全新工作区不加载旧版浏览器赛事', () => {
  const g = localWorkspace({
    getItem(k) {
      assert.equal(k, guestKey)
      return null
    },
  })
  assert.equal(g.events[0].groups[0].players.length, 0)
  assert.equal(g.events[0].groups[0].rounds.length, 0)
})
test('按账号保存、读取和检查并发版本，忽略旧记录', async () => {
  let row
  const store = cloudStore(auth, owner, url, async (path, { headers, method, body }) => {
    assert.equal(headers.Authorization, 'Bearer fixture')
    if (path.includes('weiqi_access_v1')) return Response.json([{ owner, secured: true }])
    if (method === 'POST') {
      assert.equal(JSON.parse(body).owner, owner)
      row = { ...JSON.parse(body), revision: 1 }
      return Response.json([{ revision: 1 }])
    }
    assert.ok(path.includes('owner=eq.' + owner + '&id=eq.' + owner))
    if (method === 'GET') return Response.json(row ? [row] : [])
    assert.equal(method, 'PATCH')
    if (!path.includes('revision=eq.' + row.revision + '&')) return Response.json([])
    row = { ...row, ...JSON.parse(body), revision: row.revision + 1 }
    return Response.json([{ revision: row.revision }])
  })
  const { state, revision } = await store.load()
  assert.equal(revision, 0)
  state.events[0].name = '司南杯'
  assert.equal(await store.save(state, 0), 1)
  assert.deepEqual((await store.load()).state, state)
  assert.equal(await store.save(state, 1), 2)
  await assert.rejects(store.save(state, 1), { status: 409 })
  row.data = { group: 'old' }
  await assert.rejects(store.load(), { status: 422 })
})
test('拒绝未启用行级权限、账号变化及异主响应', async () => {
  let queries = 0
  const unsafe = cloudStore(auth, owner, url, async () => {
    queries++
    return Response.json([{ owner, secured: false }])
  })
  await assert.rejects(unsafe.load(), { status: 403 })
  await assert.rejects(unsafe.save(emptyWorkspace(), 0), { status: 403 })
  assert.equal(queries, 2)
  await assert.rejects(cloudStore(auth, owner.replace('1', '2'), url, () => assert.fail()).load(), {
    status: 401,
  })
  const other = cloudStore(auth, owner, url, async (path) =>
    Response.json(
      path.includes('access')
        ? [{ owner, secured: true }]
        : [
            {
              owner: 'other',
              id: owner,
              revision: 1,
              data: { kind: 'sinan.workspace.v2', workspace: emptyWorkspace() },
            },
          ],
    ),
  )
  await assert.rejects(other.load(), { status: 422 })
})
test('快速连续登分合并保存，失败重试保留最新状态', async () => {
  const writes = [],
    updates = []
  let fail = true
  const q = syncQueue(
    {
      async save(s, r) {
        writes.push([s, r])
        if (fail && r === 1) throw Error('断网')
        return r + 1
      },
    },
    0,
    (x) => updates.push(x),
  )
  const done = q.change(1)
  q.change(2)
  q.change(3)
  await done
  assert.deepEqual(writes, [
    [1, 0],
    [3, 1],
  ])
  assert.equal(updates.at(-1).error, '断网')
  assert.equal(q.dirty(), true)
  q.change(4)
  fail = false
  await q.retry()
  assert.deepEqual(writes.at(-1), [4, 1])
  assert.equal(q.dirty(), false)
  q.stop()
  await q.change(5)
  assert.equal(writes.length, 3)
})
