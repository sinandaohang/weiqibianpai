import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  active,
  boardResult,
  complete,
  createRound,
  drawNumbers,
  maxRounds,
  newGroup,
  person,
  record,
  standings,
  teamRanks,
  winner,
} from '../src/engine.js'
import { demo, validate, parseNames } from '../src/data.js'
import { readJet } from '../src/jet.js'
const group = (n, opts = {}) =>
  newGroup({ players: Array.from({ length: n }, (_, i) => person('选手' + (i + 1), i + 1)), ...opts })
function play(g, result = 'A') {
  const rr = createRound(g)
  g.rounds.push(rr)
  rr.forEach((m, i) => {
    if (!m.result) record(g, g.rounds.length - 1, i, result)
  })
  return rr
}
test('3–32 人单、双循环含换先与轮空', () => {
  for (let n = 3; n <= 32; n++) {
    for (const format of ['single', 'double']) {
      const g = group(n, { format }),
        seen = new Set()
      for (let i = 0; i < maxRounds(g); i++) {
        const r = createRound(g)
        assert.equal(new Set(r.flatMap((m) => [m.a, m.b]).filter(Boolean)).size, n)
        for (const { a, b } of r) {
          if (!a || !b) continue
          const k = format === 'single' ? [a, b].sort().join() : [a, b].join()
          assert.ok(!seen.has(k))
          seen.add(k)
        }
        r.forEach((m) => {
          if (!m.result) m.result = 'A'
        })
        g.rounds.push(r)
      }
      assert.equal(seen.size, (n * (n - 1)) / (format === 'single' ? 2 : 1))
    }
  }
})
test('奇数与偶数积分编排，不重遇且不重复轮空', () => {
  for (const next of ['near', 'floatHalf'])
    for (const n of [7, 8, 11, 16, 33, 100, 151]) {
      const g = group(n, { next }),
        seen = new Set()
      for (let t = 0; t < Math.min(n - 2, 7); t++) {
        const r = play(g, t % 3 ? 'B' : 'A')
        assert.equal(new Set(r.flatMap((m) => [m.a, m.b]).filter(Boolean)).size, n)
        for (const m of r) {
          const k = [m.a, m.b].sort().join()
          assert.ok(!seen.has(k))
          seen.add(k)
        }
      }
    }
})
test('强制同队回避不能满足时报错，禁止配对和指定台次', () => {
  const g = group(8, { avoid: 'hard' })
  g.players.forEach((p, i) => (p.team = i < 5 ? 'A' : 'B'))
  assert.throws(() => createRound(g), /无法完整配对/)
  g.players[4].team = 'B'
  g.bans = [[1, 5]]
  g.fixed = [[2, 7]]
  const r = createRound(g)
  assert.deepEqual([r[0].a, r[0].b], [2, 7])
  for (const { a, b } of r) {
    assert.notEqual(g.players[a - 1].team, g.players[b - 1].team)
    assert.notEqual([a, b].sort().join(), '1,5')
  }
})
test('不完整轮次不得晋级、锁定和抽签保护', () => {
  const g = group(4)
  g.rounds = [createRound(g)]
  assert.throws(() => createRound(g))
  assert.throws(() => drawNumbers(g, 'random', 'off'))
  g.closed = true
  assert.throws(() => record(g, 0, 0, 'A'))
})
test('弃权、退赛、复赛与轮空补分', () => {
  const g = group(7, { auto: 1, comp: 'plus' })
  const rr = play(g)
  record(g, 0, 0, 'af')
  assert.equal(standings(g).find((x) => x.byes).opp, 1)
  g.players[2].out = true
  const r = createRound(g).flatMap((m) => [m.a, m.b])
  assert.ok(!r.includes(rr[0].a) && !r.includes(3))
  g.players[2].out = false
  assert.ok(
    createRound(g)
      .flatMap((m) => [m.a, m.b])
      .includes(3),
  )
})
test('单败晋级、季军赛及决赛名次', () => {
  for (let n = 3; n < 22; n++) {
    const g = group(n, { format: 'ko', bronze: true })
    for (let i = 0; i < maxRounds(g); i++) play(g)
    const s = standings(g)
    assert.equal(s[0].no, winner(g.rounds.at(-1)[0]))
    assert.equal(s[1].rank, 2)
    if (n >= 4) assert.equal(s[2].rank, 3)
  }
})
test('定台交叉先后手及局分', () => {
  const g = group(4, { mode: 'fixed', boards: 3 })
  g.rounds.push(createRound(g))
  const m = g.rounds[0][0]
  record(g, 0, 0, 'A', 0)
  record(g, 0, 0, 'A', 1)
  assert.equal(m.result, '')
  record(g, 0, 0, 'B', 2)
  assert.deepEqual(boardResult(g, m), { scores: [2, 4], result: 'B' })
  assert.equal(standings(g)[0].board, 4)
})
test('两队全队轮赛与团体名次', () => {
  const g = group(12, { format: 'cross', mode: 'sum' })
  g.players.forEach((p, i) => (p.team = i < 6 ? '甲' : '乙'))
  const seen = new Set()
  for (let i = 0; i < 6; i++) for (const m of play(g)) seen.add([m.a, m.b].sort().join())
  assert.equal(seen.size, 36)
  assert.equal(teamRanks(g).length, 2)
})
test('备份往返、错误文件与 CSV', () => {
  assert.deepEqual(validate(JSON.parse(JSON.stringify(demo()))), demo())
  const b = demo()
  b.events[0].groups[0].rounds[0][0].a = 2222
  assert.throws(() => validate(b))
  assert.throws(() => readJet(new Uint8Array(8)))
  const r = parseNames('姓名,单位,段级位,等级分\n甲,一队,3段,1600\n乙\t二队', 2)
  assert.equal(r.length, 2)
  assert.equal(r[0].rating, 1600)
  assert.equal(r[1].no, 3)
})
test('等级分对等和按名次自动停赛', () => {
  const g = group(8, { quitMode: 'top', quitFrom: 2, quitValue: 1 })
  g.players.forEach((p) => (p.rating = 2000))
  play(g)
  const s = standings(g)
  assert.equal(s[0].delta, 8.5)
  assert.equal(s.at(-1).delta, -8.5)
  const r = createRound(g)
  assert.equal(r.length, 2)
})
test('首轮 8 人淘汰赛种子对位', () => {
  const g = group(8, { format: 'ko' })
  assert.deepEqual(
    createRound(g).map((x) => [x.a, x.b]),
    [
      [1, 8],
      [5, 4],
      [3, 6],
      [7, 2],
    ],
  )
})
test('直胜在未全部相遇时不启用，名次允许并列', () => {
  const g = group(6, { breaks: ['direct'] })
  play(g, 'D')
  assert.ok(standings(g).every((p) => p.direct === 0 && p.rank === 1))
})
test('定台制独立局分及首台成绩', () => {
  const g = group(2, { mode: 'fixed', boards: 3, boardWin: 1, boardDraw: 0.5, boardLoss: 0 })
  g.rounds = [createRound(g)]
  for (let k = 0; k < 3; k++) record(g, 0, 0, 'A', k)
  const a = standings(g)[0]
  assert.deepEqual([a.points, a.board, a.lead, a.leadRate], [2, 2, 1, 100])
})

test('旧备份保持编号排序，非法同分排序被拒绝', () => {
  const d = demo(),
    g = d.events[0].groups[0]
  delete g.pairSort
  validate(d)
  assert.equal(g.pairSort, 'number')
  g.pairSort = 'bad'
  assert.throws(() => validate(d), /备份/)
})
test('拦腰按编号、上轮对手分或名次排序，重算不改变既有成绩', () => {
  const g = group(12, {
    float: false,
    balance: 'round',
    next: 'half',
    breaks: ['wins', 'backWins', 'opp'],
  })
  for (let i = 0; i < 3; i++) {
    const rr = createRound(g)
    g.rounds.push(rr)
    rr.forEach((m, j) => record(g, i, j, ['A', 'B', 'D', 'B', 'A', 'A'][(j + i) % 6]))
  }
  const original = structuredClone(g)
  const preview = (pairSort) =>
    createRound({ ...g, pairSort })
      .slice(0, 2)
      .map((m) => [m.a, m.b])
  assert.deepEqual(preview('number'), [
    [6, 1],
    [9, 8],
  ])
  assert.deepEqual(preview('opp'), [
    [9, 1],
    [6, 3],
  ])
  assert.deepEqual(preview('rank'), [
    [9, 1],
    [8, 6],
  ])
  assert.deepEqual(g, original)
})

test('试验拦腰在不同历史、奇偶人数和先后手设置下配对完整且不重遇', () => {
  let seed = 51233
  const pick = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return ['A', 'B', 'D'][seed % 3]
  }
  for (const n of [13, 14, 25, 26, 37, 38]) {
    for (const balance of ['avoid', 'balance']) {
      for (const pairSort of ['number', 'rank', 'opp']) {
        const g = group(n, {
          limit: 8,
          first: 'half',
          next: 'floatHalf',
          balance,
          pairSort,
          bans: [[1, 2]],
          avoid: 'hard',
        })
        g.players.forEach((p, i) => (p.team = 'T' + (i % 7)))
        const seen = new Set(['1:2'])
        for (let k = 0; k < 8; k++) {
          const rr = createRound(g)
          assert.equal(rr.length, Math.ceil(n / 2))
          assert.equal(new Set(rr.flatMap((m) => [m.a, m.b]).filter(Boolean)).size, n)
          g.rounds.push(rr)
          rr.forEach(({ a, b }, i) => {
            if (b) assert.notEqual((a - 1) % 7, (b - 1) % 7)
            const key = [a, b || 0].sort((a, b) => a - b).join(':')
            assert.ok(!seen.has(key))
            seen.add(key)
            if (b) record(g, k, i, pick())
          })
        }
      }
    }
  }
})
