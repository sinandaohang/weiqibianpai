import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createRound, newGroup, person, standings, record, maxRounds } from '../src/engine.js'
import { execFileSync, spawnSync } from 'node:child_process'
import { readJet } from '../src/jet.js'
import { validate } from '../src/data.js'
import calendars from '../src/calendars.js'
import { replay, auditMoves } from '../src/replay.js'
import { audit } from '../research/audit.js'

const refs = JSON.parse(fs.readFileSync(new URL('../research/reference.json', import.meta.url)))
for (const [id, format, n, limit] of [
  [3, 'single', 9, 9],
  [4, 'double', 9, 18],
  [8, 'single', 20, 19],
  [5, 'swiss', 12, 3],
  [1, 'swiss', 33, 9],
  [9, 'swiss', 9, 1],
]) {
  test('样例第 ' + id + ' 组，逐轮台号与先后手', () => {
    const ref = refs[id]
    const g = newGroup({
      format,
      limit,
      players: Array.from({ length: n }, (_, i) => person('P' + (i + 1), i + 1)),
      color: id === 1 ? 'alt' : 'small',
      first: id === 1 ? 'half' : 'near',
      balance: id === 1 ? 'avoid' : 'balance',
      next: id === 1 ? 'floatHalf' : 'near',
      win: ref.win,
      draw: ref.draw,
      bye: ref.win,
      breaks:
        id === 3
          ? ['foul', 'direct', 'reversePts', 'backWins', 'back']
          : id === 4
            ? ['direct']
            : ['opp', 'wins', 'foul', 'reverse'],
    })
    for (const [round, r] of ref.rounds.slice(0, limit).entries()) {
      if (id === 1) {
        // Reproduce the entry list independently of the expected boards.
        if (round === 7) for (const no of [34, 35, 36]) g.players.push(person('P' + no, no))
        if (round > 0) g.balance = ['balance', 'avoid'][ref.rules[round][1]]
      }
      const rr = createRound(g)
      assert.deepEqual(
        rr.map((m) => [m.a, m.b]),
        r.map((x) => x.slice(0, 2)),
      )
      g.rounds.push(rr)
      rr.forEach((m, i) => {
        if (m.a && m.b && r[i][2])
          record(g, g.rounds.length - 1, i, { 1: 'A', 2: 'B', 3: 'D', 6: 'af' }[r[i][2]])
      })
    }
    if ([1, 9].includes(id)) return
    for (const p of standings(g)) {
      const [opp, prog, total, rank] = ref.totals[p.no]
      assert.deepEqual(
        [p.opp, p.prog, p.total],
        [opp, prog, total],
        JSON.stringify({ id, no: p.no, got: [p.opp, p.prog, p.total], expected: [opp, prog, total] }),
      )
      if ([3, 4, 5].includes(id)) assert.equal(p.rank, rank)
    }
  })
}
const exe = new URL('../../ysbsbpSetup-3.992.exe', import.meta.url)
test(
  '从 NSIS 直接提取事例.ysbs，验证名单、轮次、名次和成绩',
  { skip: !fs.existsSync(exe) || spawnSync('7z', ['i']).status !== 0 },
  () => {
    const source = execFileSync('7z', ['x', '-so', decodeURIComponent(exe.pathname), '-ir!*.ysbs'], {
      maxBuffer: 5000000,
    })
    const data = readJet(source)
    assert.equal(data.length, 10)
    const trial = replay(data[0].group, data[0].roundRules, 'floatHalf')
    assert.deepEqual(trial, audit(1, 'floatHalf'))
    assert.deepEqual(
      trial.map((r) => r.exact),
      [17, 17, 17, 17, 17, 17, 17, 18, 18],
    )
    assert.deepEqual(
      data.map((x) => x.group.rounds.length),
      [9, 3, 9, 18, 3, 2, 0, 0, 0, 0],
    )
    assert.equal(data.filter((x) => !!x.reason).length, 4)
    validate({
      v: 1,
      ei: 0,
      gi: 0,
      templates: [],
      events: [{ name: '样例', place: '', date: '', groups: data.map((x) => x.group) }],
    })
    for (const [id, count, perSide] of [
      [1, 303, 20],
      [2, 168, 7],
      [5, 36, 2],
    ]) {
      const item = data[id - 1]
      const checks = auditMoves(item.group, item.recordedMoves)
      assert.deepEqual(
        ['known', 'correct', 'up', 'down'].map((k) => checks.reduce((s, x) => s + x[k], 0)),
        [count, count, perSide, perSide],
      )
    }
    const teams = data[1].group
    assert.equal(teams.mode, 'fixed')
    assert.equal(teams.players.length, 56)
    assert.equal(teams.boards, 2)
    assert.deepEqual(
      teams.rounds.map((r) =>
        r.map((m) => [m.a, m.b, m.games.map((v) => ['', 'A', 'B', 'D'].indexOf(v))]),
      ),
      refs[2].rounds.map((r) => r.map(([a, b, , scores]) => [a, b, scores])),
    )
    for (const index of [0, 1, 2]) {
      const actual = createRound({ ...teams, rounds: teams.rounds.slice(0, index) })
      assert.deepEqual(
        actual.map((m) => [m.a, m.b]),
        refs[2].rounds[index].map((x) => x.slice(0, 2)),
      )
    }
    for (const id of [2, 3, 4, 5, 6]) {
      const { group } = data[id - 1]
      for (const p of standings(group))
        assert.deepEqual([p.opp, p.prog, p.total, p.rank], refs[id].totals[p.no])
    }
  },
)

function cross(teams, size) {
  return newGroup({
    format: 'cross',
    mode: 'sum',
    method: 'total',
    breaks: [],
    players: Array.from({ length: teams * size }, (_, i) =>
      person('P' + (i + 1), i + 1, 'T' + Math.floor(i / size)),
    ),
  })
}
test('第 6 组独立生成 10 轮，前两轮按原表登分核对 20 人名次', () => {
  const g = cross(2, 10)
  refs[6].rounds.forEach((row, r) => {
    const rr = createRound(g)
    assert.deepEqual(
      rr.map((m) => [m.a, m.b]),
      row.map((x) => x.slice(0, 2)),
    )
    g.rounds.push(rr)
    // Rounds 3..10 were scheduled but not scored. Dummy draws only advance the calendar.
    rr.forEach((m, i) => record(g, r, i, ['D', 'A', 'B', 'D'][row[i][2]]))
    if (r === 1)
      for (const p of standings(g))
        assert.deepEqual([p.opp, p.prog, p.total, p.rank], refs[6].totals[p.no])
  })
})
test('全部查表赛程都恰好覆盖每对跨队对手一次，且支持非连续编号', () => {
  for (const key of Object.keys(calendars)) {
    const [n, m] = key.split('-').map(Number),
      g = cross(n, m)
    const opponents = new Set()
    for (const p of g.players) p.no = p.no * 3 + 1
    g.players.reverse()
    assert.equal(maxRounds(g), (n - 1) * m)
    while (g.rounds.length < maxRounds(g)) {
      const rr = createRound(g)
      assert.equal(new Set(rr.flatMap((x) => [x.a, x.b])).size, n * m)
      for (const x of rr) {
        const [a, b] = [x.a, x.b].map((id) => g.players.find((p) => p.no === id))
        assert.notEqual(a.team, b.team)
        opponents.add([x.a, x.b].sort().join())
        x.result = 'D'
      }
      g.rounds.push(rr)
    }
    assert.equal(opponents.size, (n * (n - 1) * m * m) / 2)
  }
})
test(
  '直接读取安装包 Dks.ini，按队号及队内序号核对所有台次',
  { skip: !fs.existsSync(exe) || spawnSync('7z', ['i']).status !== 0 },
  () => {
    const source = execFileSync('7z', [
      'x',
      '-so',
      decodeURIComponent(exe.pathname),
      'Dks.ini',
    ]).toString('ascii')
    const keys = []
    let count = 0
    for (const part of source.split('[D').slice(1)) {
      const [key, lines, ...rounds] = part.trim().split(/\r?\n/)
      const [n, m] = key.slice(0, -1).split('-').map(Number),
        g = cross(n, m)
      keys.push(key.slice(0, -1))
      assert.equal(lines, 'SUML=' + maxRounds(g))
      assert.equal(rounds.length, maxRounds(g))
      for (const line of rounds) {
        const expected = line
          .split('=')[1]
          .split(';')
          .map((pair) =>
            pair.split('-').map((tag) => (tag.charCodeAt(0) - 65) * m + Number(tag.slice(1))),
          )
        const rr = createRound(g)
        assert.deepEqual(
          rr.map((x) => [x.a, x.b]),
          expected,
        )
        count += rr.length
        g.rounds.push(rr.map((x) => ({ ...x, result: 'A' })))
      }
    }
    assert.deepEqual(keys.sort(), Object.keys(calendars).sort())
    assert.equal(count, 2327)
  },
)

test('第 2 组独立编排 56 队，分台登分后核对队级统计和名次', () => {
  const ref = refs[2]
  const g = newGroup({
    mode: 'fixed',
    boards: 2,
    boardWin: 1,
    boardDraw: 0.5,
    win: ref.win,
    draw: ref.draw,
    formula: 'teamStage',
    breaks: ['board', 'lead'],
    color: 'small',
    players: Array.from({ length: 56 }, (_, i) => person('T' + (i + 1), i + 1)),
  })
  for (const [i, row] of ref.rounds.entries()) {
    const rr = createRound(g)
    assert.deepEqual(
      rr.map((m) => [m.a, m.b]),
      row.map((x) => x.slice(0, 2)),
    )
    g.rounds.push(rr)
    row.forEach(([, , result, games], j) => {
      games.forEach((code, k) => record(g, i, j, ['', 'A', 'B', 'D'][code], k))
      assert.equal(rr[j].result, ['', 'A', 'B', 'D'][result])
    })
  }
  for (const p of standings(g)) assert.deepEqual([p.opp, p.prog, p.total, p.rank], ref.totals[p.no])
})

test('逐轮隔离回放，给定对手后独立重算 200 台先后手，保留对手差异', () => {
  const a = audit(1, 'half'),
    b = audit(2, 'near'),
    c = audit(5, 'near')
  assert.equal(a.length, 9)
  assert.deepEqual(
    a.slice(0, 2).map((r) => r.exact),
    [17, 17],
  )
  assert.ok(a.reduce((total, r) => total + r.exact, 0) >= 69)
  assert.ok(a.reduce((total, r) => total + r.opponents, 0) >= 78)
  const rows = [...a, ...b, ...c]
  assert.equal(
    rows.reduce((s, r) => s + r.known, 0),
    200,
  )
  for (const r of rows) assert.equal(r.correct, r.known)
  for (const r of [...b, ...c]) assert.equal(r.exact, r.desks)
})
test('旧版两队轮转可续排，修改历史对手造成冲突时停止', () => {
  const g = cross(2, 4)
  for (let i = 0; i < 2; i++)
    g.rounds.push(Array.from({ length: 4 }, (_, j) => ({ a: j + 1, b: 5 + ((j + i) % 4), result: 'A' })))
  assert.deepEqual(
    createRound(g).map((m) => [m.a, m.b]),
    [
      [1, 7],
      [8, 2],
      [3, 5],
      [6, 4],
    ],
  )
  ;[g.rounds[1][0].b, g.rounds[1][1].b] = [g.rounds[1][1].b, g.rounds[1][0].b]
  assert.throws(() => createRound(g), /历史对手/)
})

test('试验拦腰逐轮回放 155 台，按轮次设置先后手', () => {
  const rows = audit(1, 'floatHalf')
  assert.equal(rows.length, 9)
  assert.equal(
    rows.reduce((sum, r) => sum + r.desks, 0),
    155,
  )
  for (const r of rows) {
    assert.equal(r.exact, r.desks)
    assert.equal(r.opponents, r.desks)
    assert.deepEqual(r.differences, [])
  }
  const baseline = audit(1, 'half')
  assert.equal(
    baseline.reduce((sum, r) => sum + r.exact, 0),
    69,
  )
  for (const r of baseline) {
    assert.equal(r.differences.length, r.desks - r.exact)
    assert.equal(r.differences.filter((d) => d.reason === '对手不同').length, r.desks - r.opponents)
  }
})

test('只改变当轮原始对阵，回放仍按同一名单独立生成并识别换先和换台', () => {
  const g = newGroup({
    color: 'small',
    players: Array.from({ length: 6 }, (_, i) => person('P' + (i + 1), i + 1)),
  })
  const [a, b, c] = createRound(g)
  g.rounds = [[{ ...a, a: a.b, b: a.a }, c, b]]
  const before = structuredClone(g)
  const [row] = replay(g)
  assert.equal(row.exact, 0)
  assert.equal(row.opponents, 3)
  assert.deepEqual(
    row.differences.map((d) => [d.reason, d.pairedDesk]),
    [
      ['先后手互换', 1],
      ['台号不同', 3],
      ['台号不同', 2],
    ],
  )
  assert.deepEqual(g, before)
})

test('试验拦腰换用不连续编号、倒序名单并独立生成九轮，遵守指定对阵及禁止配对', () => {
  const id = (no) => (no ? no * 7 + 13 : null)
  const g = newGroup({
    first: 'half',
    color: 'alt',
    next: 'floatHalf',
    balance: 'avoid',
    win: 1,
    draw: 0.5,
    bye: 1,
    limit: 9,
    players: Array.from({ length: 33 }, (_, i) => person('Q' + i, id(33 - i))),
  })
  for (let i = 0; i < 9; i++) {
    if (i === 7) for (const no of [36, 35, 34]) g.players.unshift(person('Q' + no, id(no)))
    if (i === 8) g.balance = 'balance'
    const actual = createRound(g)
    const expected = refs[1].rounds[i]
    assert.deepEqual(
      actual.map((m) => [m.a, m.b]),
      expected.map(([a, b]) => [id(a), id(b)]),
    )
    if (i === 6 || i === 7) {
      const [left, right] = i === 6 ? [id(3), id(24)] : [id(23), id(24)]
      const seesPair = (rr) => rr.some((m) => [m.a, m.b].includes(left) && [m.a, m.b].includes(right))
      assert.ok(seesPair(actual))
      assert.ok(!seesPair(createRound({ ...g, bans: [[left, right]] })))
      const teams = g.players.map((p) => ({ ...p, team: [left, right].includes(p.no) ? 'A' : '' }))
      assert.ok(!seesPair(createRound({ ...g, avoid: 'hard', players: teams })))
      if (i === 6) {
        const fixed = createRound({ ...g, fixed: [[id(28), null]] })
        assert.equal(fixed[0].a, id(28))
        assert.equal(fixed.filter((m) => !m.b).length, 1)
      }
    }
    if (i < 8) {
      g.rounds.push(actual)
      actual.forEach((m, j) => {
        if (m.b) record(g, i, j, ['', 'A', 'B', 'D'][expected[j][2]])
      })
    }
  }
})
test('原表上下调对照覆盖待登轮次，改变标记不会改变生成对阵', () => {
  const g = newGroup({
    players: Array.from({ length: 4 }, (_, i) => person('P' + i, i + 1)),
    rounds: [
      [
        { a: 1, b: 2, result: 'A' },
        { a: 3, b: 4, result: 'D' },
      ],
      [
        { a: 1, b: 3, result: '' },
        { a: 4, b: 2, result: '' },
      ],
    ],
  })
  const before = replay(g)
  const moves = [
    [],
    [
      [1, 2],
      [2, 1],
      [3, 1],
      [4, 2],
    ],
  ]
  assert.deepEqual(auditMoves(g, moves)[1], { known: 4, correct: 4, up: 2, down: 2 })
  moves[1][0][1] = 1
  assert.equal(auditMoves(g, moves)[1].correct, 3)
  assert.deepEqual(replay(g), before)
})
