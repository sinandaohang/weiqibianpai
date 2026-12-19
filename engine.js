'use strict'
const Go = (() => {
  const formats = { swiss: '积分编排', single: '单循环', double: '双循环' }
  const results = {
    B: '黑胜',
    D: '和棋',
    W: '白胜',
    BF: '黑弃权',
    WF: '白弃权',
    X: '双弃权',
    bye: '轮空',
  }
  const metrics = {
    score: '积分',
    sos: '对手分',
    wins: '胜局',
    progressive: '累进分',
    sb: '循环小分',
    median: '中间分',
    total: '总得分',
    direct: '直胜',
    white: '后手局数',
    whiteWins: '后手胜局数',
    winSOS: '胜对手分',
    lossSOS: '负对手分',
    maxSOS: '最高对手分',
  }
  const firstModes = { half: '拦腰编排', near: '邻近编排', ends: '首尾编排', random: '随机编排' }
  const laterModes = { near: '邻近（奇数轮小号、偶数轮大号）', ends: '首尾编排', half: '拦腰编排' }
  const colorModes = {
    alternate: '1-2、4-3、5-6 型',
    reverse: '2-1、3-4、6-5 型',
    low: '小号先走',
    high: '大号先走',
    oddLow: '和号奇数小号先',
    oddHigh: '和号奇数大号先',
  }
  const laterColors = {
    balance: '平衡',
    avoid3: '避三优先平衡',
    number: '奇数轮小号先，偶数轮大号先',
    oddLow: '和号奇数小号先',
  }
  const teams = { none: '不回避', soft: '尽量回避（同分段）', strict: '强制回避' }
  const totals = {
    highest: '积分 + 对手分 ÷ (最高积分 / 2) − 轮数',
    progressive: '积分 + 累进分 ÷ (最高积分 / 2) − 轮数',
    rounds: '积分 + 对手分 ÷ 轮数 − 轮数',
  }
  const byesSOS = {
    fixed: '指定分',
    half: '已赛轮数 ÷ 2',
    remain: '已赛轮数 − 轮空轮次',
    inclusive: '已赛轮数 − 轮空轮次 + 1',
    min: '最低积分',
  }
  const defaults = () => ({
    name: '',
    group: '公开组',
    location: '',
    date: '',
    format: 'swiss',
    limit: 7,
    first: 'half',
    avoid: 3,
    later: 'near',
    firstColor: 'alternate',
    laterColor: 'avoid3',
    teamMode: 'soft',
    banWalkover: 'no',
    floatBalance: 'yes',
    totalMode: 'highest',
    byeMode: 'fixed',
    win: 2,
    draw: 1,
    loss: 0,
    bye: 2,
    byeSOS: 0,
    order: ['score', 'sos', 'wins', 'progressive'],
    teamSize: 3,
    players: [],
    rounds: [],
    done: false,
    demo: false,
  })
  function limit(g) {
    const n = g.players.length
    return g.format === 'swiss'
      ? g.limit
      : Math.max(0, (n + (n % 2) - 1) * (g.format === 'double' ? 2 : 1))
  }
  function standings(g, through = g.rounds.length) {
    const rows = g.players.map((p) => ({
      ...p,
      score: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      byes: 0,
      progressive: 0,
      floats: 0,
      freeWin: false,
      byeRounds: [],
      white: 0,
      whiteWins: 0,
      direct: 0,
      opponents: [],
      colors: '',
      balance: 0,
      history: [],
    }))
    const byId = new Map(rows.map((r) => [r.id, r]))
    for (const [index, round] of g.rounds.slice(0, through).entries()) {
      for (const { b, w, r } of round) {
        const black = byId.get(b),
          white = byId.get(w)
        if (!white) {
          black.byes++
          black.byeRounds.push(index + 1)
          black.score += g.bye
          black.history.push('轮空')
          continue
        }
        const diff = Math.sign(black.score - white.score)
        black.floats += diff
        white.floats -= diff
        for (const [p, opp, c, win] of [
          [black, white, '黑', r === 'B' || r === 'WF'],
          [white, black, '白', r === 'W' || r === 'BF'],
        ]) {
          p.colors += c
          p.balance += c === '黑' ? 1 : -1
          if (c === '白') {
            p.white++
            if (win) p.whiteWins++
          }
          if (win && (r === 'BF' || r === 'WF')) p.freeWin = true
          p.opponents.push({
            id: opp.id,
            played: Boolean(r),
            earned: !r ? 0 : win ? g.win : r === 'D' ? g.draw : g.loss,
            value: win ? 1 : r === 'D' ? 0.5 : 0,
          })
          if (r) {
            p.score += win ? g.win : r === 'D' ? g.draw : g.loss
            p[win ? 'wins' : r === 'D' ? 'draws' : 'losses']++
          }
          p.history.push(c + opp.id + (!r ? '待定' : win ? '胜' : r === 'D' ? '和' : '负'))
        }
      }
      rows.forEach((p) => {
        if (p.history.length <= index) p.history.push('缺席')
        p.progressive += p.score
      })
    }
    const highest = Math.max(...rows.map((p) => p.score)),
      lowest = Math.min(...rows.map((p) => p.score))
    const byeValue = (i) =>
      ({
        fixed: g.byeSOS,
        half: through / 2,
        remain: through - i,
        inclusive: through - i + 1,
        min: lowest,
      })[g.byeMode]
    for (const p of rows) {
      const scores = p.opponents.map((o) => byId.get(o.id).score).concat(p.byeRounds.map(byeValue))
      p.sos = scores.reduce((a, b) => a + b, 0)
      p.sb = p.opponents.reduce((a, o) => a + byId.get(o.id).score * o.value, 0)
      p.median = scores.length > 2 ? p.sos - Math.max(...scores) - Math.min(...scores) : p.sos
      p.maxSOS = Math.max(0, ...scores)
      p.winSOS = p.opponents.reduce((a, o) => a + (o.value === 1 ? byId.get(o.id).score : 0), 0)
      p.lossSOS = p.opponents.reduce(
        (a, o) => a + (o.played && o.value === 0 ? byId.get(o.id).score : 0),
        0,
      )
      const denom = g.totalMode === 'rounds' ? through : highest / 2
      p.total = denom
        ? p.score + (g.totalMode === 'progressive' ? p.progressive : p.sos) / denom - through
        : p.score
    }
    if (g.order.includes('direct')) {
      const groups = new Map()
      for (const p of rows) {
        const value = (g.order[0] === 'total' ? p.total : p.score).toFixed(9)
        if (!groups.has(value)) groups.set(value, new Set())
        groups.get(value).add(p.id)
      }
      for (const ids of groups.values()) {
        const tied = [...ids].map((id) => byId.get(id))
        if (
          tied.every(
            (p) =>
              new Set(p.opponents.filter((o) => o.played && ids.has(o.id)).map((o) => o.id)).size ===
              ids.size - 1,
          )
        ) {
          for (const p of tied)
            p.direct = p.opponents.reduce((s, o) => s + (ids.has(o.id) ? o.earned : 0), 0)
        }
      }
    }
    return rows.sort((a, b) => {
      for (const key of g.order) if (Math.abs(b[key] - a[key]) > 1e-9) return b[key] - a[key]
      return a.id - b.id
    })
  }

  // Edmonds' augmenting paths. Ordered edges give preferences, absent edges are hard constraints.
  function match(adj) {
    const n = adj.length,
      mates = Array(n).fill(-1)
    function augment(root) {
      const parent = Array(n).fill(-1),
        base = Array.from({ length: n }, (_, i) => i)
      const queue = [root],
        used = new Set(queue)
      function ancestor(a, b) {
        const path = new Set()
        while (true) {
          a = base[a]
          path.add(a)
          if (mates[a] < 0) break
          a = parent[mates[a]]
        }
        while (!path.has(base[b])) b = parent[mates[base[b]]]
        return base[b]
      }
      function mark(v, join, child, cycle) {
        while (base[v] !== join) {
          cycle.add(base[v])
          cycle.add(base[mates[v]])
          parent[v] = child
          child = mates[v]
          v = parent[child]
        }
      }
      for (let h = 0; h < queue.length; h++) {
        const v = queue[h]
        for (const u of adj[v]) {
          if (base[v] === base[u] || mates[v] === u) continue
          if (u === root || (mates[u] >= 0 && parent[mates[u]] >= 0)) {
            const join = ancestor(v, u),
              cycle = new Set()
            mark(v, join, u, cycle)
            mark(u, join, v, cycle)
            for (let i = 0; i < n; i++)
              if (cycle.has(base[i])) {
                base[i] = join
                if (!used.has(i)) {
                  used.add(i)
                  queue.push(i)
                }
              }
          } else if (parent[u] < 0) {
            parent[u] = v
            if (mates[u] < 0) {
              let end = u
              while (end >= 0) {
                const prev = parent[end],
                  next = mates[prev]
                mates[end] = prev
                mates[prev] = end
                end = next
              }
              return true
            }
            used.add(mates[u])
            queue.push(mates[u])
          }
        }
      }
      return false
    }
    for (let i = 0; i < n; i++) if (mates[i] < 0 && !augment(i)) return null
    return mates
  }
  function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[a[i], a[j]] = [a[j], a[i]]
    }
    return a
  }
  const game = (b, w = 0) => ({ b, w, r: w ? '' : 'bye' })
  function circle(g, k) {
    const ids = g.players.map((p) => p.id)
    if (ids.length % 2) ids.push(0)
    const period = ids.length - 1
    for (let i = 0; i < k % period; i++) ids.splice(1, 0, ids.pop())
    const games = []
    for (let i = 0; i < ids.length / 2; i++) {
      let a = ids[i],
        b = ids.at(-i - 1)
      if (!a || !b) games.push(game(a || b))
      else games.push(Boolean((i === 0 ? k % period : i) % 2) !== k >= period ? game(b, a) : game(a, b))
    }
    return games.sort((a, b) => Number(!a.w) - Number(!b.w))
  }
  function colorCost(p, black, avoid3 = true) {
    const side = black ? '黑' : '白'
    return (
      Math.abs(p.balance + (black ? 1 : -1)) * 4 +
      (avoid3 && p.colors.endsWith(side + side) ? 30 : p.colors.endsWith(side) ? 1 : 0)
    )
  }
  function arrange(g) {
    const k = g.rounds.length
    if (g.done || k >= limit(g)) throw Error('已达到计划轮数')
    if (g.rounds.at(-1)?.some((m) => !m.r)) throw Error('请先录完本轮所有成绩')
    if (g.format !== 'swiss') return circle(g, k)
    const a = standings(g).filter((p) => !p.out)
    if (a.length < 2) throw Error('至少需要两名在赛棋手')
    if (!k && g.first === 'random') shuffle(a)
    if (k)
      a.sort((x, y) => y.score - x.score || (g.later === 'near' && k % 2 ? y.id - x.id : x.id - y.id))
    const n = a.length,
      odd = n % 2
    const teamActive = k < g.avoid && g.teamMode !== 'none'
    const sameTeam = (p, q) => p.team && p.team === q.team
    const color = (p, b) => colorCost(p, b, g.laterColor === 'avoid3')
    const wish = (p) =>
      Math.sign(p.balance) ||
      (p.colors.endsWith('黑') ? 1 : p.colors.endsWith('白') ? -1 : p.byes ? 1 : 0)
    const groupBounds = new Map()
    a.forEach((p, i) => {
      if (!groupBounds.has(p.score)) groupBounds.set(p.score, [i, i])
      groupBounds.get(p.score)[1] = i
    })
    const seen = a.map((p) => new Set(p.opponents.map((o) => o.id)))
    const cost = (i, j) => {
      const p = a[i],
        q = a[j]
      if (!k) {
        const team = teamActive && sameTeam(p, q) ? 1000 : 0
        if (team) return team + Math.abs(i - j)
        if (g.first === 'ends') return Math.abs(i + j - (n - odd - 1))
        if (g.first === 'half') return Math.abs(Math.abs(i - j) - Math.ceil(n / 2))
        return Math.abs(i - j)
      }
      const colorPenalty = wish(p) === wish(q) ? 500 : 0
      const [lo, hi] = groupBounds.get(p.score)
      const order =
        g.later === 'ends'
          ? Math.abs(i + j - lo - hi)
          : g.later === 'half'
            ? Math.abs(Math.abs(i - j) - Math.floor((hi - lo + 1) / 2))
            : Math.abs(i - j)
      const team = teamActive && sameTeam(p, q) ? 1000 : 0
      const split = Math.floor((lo + hi + 1) / 2)
      const cross =
        hi - lo >= 3 && g.later === 'half' && p.score === q.score && i < split === j < split ? 200 : 0
      const move =
        g.floatBalance === 'yes' ? Math.sign(p.score - q.score) * (p.floats - q.floats) * 5 : 0
      const urgent =
        Math.abs(p.balance) >= 2 || Math.abs(q.balance) >= 2
          ? Math.min(color(p, true) + color(q, false), color(q, true) + color(p, false)) - 40
          : 0
      const preference = g.later === 'half' && colorPenalty ? cross + j - lo : cross + order
      return Math.abs(p.score - q.score) * 100000 + team + move + preference + colorPenalty + urgent
    }
    // A dummy vertex lets the bye move if a low-ranked player is needed for a legal pairing.
    const byes = a
      .map((_, i) => i)
      .filter((i) => !a[i].byes && (g.banWalkover !== 'yes' || !a[i].freeWin))
      .sort((i, j) => a[i].byes - a[j].byes || a[i].score - a[j].score || j - i)
    if (odd && !k && g.first === 'half' && byes.includes(Math.floor(n / 2))) {
      byes.unshift(...byes.splice(byes.indexOf(Math.floor(n / 2)), 1))
    }
    const edges = a.map((p, i) =>
      a
        .map((q, j) => j)
        .filter((j) => j !== i && !seen[i].has(a[j].id))
        .map((j) => [j, cost(i, j)])
        .sort((x, y) => x[1] - y[1])
        .map((x) => x[0]),
    )
    // Try the fewest prior byes first, even when that requires relaxing team avoidance.
    // For a nearly exhausted field also check that a following round remains feasible.
    let mates = null
    if (odd && !byes.length) throw Error('没有符合条件的轮空人选，请核对轮空和弃权设置')
    const full = edges.map((js, i) => js.map((j) => j + odd).concat(odd && byes.includes(i) ? [0] : []))
    if (odd) full.unshift(byes.filter((j) => !a[j].byes).map((j) => j + 1))
    const checkAhead =
      g.banWalkover !== 'yes' &&
      g.players.length === n &&
      a.every((p) => p.history.every((h) => h !== '缺席')) &&
      k + 1 < g.limit &&
      k >= n + odd - 5 &&
      k < n + odd - 2 &&
      n <= 64
    function viable(adj, depth = 0) {
      const candidate = match(adj)
      if (!candidate || !checkAhead) return candidate
      const remaining = full.map((js, i) => js.filter((j) => candidate[i] !== j))
      if (match(remaining)) return candidate
      if (depth < 2) {
        for (let i = 0; i < Math.min(candidate.length, 12); i++) {
          const j = candidate[i]
          if (i > j) continue
          const alternative = adj.slice()
          alternative[i] = adj[i].filter((v) => v !== j)
          alternative[j] = adj[j].filter((v) => v !== i)
          const found = viable(alternative, depth + 1)
          if (found) return found
        }
      }
      return null
    }
    for (const avoid of !teamActive ? [false] : g.teamMode === 'strict' ? [true] : [true, false]) {
      const adj = edges.map((list, i) => {
        const js = avoid
          ? list.filter(
              (j) => !sameTeam(a[i], a[j]) || (g.teamMode === 'soft' && a[i].score !== a[j].score),
            )
          : list
        return js.map((j) => j + odd).concat(odd && byes.includes(i) ? [0] : [])
      })
      if (odd) adj.unshift(byes.map((j) => j + 1))
      mates = viable(adj)
      if (
        mates &&
        avoid &&
        g.teamMode === 'soft' &&
        mates.some((v, i) => i >= odd && v >= odd && a[i - odd].score !== a[v - odd].score)
      ) {
        // Do not float players across score groups just to avoid their own team.
        continue
      }
      if (mates) break
    }
    if (!mates && teamActive && g.teamMode === 'strict')
      throw Error('无法在强制同队回避下完成配对，请调整回避设置')
    if (!mates) throw Error('找不到无重复对手的编排。请调整参赛名单、撤回上轮重排或提前结束比赛。')
    const round = []
    for (let i = 0; i < n; i++) {
      const j = mates[i + odd] - odd
      if (j <= i) continue
      const p = a[i],
        q = a[j]
      const small = Math.min(p.id, q.id),
        large = Math.max(p.id, q.id)
      const oddSum = (small + large) % 2 === 1
      const mode = k ? g.laterColor : g.firstColor
      const lowFirst =
        {
          alternate: round.length % 2 === 0,
          reverse: round.length % 2 === 1,
          low: true,
          high: false,
          oddLow: oddSum,
          oddHigh: !oddSum,
          number: k % 2 === 0,
        }[mode] ?? k % 2 === 0
      const diff = color(p, true) + color(q, false) - color(q, true) - color(p, false)
      let black = lowFirst ? small : large
      if (k && ['balance', 'avoid3'].includes(mode)) {
        if (diff !== 0) black = diff < 0 ? p.id : q.id
        else if (p.balance === q.balance && p.balance !== 0) black = p.balance > 0 ? p.id : q.id
      }
      round.push(game(black, black === small ? large : small))
    }
    if (odd) round.push(game(a[mates[0] - 1].id))
    return round
  }
  function valid(g) {
    const keys = Object.keys(defaults())
    if (
      !g ||
      typeof g.demo !== 'boolean' ||
      typeof g.done !== 'boolean' ||
      typeof g.format !== 'string' ||
      typeof g.first !== 'string'
    )
      return false
    if (
      !g ||
      ![
        [laterModes, g.later],
        [colorModes, g.firstColor],
        [laterColors, g.laterColor],
        [teams, g.teamMode],
        [totals, g.totalMode],
        [byesSOS, g.byeMode],
      ].every(([o, k]) => typeof k === 'string' && Object.hasOwn(o, k))
    )
      return false
    if (
      !g ||
      !keys.every((k) => Object.hasOwn(g, k)) ||
      !['name', 'date', 'location', 'group'].every((k) => typeof g[k] === 'string') ||
      !g.name.trim() ||
      !g.group.trim() ||
      !Object.hasOwn(formats, g.format) ||
      !Object.hasOwn(firstModes, g.first) ||
      !['limit', 'avoid', 'teamSize'].every((k) => Number.isInteger(g[k]) && g[k] >= 0 && g[k] <= 999) ||
      !g.limit ||
      !g.teamSize ||
      !['win', 'draw', 'loss', 'bye', 'byeSOS'].every(
        (k) => Number.isFinite(g[k]) && Math.abs(g[k]) <= 10000,
      ) ||
      !Array.isArray(g.order) ||
      !g.order.length ||
      !g.order.every((k) => typeof k === 'string' && Object.hasOwn(metrics, k)) ||
      !Array.isArray(g.players) ||
      !Array.isArray(g.rounds) ||
      g.rounds.length > limit(g)
    )
      return false
    const ids = new Set()
    for (const p of g.players) {
      if (
        !p ||
        !Number.isSafeInteger(p.id) ||
        p.id < 1 ||
        ids.has(p.id) ||
        !['name', 'team', 'level'].every((k) => typeof p[k] === 'string') ||
        !p.name.trim()
      )
        return false
      ids.add(p.id)
    }
    return g.rounds.every((round, i) => {
      const used = new Set()
      return (
        Array.isArray(round) &&
        round.length &&
        round.every((m) => {
          if (
            !m ||
            !ids.has(m.b) ||
            used.has(m.b) ||
            used.has(m.w) ||
            m.b === m.w ||
            typeof m.r !== 'string'
          )
            return false
          used.add(m.b)
          used.add(m.w)
          return m.w === 0
            ? m.r === 'bye'
            : ids.has(m.w) &&
                m.r !== 'bye' &&
                (Object.hasOwn(results, m.r) || (!m.r && !g.done && i === g.rounds.length - 1))
        })
      )
    })
  }
  return {
    laterModes,
    colorModes,
    laterColors,
    teams,
    totals,
    byesSOS,
    formats,
    results,
    metrics,
    firstModes,
    defaults,
    standings,
    limit,
    arrange,
    valid,
    shuffle,
  }
})()
if (typeof module !== 'undefined') module.exports = Go
