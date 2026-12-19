'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { Readable } = require('node:stream')
const G = require('./engine')
const { handler } = require('./server')
const { readPairs, readYunShe, compare } = require('./yunshe')
function event(n, options = {}) {
  return {
    ...G.defaults(),
    name: '测试赛',
    players: Array.from({ length: n }, (_, i) => ({
      id: i + 1,
      name: '棋手' + (i + 1),
      team: '',
      level: '',
    })),
    ...options,
  }
}
function record(g) {
  const games = G.arrange(g)
  for (const m of games) if (m.w) m.r = 'B'
  g.rounds.push(games)
  assert.ok(G.valid(g))
  return games
}
test('首轮拦腰、首尾、邻近与先后手', () => {
  const pairs = (g) => G.arrange(g).map((x) => [x.b, x.w])
  assert.deepEqual(pairs(event(5)), [
    [1, 4],
    [5, 2],
    [3, 0],
  ])
  assert.deepEqual(pairs(event(6, { first: 'ends' })), [
    [1, 6],
    [5, 2],
    [3, 4],
  ])
  assert.deepEqual(pairs(event(4, { first: 'near', firstColor: 'high' })), [
    [2, 1],
    [4, 3],
  ])
})
test('积分编排无重复对手、无重复轮空，待录分阻止下一轮', () => {
  for (const n of [3, 4, 5, 6, 7, 8, 9, 10, 16, 33, 64, 121]) {
    const g = event(n, { limit: Math.min(9, n - 1 + (n % 2)) })
    const seen = new Set()
    for (let k = 0; k < g.limit; k++) {
      const ids = []
      for (const { b, w } of record(g)) {
        const key = [b, w].sort().join()
        assert.ok(!seen.has(key))
        seen.add(key)
        ids.push(b)
        if (w) ids.push(w)
      }
      assert.equal(new Set(ids).size, n)
    }
    assert.throws(() => G.arrange(g))
  }
  const g = event(6)
  g.rounds.push(G.arrange(g))
  assert.throws(() => G.arrange(g), /录完/)
})
test('同队强制回避与尽量回避，退赛和弃权后禁轮空', () => {
  const g = event(6, { teamMode: 'strict' })
  g.players.forEach((p) => (p.team = '甲'))
  assert.throws(() => G.arrange(g), /强制/)
  g.teamMode = 'soft'
  const r = record(g)
  r[0].r = 'WF'
  g.banWalkover = 'yes'
  g.players[5].out = true
  const next = record(g)
  assert.ok(next.every((m) => m.b !== 6 && m.w !== 6))
  assert.notEqual(next.find((m) => !m.w).b, r[0].b)
})
test('单双循环每对相遇，次回合交换先后手', () => {
  for (let n = 2; n <= 16; n++) {
    const g = event(n, { format: 'double' })
    const meetings = new Set()
    for (let j = 0; j < G.limit(g); j++) {
      const round = record(g)
      const ids = round.flatMap((m) => [m.b, m.w]).filter(Boolean)
      assert.equal(new Set(ids).size, n)
      for (const { b, w } of round)
        if (w) {
          assert.ok(!meetings.has(b + '-' + w))
          if (j >= G.limit(g) / 2) assert.ok(meetings.has(w + '-' + b))
          meetings.add(b + '-' + w)
        }
    }
    assert.equal(meetings.size, n * (n - 1))
  }
})
test('总得分、累进分、胜对手分、轮空、直胜', () => {
  const g = event(3, { bye: 0, byeMode: 'inclusive', order: ['score', 'direct'] })
  g.rounds = [
    [
      { b: 1, w: 2, r: 'B' },
      { b: 3, w: 0, r: 'bye' },
    ],
    [
      { b: 2, w: 3, r: 'B' },
      { b: 1, w: 0, r: 'bye' },
    ],
  ]
  const one = () => G.standings(g).find((x) => x.id === 1)
  assert.equal(one().sos, 3)
  assert.equal(one().winSOS, 2)
  assert.equal(one().direct, 2)
  assert.equal(one().total, 3)
  assert.equal(one().progressive, 4)
  g.totalMode = 'progressive'
  assert.equal(one().total, 4)
  g.totalMode = 'rounds'
  assert.equal(one().total, 1.5)
  assert.equal(G.standings(g, 1)[0].score, 2)
})
test('导入名单对阵严格校验台次、缺席和重复编号', () => {
  const g = event(5)
  const list = readPairs(g, '台号,黑,白\n1,1,4\n2,5,2\n3,3,0')
  assert.deepEqual(list, G.arrange(g))
  assert.throws(() => readPairs(g, '1,1,1'))
  assert.throws(() => readPairs(g, '1,1,2'))
  assert.throws(() => readYunShe(new ArrayBuffer(4096)))
  g.rounds = [list]
  assert.equal(compare(g)[0].exact, 3)
  list[0].w = 5
  assert.ok(!G.valid(g))
})
test('API 验证身份，按用户隔离，拒绝过期版本和非法写入', async () => {
  const db = new Map()
  const router = handler(
    {
      list: async (owner) => [...db.values()].filter((row) => row.owner === owner),
      change: async (owner, id, revision, data) => {
        const row = db.get(id)
        if (row && (row.owner !== owner || row.revision !== revision)) return
        if (data) db.set(id, { owner, id, data, revision: revision + 1 })
        else db.delete(id)
        return { revision: revision + 1 }
      },
    },
    async (key) => (['A', 'B'].includes(key) ? key : null),
  )
  async function request(key, method = 'GET', payload) {
    const req = Object.assign(Readable.from(payload ? [JSON.stringify(payload)] : []), {
      method,
      url: '/api/events',
      headers: { authorization: 'Bearer ' + key, 'content-type': 'application/json' },
    })
    const res = {
      setHeader() {},
      writeHead(code) {
        this.code = code
      },
      end(data) {
        this.body = JSON.parse(data)
      },
    }
    await router(req, res)
    return res
  }
  const data = event(4),
    payload = { id: crypto.randomUUID(), data, revision: 0 }
  assert.equal((await request('bad')).code, 401)
  assert.equal((await request('A', 'PUT', payload)).code, 200)
  assert.equal((await request('A', 'PUT', payload)).code, 409)
  payload.revision = 1
  assert.equal((await request('B', 'DELETE', payload)).code, 409)
  assert.equal((await request('B')).body.length, 0)
  assert.equal((await request('A')).body.length, 1)
  assert.equal((await request('A', 'PUT', { ...payload, data: {} })).code, 400)
  assert.equal((await request('A', 'DELETE', payload)).code, 200)
})
if (process.env.YUNSHE_SAMPLE)
  test('云蛇 3.992 随附样例的围棋组', () => {
    const buf = require('node:fs').readFileSync(process.env.YUNSHE_SAMPLE)
    const g = readYunShe(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length))
      .find((x) => x.name === '围棋')
      .load()
    const records = compare(g)
    console.table(
      records.map(({ round, total, exact, opponents }) => ({ round, total, exact, opponents })),
    )
    assert.equal(g.players.length, 36)
    assert.equal(records[2].parameters.priority, 1)
    assert.equal(records[2].parameters.move, true)
    assert.equal(records[2].scoreDifferences.length, 30)
    assert.equal(records[7].scoreDifferences.length, 0)
    assert.deepEqual(
      records.map((x) => x.total),
      [17, 17, 17, 17, 17, 17, 17, 18],
    )
    assert.deepEqual(
      records.slice(0, 2).map((x) => x.exact),
      [17, 17],
    )
    if (process.env.REQUIRE_PARITY === '1')
      assert.ok(
        records.every((x) => x.total === x.exact),
        '仍有台次与云蛇不一致',
      )
  })

test('账号自检创建、保存、核对、清理且不碰已有赛事', async () => {
  const { checkCloud } = require('./src/cloud-check')
  const original = { id: 'existing', revision: 1, data: event(8) }
  let rows = [original]
  const calls = []
  let corrupt = false
  async function api(method, body) {
    calls.push(method)
    if (method === 'GET') {
      const copy = structuredClone(rows)
      if (corrupt && copy[1]) copy[1].data.rounds[0][0].r = 'W'
      return copy
    }
    assert.notEqual(body.id, original.id)
    const old = rows.find((row) => row.id === body.id)
    assert.equal(body.revision, old?.revision || 0)
    rows = rows.filter((row) => row.id !== body.id)
    if (method === 'PUT') {
      assert.ok(G.valid(body.data))
      rows.push({ ...structuredClone(body), revision: body.revision + 1 })
    }
    return { revision: body.revision + 1 }
  }
  await checkCloud(api, () => {})
  assert.deepEqual(rows, [original])
  assert.deepEqual(calls, ['GET', 'PUT', 'PUT', 'GET', 'GET', 'DELETE', 'GET'])
  corrupt = true
  await assert.rejects(
    checkCloud(api, () => {}),
    /不符/,
  )
  assert.deepEqual(rows, [original])
})
test('对照区分整台换位、交换黑白及对手变动，不修改对阵', () => {
  const g = event(6)
  const round = record(g)
  const [a, b, c] = round
  round.splice(0, 3, b, a, { b: c.w, w: c.b, r: 'W' })
  const previous = structuredClone(g)
  const report = compare(g)[0]
  assert.equal(report.exact, 0)
  assert.equal(report.opponents, 3)
  assert.deepEqual(
    report.diffs.map((x) => x[5]),
    ['台号不同', '台号不同', '黑白互换'],
  )
  assert.deepEqual(g, previous)
  ;[a.w, b.w] = [b.w, a.w]
  assert.equal(compare(g)[0].opponents, 1)
})
