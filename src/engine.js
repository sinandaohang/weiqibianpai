import { crossRound, crossLimit } from './cross.js'
export const formats = {
  swiss: '积分编排制',
  single: '单循环',
  double: '双循环',
  ko: '单败淘汰',
  cross: '对抗赛（全队轮赛）',
}
export const ties = {
  points: '积分',
  total: '总得分',
  opp: '对手分',
  prog: '累进分',
  wins: '胜局数',
  direct: '直胜',
  back: '后手局数',
  backWins: '后手胜局数',
  sb: '循环小分',
  middle: '中间对手分',
  top: '最高对手分',
  won: '所胜对手分',
  lost: '所负对手分',
  ratingSum: '对手等级分总和',
  ratingAvg: '对手平均等级分',
  aux: '辅助分',
  foul: '犯规次数',
  board: '总局分',
  lead: '首台局分',
  leadRate: '首台胜率 (%)',
  cut: '递减最低对手分',
  reverse: '对手分逆减',
  forward: '对手分顺减',
  reversePts: '积分逆减',
  forwardPts: '积分顺减',
  number: '小号优先',
}
export const defaults = {
  name: '公开组',
  format: 'swiss',
  merge: true,
  game: '围棋',
  sides: '黑白',
  limit: 7,
  win: 2,
  draw: 1,
  loss: 0,
  bye: 2,
  comp: 'none',
  extra: 0,
  first: 'near',
  next: 'near',
  pairSort: 'number',
  color: 'alt',
  balance: 'avoid',
  avoid: 'none',
  float: true,
  noFree: false,
  method: 'points',
  formula: 'opp',
  cut: 1,
  zero: false,
  breaks: ['opp', 'wins', 'backWins'],
  mode: 'individual',
  boards: 3,
  boardWin: 2,
  boardDraw: 1,
  boardLoss: 0,
  alternate: true,
  teamCount: 3,
  teamWay: 'points',
  champ: false,
  auto: 0,
  quitAfter: 0,
  quitFrom: 0,
  quitMode: 'low',
  quitValue: 0,
  kFactor: 17,
  exclude: false,
  bronze: false,
  paused: [],
  fixed: [],
  bans: [],
  players: [],
  rounds: [],
  closed: false,
}
export const newGroup = (props = {}) => structuredClone({ ...defaults, ...props })
export const person = (name, no, team = '', rating = 0) => ({
  name,
  no,
  team,
  rating,
  seed: false,
  sex: '',
  aux: 0,
  foul: 0,
  out: false,
  level: '',
  line: [],
})
export const resultCodes = ['A', 'D', 'B', 'af', 'bf', 'both']
export const invert = (x) => ({ A: 'B', B: 'A', af: 'bf', bf: 'af' })[x] || x
export const complete = (r) => !!r?.length && r.every((m) => m.result)
export const names = (g) => Object.fromEntries(g.players.map((p) => [p.no, p]))
export const value = (g, r) =>
  r === 'bye' ? g.bye : ['A', 'bf'].includes(r) ? g.win : r === 'D' ? g.draw : r ? g.loss : 0
const sum = (a) => a.reduce((x, y) => x + y, 0)
export const rounded = (x) => Math.round(x * 1e7) / 1e7
const firstWins = (r) => ['A', 'bf'].includes(r)
export const winner = (m) =>
  m.result === 'bye'
    ? m.a || m.b
    : firstWins(m.result)
      ? m.a
      : ['B', 'af'].includes(m.result)
        ? m.b
        : null
export const loser = (m) => (winner(m) === m.a ? m.b : m.a)
export function boardResult(g, m) {
  const scores = [0, 0],
    rule = { win: g.boardWin, draw: g.boardDraw, loss: g.boardLoss }
  m.games.forEach((v, i) => {
    if (!v) return
    const r = g.alternate && i % 2 ? invert(v) : v
    scores[0] += value(rule, r)
    scores[1] += value(rule, invert(r))
  })
  const diff = rounded(scores[0] - scores[1])
  return {
    scores: scores.map(rounded),
    result: m.games.every(Boolean) ? (diff === 0 ? 'D' : diff > 0 ? 'A' : 'B') : '',
  }
}
// Rival.move codes for matches between two score groups.
export function floatDirection(points, opponentPoints) {
  return opponentPoints == null ? 0 : opponentPoints > points ? 1 : opponentPoints < points ? 2 : 0
}
export function standings(g, rounds = g.rounds) {
  const stats = g.players.map((p) => ({
    ...p,
    points: 0,
    board: 0,
    lead: 0,
    leadGames: 0,
    leadWins: 0,
    wins: 0,
    draws: 0,
    losses: 0,
    prog: 0,
    back: 0,
    backWins: 0,
    byes: 0,
    free: 0,
    up: 0,
    down: 0,
    direct: 0,
    h: [],
    won: 0,
    lost: 0,
    sb: 0,
    ratingSum: 0,
    colors: [],
    streak: 0,
    stage: 0,
  }))
  const dict = Object.fromEntries(stats.map((x) => [x.no, x]))
  rounds.forEach((rr, i) =>
    rr.forEach((m) => {
      if (!m.result) return
      const boards = m.games ? boardResult(g, m).scores : [0, 0]
      ;[m.a, m.b].forEach((id, side) => {
        if (!id) return
        const p = dict[id],
          other = side ? m.a : m.b,
          r = side ? invert(m.result) : m.result
        const points = value(g, r),
          won = firstWins(r) || r === 'bye'
        const pre = p.points
        p.h.push({ i, other, side, r, points, pre })
        p.points = rounded(pre + points)
        p.board = rounded(p.board + boards[side])
        if (m.games) {
          const one = side ? invert(m.games[0]) : m.games[0]
          p.leadGames++
          p.leadWins += +firstWins(one)
          p.lead += value({ win: g.boardWin, draw: g.boardDraw, loss: g.boardLoss }, one)
        }
        p.byes += +!other
        p.free += +(r === 'bf')
        p.streak = ['af', 'both'].includes(r) ? p.streak + 1 : 0
        p.wins += +won
        p.draws += +(r === 'D')
        p.losses += +(!won && r !== 'D')
        p.back += side
        p.backWins += +(won && side)
        if (other) p.colors.push(side ? -1 : 1)
        p.stage = m.bronze ? i * 2 + (won ? 0.5 : 0) : i * 2 + (won ? 2 : 1)
      })
    }),
  )
  // Individual two-leg match scoring, independent of board points.
  if (g.format === 'double' && g.merge) {
    for (const p of stats) {
      const groups = new Map()
      for (const h of p.h) {
        const pair = groups.get(h.other) || []
        pair.push(h)
        groups.set(h.other, pair)
      }
      p.board = p.points
      p.points = 0
      for (const pair of groups.values()) {
        const net = sum(pair.map((h) => (firstWins(h.r) || !h.other ? 1 : h.r === 'D' ? 0 : -1)))
        p.points +=
          pair.length === 1 ? pair[0].points : 2 * (net > 0 ? g.win : net < 0 ? g.loss : g.draw)
      }
      p.points = rounded(p.points)
    }
  }
  const highest = Math.max(...stats.map((p) => p.points), 0),
    lowest = Math.min(...stats.map((p) => p.points), Infinity)
  const history = Object.fromEntries(stats.map((p) => [p.no, new Map(p.h.map((h) => [h.i, h]))]))
  for (const p of stats) {
    const played = p.h.length,
      seen = new Set(),
      ds = [],
      steps = [],
      pts = []
    let running = 0
    const ordered =
      g.format === 'double' && g.merge
        ? [...p.h].sort((a, b) => (a.other || Infinity) - (b.other || Infinity))
        : p.h
    for (const h of ordered) {
      running += h.points
      p.prog += running
    }
    for (const h of p.h) {
      const q = dict[h.other],
        op = history[h.other]?.get(h.i)
      h.move = floatDirection(h.pre, op?.pre)
      p.up += +(h.move === 1)
      p.down += +(h.move === 2)
      const replace = {
        none: 0,
        half: rounds.length / 2,
        remaining: rounds.length - h.i - 1,
        plus: rounds.length - h.i,
        min: lowest,
        custom: g.extra,
        aux: p.aux,
      }
      let d = q ? q.points : replace[g.comp] || 0
      if (g.format === 'double' && g.merge && seen.has(h.other)) d = 0
      else if (q || g.comp !== 'none') ds.push(d)
      seen.add(h.other)
      steps.push(d)
      pts.push(h.points)
      if (q) p.ratingSum += q.rating
      if (firstWins(h.r)) {
        p.won += d
        p.sb += d
      } else if (h.r === 'D') p.sb += d / 2
      else if (q) p.lost += d
    }
    p.ratingAvg = p.ratingSum / Math.max(1, played - p.byes)
    ds.sort((a, b) => a - b)
    p.opp = rounded(sum(ds))
    p.top = ds.at(-1) || 0
    p.middle = sum(ds.slice(g.cut, Math.max(g.cut, ds.length - g.cut)))
    const reduce = (a) => {
      let s = sum(a)
      return a.map((x) => rounded((s -= x)))
    }
    p.cut = reduce(ds)
    p.forward = reduce(steps)
    p.reverse = reduce(steps.reverse())
    p.forwardPts = reduce(pts)
    p.reversePts = reduce(pts.reverse())
    // Optional fixed-board standings convention seen in the bundled Swiss event.
    const pendingStage =
      g.formula === 'teamStage' &&
      g.mode === 'fixed' &&
      played > 0 &&
      rounds.at(-1)?.some((m) => !m.result && (m.a === p.no || m.b === p.no))
    if (pendingStage) p.prog += p.points
    const deduction = played - (pendingStage ? 1 : 0)
    const base = g.formula === 'prog' ? p.prog : p.opp
    const total = highest
      ? p.points + base / (g.formula === 'doc' ? Math.max(1, played) : highest / 2) - deduction
      : 0
    p.total = Math.trunc((Math.fround(g.zero ? Math.max(0, total) : total) + 0.005) * 100) / 100
    p.leadRate = p.leadGames ? (100 * p.leadWins) / p.leadGames : 0
    p.diff = sum(p.colors)
    const effective = p.h.filter(
      (h) => h.other && ['A', 'D', 'B'].includes(h.r) && dict[h.other].rating > 0,
    )
    const delta = effective.length
      ? Math.round(
          Math.abs(sum(effective.map((h) => dict[h.other].rating)) / effective.length - p.rating),
        )
      : 0
    const high = eloProbability(delta)
    const avg = effective.length ? sum(effective.map((h) => dict[h.other].rating)) / effective.length : 0
    p.rated = p.rating > 0 ? effective.length : 0
    p.expected = rounded((avg > p.rating ? 1 - high : high) * p.rated)
    p.actual = p.rated ? sum(effective.map((h) => (h.r === 'A' ? 1 : h.r === 'D' ? 0.5 : 0))) : 0
    p.delta = rounded((p.actual - p.expected) * (p.k ?? g.kFactor))
    p.newRating = rounded(p.rating + p.delta)
  }
  const ranked = stats.filter((x) => !(g.exclude && x.out))
  if (g.breaks.includes('direct')) {
    const buckets = new Map()
    for (const p of ranked) {
      if (!buckets.has(p[g.method])) buckets.set(p[g.method], new Set())
      buckets.get(p[g.method]).add(p.no)
    }
    for (const ids of buckets.values()) {
      if (ids.size < 2) continue
      const inside = Array.from(ids, (id) => dict[id].h.filter((h) => ids.has(h.other)))
      if (inside.every((matches) => new Set(matches.map((h) => h.other)).size === ids.size - 1))
        Array.from(ids).forEach((id, i) => (dict[id].direct = sum(inside[i].map((h) => h.points))))
    }
  }
  const compare = (a, b) => {
    if (g.format === 'ko' && a.stage !== b.stage) return b.stage - a.stage
    for (const k of [g.method, ...g.breaks]) {
      if (k === 'number') return a.no - b.no
      if (Array.isArray(a[k])) {
        for (let i = 0; i < Math.min(a[k].length, b[k].length); i++) {
          const d = b[k][i] - a[k][i]
          if (d) return d
        }
      } else {
        const d = rounded(b[k] - a[k])
        if (d) return k === 'foul' ? -d : d
      }
    }
    return 0
  }
  ranked.sort((a, b) => compare(a, b) || a.no - b.no)
  ranked.forEach((p, i) => (p.rank = i && compare(ranked[i - 1], p) === 0 ? ranked[i - 1].rank : i + 1))
  return [...ranked, ...stats.filter((p) => !p.rank)]
}
export function teamRanks(g, stats = standings(g)) {
  const teams = new Map()
  for (const p of stats)
    if (p.team && p.rank) {
      if (!teams.has(p.team)) teams.set(p.team, [])
      teams.get(p.team).push(p)
    }
  const field = g.teamWay
  const rows = Array.from(teams, ([name, players]) => {
    const chosen = players.slice(0, g.teamCount || players.length)
    const total = rounded(
      sum(chosen.map((p) => (field === 'rank' && g.champ && p.rank === 1 ? 0 : p[field]))),
    )
    return { name, chosen, total }
  }).sort((a, b) => (field === 'rank' ? 1 : -1) * (a.total - b.total))
  rows.forEach((x, i) => (x.rank = i && rows[i - 1].total === x.total ? rows[i - 1].rank : i + 1))
  return rows
}
export const active = (g) => g.players.filter((p) => !p.out).sort((a, b) => a.no - b.no)
export function maxRounds(g) {
  if (g.format === 'cross') return crossLimit(active(g))
  const n = active(g).length
  return {
    swiss: g.limit,
    single: n - 1 + (n % 2),
    double: 2 * (n - 1 + (n % 2)),
    ko: Math.ceil(Math.log2(Math.max(n, 1))),
  }[g.format]
}
export function circle(ids, index, double = false) {
  const n = ids.length + (ids.length % 2),
    m = n - 1,
    reverse = double && index >= m
  const t = reverse ? 2 * m - 1 - index : index
  const pivot = ((t * n) / 2) % m
  const pairs = []
  for (let j = 0; j < n / 2; j++) {
    const a = ids[(pivot + j) % m],
      b = j ? ids[(pivot - j + m) % m] : ids[m]
    const flip = Boolean(!j && t % 2) !== reverse
    pairs.push(flip ? [b || null, a] : [a, b || null])
  }
  return pairs
}
export function shuffle(a) {
  const arr = [...a]
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}

// Ordered augmenting paths with odd-cycle contraction. A full match is
// required even when score-group preferences have to be reconsidered.
function fullMatch(edges) {
  const n = edges.length,
    mate = Array(n).fill(-1)
  function augment(root) {
    const prev = Array(n).fill(-1),
      base = edges.map((_, i) => i),
      inTree = Array(n).fill(false)
    const queue = [root]
    inTree[root] = true
    function lca(a, b) {
      const path = new Set()
      for (;;) {
        a = base[a]
        path.add(a)
        if (mate[a] < 0) break
        a = prev[mate[a]]
      }
      while (!path.has(base[b])) b = prev[mate[base[b]]]
      return base[b]
    }
    for (let i = 0; i < queue.length; i++) {
      const v = queue[i]
      for (const u of edges[v]) {
        if (base[u] === base[v] || mate[v] === u) continue
        if (u === root || (mate[u] !== -1 && prev[mate[u]] !== -1)) {
          const top = lca(v, u),
            blossom = new Set()
          function mark(x, y) {
            while (base[x] !== top) {
              blossom.add(base[x])
              blossom.add(base[mate[x]])
              prev[x] = y
              y = mate[x]
              x = prev[y]
            }
          }
          mark(v, u)
          mark(u, v)
          for (let j = 0; j < n; j++)
            if (blossom.has(base[j])) {
              base[j] = top
              if (!inTree[j]) {
                inTree[j] = true
                queue.push(j)
              }
            }
        } else if (prev[u] === -1) {
          prev[u] = v
          if (mate[u] === -1) {
            for (let x = u; x !== -1; ) {
              const y = prev[x],
                z = mate[y]
              mate[x] = y
              mate[y] = x
              x = z
            }
            return true
          }
          inTree[mate[u]] = true
          queue.push(mate[u])
        }
      }
    }
    return false
  }
  for (let i = 0; i < n; i++) if (mate[i] < 0 && !augment(i)) return null
  return mate
}
// Try to exhaust each score group before crossing a score boundary. Revisit
// local choices first. A bounded search falls back to the complete graph.
function scoreGroupMatch(pool, edges, groups, canFloat, maxDouble = 0, scarcity = false) {
  const players = pool.filter(Boolean)
  if (players.length > 512) return null
  const mate = Array(pool.length).fill(-1)
  const positions = new Map(players.map((p, i) => [p, i]))
  const members = [...groups.values()].map((group) => group.map((p) => positions.get(p)))
  let budget = Math.max(256, players.length * 8)
  function solve(k, remaining, doubles = maxDouble) {
    if (--budget < 0) return false
    if (!remaining.length) return k + 1 === members.length || solve(k + 1, members[k + 1], doubles)
    if (remaining.length === 1) {
      const i = remaining[0],
        next = members[k + 1] || [players.length]
      for (const j of edges[i]) {
        if (!next.includes(j)) continue
        if (
          k + 1 === members.length ||
          solve(
            k + 1,
            next.filter((x) => x !== j),
            doubles,
          )
        ) {
          mate[i] = j
          mate[j] = i
          return true
        }
        if (budget < 0) return false
      }
      return false
    }
    // A rematch in a two-person remainder can require two simultaneous
    // downfloats. Try this only after ordinary within-group search failed.
    if (doubles && remaining.length === 2 && members[k + 1]) {
      const [a, b] = remaining
      const next = members[k + 1]
      if (!edges[a].includes(b)) {
        const targets = new Set(next)
        const second = edges[b].filter((v) => targets.has(v))
        // Exhaust options without a repeated upfloat before relaxing.
        for (const allowRepeat of canFloat ? [false, true] : [true]) {
          for (const u of edges[a]) {
            if (!targets.has(u) || (!allowRepeat && pool[u].up > pool[u].down)) continue
            for (const v of second) {
              if (u === v || (!allowRepeat && pool[v].up > pool[v].down)) continue
              if (
                solve(
                  k + 1,
                  next.filter((j) => j !== u && j !== v),
                  doubles - 1,
                )
              ) {
                mate[a] = u
                mate[u] = a
                mate[b] = v
                mate[v] = b
                return true
              }
              if (budget < 0) return false
            }
          }
        }
        return false
      }
    }
    // A player previously moved up is preferred for the next downfloat.
    let reserve = -1
    if (canFloat && remaining.length % 2 && k + 1 < members.length) {
      let best = 0
      for (const i of remaining) {
        const d = pool[i].up - pool[i].down
        if (d > best) {
          reserve = i
          best = d
        }
      }
    }
    const i = remaining[0] === reserve ? remaining[1] : remaining[0]
    const available = new Set(remaining)
    const choices = edges[i].filter((j) => available.has(j))
    if (scarcity && pool[i].sideState.net === 0 && Math.abs(pool[i].sideState.run) >= 2) {
      const counter = choices.filter((j) => pool[i].sideState.run * pool[j].sideState.run < 0)
      if (counter.length === 1)
        choices.sort((a, b) => Number(b === counter[0]) - Number(a === counter[0]))
    }
    if (reserve !== -1) choices.sort((a, b) => Number(a === reserve) - Number(b === reserve))
    for (const j of choices) {
      if (
        solve(
          k,
          remaining.filter((x) => x !== i && x !== j),
          doubles,
        )
      ) {
        mate[i] = j
        mate[j] = i
        return true
      }
      if (budget < 0) return false
    }
    return false
  }
  return members.length && solve(0, members[0]) ? mate : null
}

// Sum.dll compares signed same-side runs, then the overall side difference
// when both runs are singletons or tied. The recorded seat includes byes.
function sideState(p, order) {
  let run = 0,
    net = 0
  for (const h of p.h) {
    if (order === 'balance' && !h.other) continue
    const side = h.side ? -1 : 1
    run = run * side > 0 ? run + side : side
    net += side
  }
  return { run, net }
}
export function balancedFirst(a, b, n, order) {
  const x = sideState(a, order),
    y = sideState(b, order)
  let left = x.run,
    right = y.run
  if ((left === right || (Math.abs(left) === 1 && Math.abs(right) === 1)) && x.net !== y.net) {
    left = x.net
    right = y.net
  }
  if (left !== right) return left < right ? a.no : b.no
  if (a.points !== b.points) {
    const high = a.points > b.points ? a : b
    const low = high === a ? b : a
    return x.net < 0 ? high.no : low.no
  }
  const smallerFirst = (n % 2 === 1) !== left >= 0
  return a.no < b.no === smallerFirst ? a.no : b.no
}
function orient(g, a, b, i, n) {
  if (!b) return [a.no, null]
  const low = a.no < b.no ? a : b,
    high = a === low ? b : a
  const order = n === 1 ? g.color : g.balance
  const odd = (a.no + b.no) % 2 === 1
  const small = {
    round: n % 2 === 1,
    small: true,
    large: false,
    alt: i % 2 === 0,
    rev: i % 2 === 1,
    oddSmall: odd,
    oddLarge: !odd,
    evenSmall: !odd,
    evenLarge: odd,
    level: low.rating <= high.rating,
    guess: order === 'guess' && Math.random() < 0.5,
  }
  let first
  if (order in small) first = small[order] ? low : high
  else first = balancedFirst(a, b, n, order) === a.no ? a : b
  return [first.no, (first === a ? b : a).no]
}
// Experimental half pairing inferred from historical results. Keep this
// separate from the forward/backward candidate chain in CreatePardonDat.
function floatHalfPriority(g, a, b, n, size) {
  const cross = a.points !== b.points
  const movement = g.float ? b.up - b.down : 0
  if (cross)
    return [
      movement,
      g.balance === 'balance'
        ? Number(a.sideState.run * b.sideState.run > 1 || a.sideState.run * b.sideState.net > 0)
        : 0,
      b.position,
    ]
  const { run: x, net: u } = a.sideState,
    { run: y, net: v } = b.sideState
  const balance = g.balance === 'balance' || g.balance === 'avoid'
  const avoid = g.balance === 'avoid'
  const repeated = (s, t) => s * t > 0 && Math.min(Math.abs(s), Math.abs(t)) >= 2
  const same = balance && u * v > 0
  const conflict = balance && (repeated(u, v) || (avoid && repeated(x, y)))
  const urgent = Math.abs(y) >= 2 || Math.abs(v) >= 2 || (Math.abs(x) >= 2 && Math.abs(u) >= 2)
  const side = avoid && !same && urgent ? Math.sign(x * y) * (n % 2 ? -1 : 1) : 0
  const distance = (b.position + size - Math.floor(size / 2)) % size
  // Split at zero. A balanced player can take the second side against
  // an opponent with a deficit of first-side appearances.
  if (g.balance === 'balance') return [Number(conflict), u < 0 ? -v : v, -b.position]
  return [Number(conflict), Number(same), Number(movement > 0), side, distance]
}
// When a streak has already reached three, put a compatible opponent
// in the corresponding slot across the split. This remains a preference.
function balanceHalves(group, valid, partners) {
  const mid = group.length / 2
  const run = (p) => p.sideState.run
  const urgent = group
    .filter((p) => Math.abs(run(p)) >= 3)
    .sort((a, b) => Math.abs(run(b)) - Math.abs(run(a)))
  for (const p of urgent) {
    if (partners.has(p)) continue
    const target = (group.indexOf(p) + mid) % group.length
    if (partners.has(group[target])) continue
    let best = -1
    for (const [index, q] of group.entries()) {
      if (partners.has(q) || run(p) * run(q) >= 0 || Math.abs(run(q)) < 2 || !valid(p, q)) continue
      if (
        best < 0 ||
        Math.abs(run(q)) > Math.abs(run(group[best])) ||
        (Math.abs(run(q)) === Math.abs(run(group[best])) &&
          Math.abs(index - target) < Math.abs(best - target))
      )
        best = index
    }
    if (best < 0) continue
    const q = group[best]
    group[best] = group[target]
    group[target] = q
    partners.set(p, q)
    partners.set(q, p)
  }
}
// Experimental repair for the last score groups. Reconsider the bye and
// at most three adjacent boards (8 seats = 105 possible pairings). Only
// accept a strict reduction in outstanding up/down imbalances.
function rebalanceBye(matches, valid, g, n) {
  if (!matches.length || matches.at(-1)[1]) return
  const start = Math.max(0, matches.length - 4)
  const original = matches.slice(start)
  const players = original.flat().filter(Boolean)
  if (!players.some((p) => p.up > p.down) || !players.some((p) => p.down > p.up)) return
  const played = new Map(players.map((p) => [p, sideState(p, 'balance').run]))
  function cost(pairs) {
    let corrections = 0,
      net = 0,
      cross = 0,
      gap = 0,
      triples = 0,
      team = 0,
      bye = 0
    for (const [a, b] of pairs) {
      if (!b) {
        net += Math.abs(a.up - a.down)
        bye = a.points
        continue
      }
      const delta = Math.sign(a.points - b.points)
      net += Math.abs(a.up - a.down - delta) + Math.abs(b.up - b.down + delta)
      if (delta) cross++
      if ((a.up - a.down) * delta > 0) corrections++
      if ((b.down - b.up) * delta > 0) corrections++
      gap += Math.abs(a.points - b.points)
      if (g.avoid === 'soft' && a.team && a.team === b.team) team++
      if (g.balance === 'avoid') {
        const first = balancedFirst(a, b, n, g.balance) === a.no
        if (played.get(first ? a : b) >= 2) triples++
        if (played.get(first ? b : a) <= -2) triples++
      }
    }
    return { corrections, net, cross, triples, team, gap, bye }
  }
  let best = original
  const base = cost(original)
  let score = base
  if (base.cross < 2 || base.net < 2) return
  // Never widen a gap beyond one win or the original maximum gap.
  const maxGap = Math.max(
    g.win - g.loss,
    ...original.map(([a, b]) => (b ? Math.abs(a.points - b.points) : 0)),
  )
  const maxBye = base.bye + g.win - g.loss
  const better = (a, b) =>
    a.net - b.net || b.corrections - a.corrections || a.gap - b.gap || a.bye - b.bye
  function search(remaining, pairs) {
    if (!remaining.length) {
      const q = cost(pairs)
      if (q.net >= base.net || q.cross > base.cross || q.team > base.team || q.triples > base.triples)
        return
      if (better(q, score) < 0) {
        score = q
        best = pairs
      }
      return
    }
    const [a, ...rest] = remaining
    for (const [i, b] of rest.entries()) {
      if (b ? Math.abs(a.points - b.points) > maxGap : a.points > maxBye) continue
      if (valid(a, b))
        search(
          rest.filter((_, j) => i !== j),
          [...pairs, [a, b]],
        )
    }
  }
  search([...players.sort((a, b) => b.points - a.points || a.position - b.position), null], [])
  if (best === original) return false
  matches.splice(start, original.length, ...best)
  return true
}

function swiss(g, list, n) {
  const method = n === 1 ? g.first : g.next
  const floatHalf = n > 1 && method === 'floatHalf'
  const dir = n % 2 || method !== 'near' ? 1 : -1
  // Secondary criteria for the two non-neighbour methods (player
  // comparator at 0x10012820). The incoming standings are for n-1.
  const secondary = (a, b) => {
    if (method === 'level') return b.rating - a.rating
    if (n === 1 || method === 'near') return 0
    if (g.pairSort === 'opp') return b.opp - a.opp
    if (g.pairSort === 'rank') return (a.rank ?? Infinity) - (b.rank ?? Infinity)
    return 0
  }
  let pool = list.slice().sort((a, b) => b.points - a.points || secondary(a, b) || dir * (a.no - b.no))
  if (method === 'random') pool = shuffle(pool)
  const bans = new Set(g.bans.flatMap(([a, b]) => [a + '-' + b, b + '-' + a]))
  const valid = (p, q) =>
    q
      ? !p.h.some((h) => h.other === q.no) &&
        !bans.has(p.no + '-' + q.no) &&
        !(g.avoid === 'hard' && p.team && p.team === q.team)
      : !p.byes && !(g.noFree && p.free)
  const pairs = []
  for (const [l, r] of g.fixed) {
    const a = pool.find((x) => x.no === l),
      b = pool.find((x) => x.no === r)
    if (
      !a ||
      l === r ||
      (r && !b) ||
      !valid(a, b) ||
      (!r && (list.length % 2 === 0 || pairs.some((x) => !x[1])))
    )
      throw Error('指定对阵或轮空与参赛名单、历史交手或回避规则冲突')
    pairs.push([l, r || null])
    pool = pool.filter((x) => x !== a && x !== b)
  }
  if (pool.length % 2) {
    const choices = pool.filter((p) => valid(p, null)).sort((a, b) => a.points - b.points || b.no - a.no)
    if (!choices.length) throw Error('没有符合轮空条件的选手，请检查轮空限制或结束比赛')
    pool.push(null)
  }
  const buckets = new Map()
  for (const p of pool)
    if (p) {
      if (!buckets.has(p.points)) buckets.set(p.points, [])
      const group = buckets.get(p.points)
      p.sideState = sideState(p, g.balance)
      p.position = group.length
      group.push(p)
    }
  const partners = new Map()
  if (floatHalf) {
    // A single player carried over from above uses one slot in this
    // score group. Paired crossings leave its parity unchanged.
    let carry = 0,
      offset = 0
    for (const group of buckets.values()) {
      carry = (group.length - carry) % 2
      if (g.float) {
        const priority = (p) => (carry ? Math.max(0, p.up - p.down) : p.up - p.down)
        group.sort((a, b) => priority(a) - priority(b))
      }
      if (g.balance === 'avoid' && !carry && group.length % 2 === 0)
        balanceHalves(group, valid, partners)
      group.forEach((p, j) => {
        p.position = j
        pool[offset++] = p
      })
    }
  }
  const edges = pool.map((a, i) => {
    if (!a)
      return pool
        .map((p, j) => (p && valid(p, null) ? j : -1))
        .filter((j) => j >= 0)
        .reverse()
    const group = buckets.get(a.points),
      k = a.position,
      m = group.length
    const target = method === 'ends' ? m - 1 - k : method === 'half' ? (k + Math.ceil(m / 2)) % m : k
    const out = []
    pool.forEach((b, j) => {
      if (i === j || !valid(a, b)) return
      if (!b) {
        out.push([j, [Infinity]])
        return
      }
      const sameTeam = g.avoid === 'soft' && a.team && a.team === b.team
      if (floatHalf) {
        out.push([
          j,
          [
            Math.abs(a.points - b.points),
            Number(!!sameTeam),
            Number((partners.has(a) || partners.has(b)) && partners.get(a) !== b),
            ...floatHalfPriority(g, a, b, n, m),
            j,
          ],
        ])
        return
      }
      const change =
        g.float && a.points !== b.points ? (a.points > b.points ? b.up - b.down : b.down - b.up) : 0
      const { run: x, net: dx } = a.sideState,
        { run: y, net: dy } = b.sideState
      const balance = n > 1 && ['balance', 'avoid'].includes(g.balance)
      const bad =
        balance &&
        [x, dx].some((v) => Math.abs(v) > 1 && [y, dy].some((w) => Math.abs(w) > 1 && v * w > 0))
      const sameSide = balance && (dx * dy > 0 || (g.balance === 'avoid' && x * y > 0))
      // Post-opening half pairing visits the bottom half in ascending order,
      // then the top half in reverse. Ends pairing starts at the tail.
      let distance = Math.abs(b.position - target)
      if (n > 1 && method === 'half') {
        const mid = Math.floor(m / 2)
        distance = b.position >= mid ? b.position - mid : m - 1 - b.position
      }
      if (n > 1 && method === 'ends') distance = m - 1 - b.position
      out.push([
        j,
        [
          Math.abs(b.points - a.points),
          sameTeam ? 1 : 0,
          bad ? 1 : 0,
          group.length === 1 ? change : 0,
          sameSide ? 1 : 0,
          change,
          a.points === b.points ? distance : j,
          j,
        ],
      ])
    })
    return out
      .sort((a, b) => {
        for (let k = 0; k < a[1].length; k++) {
          const d = a[1][k] - b[1][k]
          if (d) return d
        }
        return 0
      })
      .map((x) => x[0])
  })
  let strictMatch = null
  if (floatHalf && g.balance === 'avoid' && pool.length <= 512) {
    // First search without any pair that forces a third consecutive
    // appearance on the same side. Never drop a hard opponent restriction.
    const filtered = edges.map((row, i) =>
      row.filter((j) => {
        if (!pool[i] || !pool[j]) return true
        const x = pool[i].sideState.run,
          y = pool[j].sideState.run
        return x * y <= 0 || Math.min(Math.abs(x), Math.abs(y)) < 2
      }),
    )
    strictMatch = scoreGroupMatch(pool, filtered, buckets, g.float, 0, true)
  }
  const mate =
    strictMatch ||
    (n > 1 && scoreGroupMatch(pool, edges, buckets, g.float)) ||
    (floatHalf && scoreGroupMatch(pool, edges, buckets, g.float, 1)) ||
    fullMatch(edges)
  if (!mate) throw Error('无法完整配对。请检查禁止配对、同队回避、轮空限制或剩余可用对手。')
  const matches = []
  mate.forEach((j, i) => {
    if (j > i) matches.push([pool[i], pool[j]])
  })
  const deskOrder = (a, b) =>
    Number(!a[1]) - Number(!b[1]) ||
    b[0].points - a[0].points ||
    (b[1]?.points ?? 0) - (a[1]?.points ?? 0)
  matches.sort(deskOrder)
  if (floatHalf && g.float && rebalanceBye(matches, valid, g, n)) matches.sort(deskOrder)
  for (const [a, b] of matches) pairs.push(orient(g, a, b, pairs.length, n))
  return pairs
}
// Table bounds from the packaged ELO chapter, rounded rating difference.
function eloProbability(delta) {
  const bounds = [
    3, 10, 17, 25, 32, 39, 46, 53, 61, 68, 76, 83, 91, 98, 106, 113, 121, 129, 137, 145, 153, 162, 170,
    179, 188, 197, 206, 215, 225, 235, 245, 256, 267, 278, 290, 302, 315, 328, 344, 357, 374, 391, 411,
    432, 456, 484, 517, 559, 619, 735,
  ]
  const i = bounds.findIndex((x) => delta <= x)
  return i < 0 ? 1 : (50 + i) / 100
}
export function autoOut(g, p, count = g.players.length) {
  if (g.format !== 'swiss' || p.resume === g.rounds.length) return false
  const dropped = p.h.filter((h) => h.i >= (p.resume || 0) && ['af', 'both'].includes(h.r))
  if (g.quitAfter > 0 && dropped.length >= g.quitAfter) return true
  if (g.auto > 0 && p.streak >= g.auto && dropped.length >= g.auto) return true
  if (!g.quitFrom || g.rounds.length + 1 < g.quitFrom || g.quitValue === 0) return false
  return {
    low: p.points <= g.quitValue,
    high: p.points >= g.quitValue,
    equal: p.points === g.quitValue,
    top: p.rank <= g.quitValue,
    bottom: p.rank > count - g.quitValue,
  }[g.quitMode]
}
export function createRound(g) {
  const n = g.rounds.length + 1,
    previous = g.rounds.at(-1)
  if (g.closed) throw Error('比赛已结束，请先继续比赛')
  if (previous && !complete(previous)) throw Error('上一轮还有未登记成绩')
  if (n > maxRounds(g)) throw Error('已达到计划轮数')
  const stats = g.format === 'swiss' ? standings(g) : g.players,
    players = active(g)
  const count = stats.filter((q) => q.rank).length
  const list = stats.filter((p) => !p.out && !autoOut(g, p, count))
  if (list.length < 2) throw Error('至少需要两名可参赛选手或队伍')
  let pairs,
    bronze = false
  if (g.format === 'swiss') pairs = swiss(g, list, n)
  else if (g.format === 'cross') pairs = crossRound(players, g.rounds)
  else if (g.format === 'ko') {
    if (!previous) {
      let seeds = [1, 2]
      while (seeds.length < players.length) {
        const next = seeds.length * 2 + 1
        seeds = seeds.flatMap((x, i) => (i % 2 ? [next - x, x] : [x, next - x]))
      }
      pairs = []
      for (let i = 0; i < seeds.length; i += 2) {
        const p = players[seeds[i] - 1],
          q = players[seeds[i + 1] - 1]
        pairs.push([p?.no || q.no, p ? q?.no || null : null])
      }
    } else {
      if (previous.some((m) => !winner(m))) throw Error('淘汰赛必须决出胜者')
      pairs = []
      for (let i = 0; i < previous.length; i += 2)
        pairs.push([winner(previous[i]), winner(previous[i + 1])])
      if (g.bronze && previous.length === 2 && previous.every((m) => loser(m))) {
        pairs.push(previous.map(loser))
        bronze = true
      }
    }
  } else
    pairs = circle(
      players.map((p) => p.no),
      n - 1,
      g.format === 'double',
    )
  const by = names(g)
  return pairs.map(([a, b], i) => ({
    a,
    b,
    result: a && b ? '' : 'bye',
    bronze: bronze && i === 1,
    ...(g.mode === 'fixed' && a && b
      ? { games: Array(g.boards).fill(''), lineups: { [a]: [...by[a].line], [b]: [...by[b].line] } }
      : {}),
  }))
}
export function record(g, round, index, result, board) {
  if (g.closed || round !== g.rounds.length - 1) throw Error('历史轮次已锁定，请先撤销后续轮次')
  if (result && !resultCodes.includes(result)) throw Error('无效成绩')
  const m = g.rounds[round][index]
  if (!m.a || !m.b) throw Error('轮空台自动计分')
  if (m.games) {
    if (!Number.isInteger(board) || board < 0 || board >= m.games.length) throw Error('请选择台次')
    m.games[board] = result
    m.result = boardResult(g, m).result
  } else {
    if (g.format === 'ko' && ['D', 'both'].includes(result)) throw Error('淘汰赛必须决出胜者')
    m.result = result
  }
}
export function drawNumbers(g, mode, seed) {
  if (g.rounds.length) throw Error('已有对阵，不能重新编号')
  let order = mode === 'random' ? shuffle(g.players) : [...g.players]
  if (mode === 'rating') order.sort((a, b) => b.rating - a.rating)
  if (mode === 'team') order.sort((a, b) => a.team.localeCompare(b.team, 'zh-CN'))
  if (seed !== 'off') {
    const top = order.filter((x) => x.seed),
      rest = order.filter((x) => !x.seed)
    top.forEach((x, i) =>
      rest.splice(seed === 'first' ? i : Math.floor((i * order.length) / top.length), 0, x),
    )
    order = rest
  }
  order.forEach((x, i) => (x.no = i + 1))
  g.fixed = []
  g.bans = []
}
