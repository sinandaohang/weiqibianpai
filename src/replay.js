import {
  balancedFirst,
  complete,
  createRound,
  standings,
  floatDirection,
  value,
  invert,
  rounded,
} from './engine.js'

// The current round supplies the active roster only. Each subsequent trial
// starts from the recorded history, so errors never cascade across rounds.
export function replay(group, rules = [], method = '') {
  const rows = []
  const swiss = group.format === 'swiss'
  for (const [i, expected] of group.rounds.entries()) {
    if (i && !complete(group.rounds[i - 1])) break
    const ids = new Set(expected.flatMap((m) => [m.a, m.b]).filter(Boolean))
    const g = {
      ...group,
      rounds: group.rounds.slice(0, i),
      closed: false,
      players: group.players.map((p) => ({ ...p, out: swiss ? !ids.has(p.no) : p.out })),
    }
    if (swiss && i) {
      const [priority, order, move] = rules[i] || []
      g.float = move ?? group.float
      g.next = method || ['near', 'ends', 'half'][priority] || group.next
      g.balance = ['balance', 'avoid'][order] || group.balance
    }
    const row = {
      round: i + 1,
      desks: expected.length,
      method: swiss ? (i ? g.next : g.first) : g.format,
    }
    try {
      if (swiss && (row.method === 'random' || (i ? g.balance : g.color) === 'guess'))
        throw Error('随机规则无法确定性回放')
      const actual = createRound(g)
      const stats = swiss && i ? new Map(standings(g).map((p) => [p.no, p])) : null
      const locations = new Map(),
        differences = []
      for (const [j, { a, b }] of actual.entries()) {
        if (a) locations.set(a, j)
        if (b) locations.set(b, j)
      }
      let exact = 0,
        same = 0,
        known = 0,
        correct = 0,
        mismatch = ''
      const pair = (m) => (m ? [m.a || '空', m.b || '空'].join('-') : '缺台')
      for (const [j, m] of expected.entries()) {
        const { a, b } = m
        const k = locations.get(a || b),
          found = actual[k]
        const aligned = found && a === found.a && b === found.b
        const reversed = found && a === found.b && b === found.a
        if (aligned || reversed) same++
        if (aligned && k === j) exact++
        else {
          if (!mismatch) mismatch = j + 1 + ' 台，原 ' + pair(m) + '，网页 ' + pair(actual[j])
          const reason = aligned
            ? '台号不同'
            : reversed
              ? k === j
                ? '先后手互换'
                : '台号和先后手不同'
              : '对手不同'
          differences.push({
            desk: j + 1,
            expected: pair(m),
            actual: pair(actual[j]),
            reason,
            pairedDesk: aligned || reversed ? k + 1 : null,
          })
        }
        if (stats && a && b && ['balance', 'avoid'].includes(g.balance)) {
          known++
          const first = balancedFirst(
            stats.get(Math.min(a, b)),
            stats.get(Math.max(a, b)),
            i + 1,
            g.balance,
          )
          if (first === a) correct++
        }
      }
      if (actual.length > expected.length && !mismatch)
        mismatch = '网页多出 ' + (actual.length - expected.length) + ' 台'
      for (let j = expected.length; j < actual.length; j++)
        differences.push({
          desk: j + 1,
          expected: '缺台',
          actual: pair(actual[j]),
          reason: '网页多出台次',
        })
      rows.push({ ...row, exact, opponents: same, correct, known, mismatch, differences })
    } catch (e) {
      rows.push({ ...row, mismatch: e.message })
    }
  }
  return rows
}

// Independent check on the recorded boards, including unscored ones.
// No move from the reference enters the pairing engine.
export function auditMoves(group, recordedMoves = []) {
  const scores = new Map(group.players.map((p) => [p.no, 0]))
  return group.rounds.map((round, i) => {
    const expected = new Map(recordedMoves[i] || [])
    let known = 0,
      correct = 0,
      up = 0,
      down = 0
    for (const m of round) {
      for (const [no, opp] of [
        [m.a, m.b],
        [m.b, m.a],
      ]) {
        if (!no || !expected.has(no)) continue
        const code = floatDirection(scores.get(no), scores.get(opp))
        known++
        if (code === expected.get(no)) correct++
        if (code === 1) up++
        if (code === 2) down++
      }
    }
    for (const { a, b, result } of round)
      if (result) {
        if (a) scores.set(a, rounded(scores.get(a) + value(group, result)))
        if (b) scores.set(b, rounded(scores.get(b) + value(group, invert(result))))
      }
    return { known, correct, up, down }
  })
}

// Use the same historical inputs for all methods and keep skipped
// rounds visible. Never pick or save a method based on recorded answers.
export const replayMethods = {
  '': '按轮次参数',
  near: '邻近',
  half: '拦腰',
  ends: '首尾',
  floatHalf: '拦腰 · 上下调排序（试验）',
}
export function compareMethods(group, rules) {
  return Object.entries(replayMethods).map(([method, label]) => {
    const rows = replay(group, rules, method)
    const comparable = rows.filter((row) => row.exact !== undefined)
    const sum = (field) => comparable.reduce((total, row) => total + row[field], 0)
    return {
      method,
      label,
      rounds: comparable.length,
      desks: sum('desks'),
      exact: sum('exact'),
      opponents: sum('opponents'),
      first: rows.find((r) => r.mismatch)?.round,
    }
  })
}
