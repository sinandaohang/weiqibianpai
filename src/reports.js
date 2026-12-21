import { standings, teamRanks, boardResult, maxRounds, formats } from './engine.js'
const count = (n) => Array.from({ length: n }, (_, i) => i)
const index = (stats) => Object.fromEntries(stats.map((x) => [x.no, x]))
const col = (label, field, w = 1.6) => ({ label, field, name: field, w, cell: {}, items: [] })
const table = (spec) => spec.map((x) => col(...x))
export const leaves = (cols) => cols.flatMap((c) => (c.children ? leaves(c.children) : [c]))
const han = Object.fromEntries(
  Array.from('編號團隊稱單位勝負對後場桌積輪調數連續局資組別').map((x, i) => [
    x,
    Array.from('编号团队称单位胜负对后场桌积轮调数连续局资组别')[i],
  ]),
)
export const simplified = (s) =>
  Array.from(s)
    .map((c) => han[c] || c)
    .join('')
export const read = (r, name) => r[name] ?? r[simplified(name)] ?? ''
function identity(p, g) {
  return {
    编号: p.no,
    Number: p.no,
    number: p.no,
    个人编号: p.no,
    姓名: p.name,
    名称: p.name,
    Name: p.name,
    name: p.name,
    个人姓名: p.name,
    团队: p.team,
    单位: p.team,
    troop: p.team,
    个人团队: p.team,
    个人性别: p.sex,
    sex: p.sex,
    性别: p.sex,
    生日: p.birthday,
    证书号: p.certificate,
    TEL: p.phone,
    IDNumber: p.idNumber,
    证件号: p.idNumber,
    IRating: p.rating,
    K: p.k ?? g.kFactor,
    EffectiveBou: p.rated,
    DR: p.delta,
    IRatingNew: p.newRating,
    名次: p.rank,
    compositor: p.rank,
    积分: p.points,
    integral: p.points,
    SmallMark: p.opp,
    summation: p.total,
    总得分: p.total,
    Score: p.points,
    zjf: p.board,
    headjf: p.lead,
    Cumulative: p.prog,
    Zvic: p.direct,
    上调次数: p.up,
    下调次数: p.down,
    先后手次数: p.colors.reduce((a, b) => a + b, 0),
    先后手连续次数:
      (p.colors
        .join('')
        .match(/(?:(?<!-)1)+$|(?:-1)+$/)?.[0]
        .split('1').length || 1) - 1,
    对局表: p.h
      .map((h) => (h.other ? g.sides[h.side] + h.other + '(' + h.points + ')' : '轮空'))
      .join('  '),
  }
}
const resultText = (r, g) =>
  ({
    A: g.sides[0] + '胜',
    B: g.sides[1] + '胜',
    D: '和',
    af: g.sides[0] + '弃',
    bf: g.sides[1] + '弃',
    both: '双弃',
    bye: '轮空',
  })[r] || ''
function matches(g, i, kind, options) {
  const before = index(standings(g, g.rounds.slice(0, i)))
  const fixed = kind.includes('定台'),
    pairs = g.rounds[i] || []
  return pairs.flatMap((m, j) => {
    const a = before[m.a],
      b = before[m.b]
    const left = a?.name || '轮空',
      right = b?.name || '轮空'
    const row = {
      桌号: j + 1,
      Zh: j + 1,
      组别: g.name,
      轮次: i + 1,
      编号: a?.no,
      姓名: left,
      团队: a?.team,
      累分: a?.points,
      场分: a?.points,
      先后: g.sides[0],
      对手编号: b?.no,
      对手姓名: right,
      对手团队: b?.team,
      对手累分: b?.points,
      对手场分: b?.points,
      对手先后: g.sides[1],
      胜负: resultText(m.result, g),
      南北编号: a?.no,
      南北姓名: left,
      东西编号: b?.no,
      东西姓名: right,
      Club: a?.team,
      Club_H: b?.team,
      _block: g.name + '-' + i + '-' + j,
    }
    if (kind.endsWith('fs'))
      return count(options.deals || 16).map((n) => ({ ...row, SerialNumber: n + 1 }))
    if (fixed)
      return count(m.games?.length || g.boards || 1).map((n) => {
        const flipped = g.alternate && n % 2,
          game = m.games?.[n],
          sign = kind.startsWith('对局') ? '*' : ''
        return {
          ...row,
          Column1: n + 1,
          团队: left,
          对手团队: right,
          累分: a?.board,
          对手累分: b?.board,
          姓名: (flipped ? '' : sign) + (a?.line[n] ?? (!m.games ? left : '')),
          对手姓名: (flipped ? sign : '') + (b?.line[n] ?? (!m.games ? right : '')),
          胜负: resultText(game, g),
        }
      })
    return [row]
  })
}
function roundsFor(g, p, by, n, kind) {
  const played = p.h.filter((h) => h.other && ['A', 'D', 'B'].includes(h.r) && by[h.other]?.rating > 0)
  const avg = played.reduce((s, h) => s + by[h.other].rating, 0) / (played.length || 1)
  const diff = p.rating - avg
  const meta = {
    ...identity(p, g),
    Ra: avg,
    W: p.actual,
    We: p.expected,
    WeC: p.actual - p.expected,
    Dp: diff,
    DpH: Math.max(0, diff),
    DpL: Math.min(0, diff),
    'P*100': p.rated ? (p.actual * 100) / p.rated : 0,
    '(IRating+DR)': p.newRating,
    'Sum(得分)': p.points,
    'Sum(累分)': p.opp,
    最高分: n * g.win,
    _block: p.no,
  }
  let points = 0
  return count(n).map((i) => {
    const h = p.h.find((x) => x.i === i),
      q = by[h?.other],
      m = g.rounds[i]?.find((x) => x.a === p.no || x.b === p.no)
    const other = q?.no ?? (m ? (m.a === p.no ? m.b : m.a) : null)
    const op = by[other],
      side = m?.a === p.no ? 0 : 1
    if (h) points += h.points
    const data = {
      ...meta,
      Bout: i + 1,
      bNumber: op?.no ?? (m ? '轮空' : ''),
      xh: op ? g.sides[side] : '',
      score: h?.points,
      integral: h ? points : '',
      bintegral: q?.points,
    }
    if (kind.startsWith('等级分'))
      Object.assign(data, {
        number1: op?.no,
        name1: op?.name ?? (m ? '轮空' : ''),
        troop1: op?.team,
        Sex1: op?.sex,
        IRating1: op?.rating,
        integral: op?.points,
        Fide: op?.rating && played.includes(h) ? op.rating : '',
        df: played.includes(h) ? (h.r === 'A' ? 1 : h.r === 'D' ? 0.5 : 0) : '',
      })
    if (kind === '对局得分表')
      Object.assign(data, {
        number: op?.no,
        name: op?.name ?? (m ? '轮空' : ''),
        sex: op?.sex,
        troop: op?.team,
        IRating: op?.rating,
        RRating: op?.k ?? (op ? g.kFactor : ''),
        integral: op?.points,
      })
    return data
  })
}
export const matchReport = (g) => (g.mode === 'fixed' ? '台数编排表(定台)' : '台数编排表')
export function rankingReport(g, team) {
  if (!team) return '名次表'
  return { rank: '团队名次', points: '团队积分', total: '团队成绩' }[g.teamWay] || '团队成绩'
}
// Filtering must not change opponents or tiebreak scores. Renumber ties only
// after the standings for the entire group have been computed.
export function categoryStandings(stats, category) {
  if (!category) return stats
  const ranks = new Map()
  return stats
    .filter((p) => p.team === category || p.sex === category)
    .map((p, i) => {
      if (!p.rank) return p
      if (!ranks.has(p.rank)) ranks.set(p.rank, i + 1)
      return { ...p, rank: ranks.get(p.rank) }
    })
}
function teams(ev, g, kind, i) {
  const groups = kind.startsWith('多组') ? ev.groups : [g],
    way = kind.endsWith('名次') ? 'rank' : kind.endsWith('积分') ? 'points' : g.teamWay
  const totals = new Map()
  for (const group of groups) {
    const stats = standings(group, group.rounds.slice(0, i + 1))
    for (const t of teamRanks({ ...group, teamWay: way }, stats)) {
      const item = totals.get(t.name) || { name: t.name, rows: [], total: 0 }
      item.total += t.total
      item.rows.push(
        ...t.chosen.map((p) => ({ ...identity(p, group), 组别: group.name, compositor_Gr: p.rank })),
      )
      totals.set(t.name, item)
    }
  }
  const sorted = [...totals.values()].sort((a, b) => (a.total - b.total) * (way === 'rank' ? 1 : -1))
  let rank = 0
  return sorted.flatMap((t, j) => {
    if (!j || sorted[j - 1].total !== t.total) rank = j + 1
    return t.rows.map((r) => ({
      ...r,
      Sum: t.total,
      名次分: t.total,
      团队名次: rank,
      compositor: rank,
      _block: t.name,
    }))
  })
}
function allScores(layout, stats, g, n, empty, cycle) {
  const rows = stats.slice().sort((a, b) => a.no - b.no)
  const length = cycle ? rows.length : n
  const group = layout.columns.find((c) => c.children)
  if (group) {
    const sample = group.children[0]
    group.children = count(Math.max(1, length)).map((i) => ({
      ...sample,
      label: String(cycle ? (rows[i]?.no ?? 1) : i + 1),
      children: [
        {
          ...sample.children[0],
          name: 'r' + i,
          field: 'r' + i,
          label: g.mode === 'fixed' ? '局' : '对手',
        },
        {
          ...sample.children[1],
          name: 's' + i,
          field: 's' + i,
          label: g.mode === 'fixed' ? '场' : '得分',
        },
      ],
    }))
  }
  const total = layout.columns.find((c) => c.field === 'rival7')
  if (total) total.field = 'integral'
  if (g.mode !== 'fixed')
    for (const c of layout.columns)
      if (c.field === 'zjf') {
        c.field = 'SmallMark'
        c.label = '对手分'
      }
  return rows.map((p) => {
    const r = identity(p, g)
    if (empty)
      for (const k of ['integral', 'Cumulative', 'Zvic', 'zjf', 'SmallMark', 'compositor']) r[k] = ''
    if (!empty)
      for (const h of p.h) {
        const i = cycle ? rows.findIndex((o) => o.no === h.other) : h.i
        const m = g.rounds[h.i]?.find((m) => m.a === p.no || m.b === p.no)
        r['r' + i] = m?.games
          ? boardResult(g, m).scores[h.side]
          : h.other
            ? g.sides[h.side] + h.other
            : '空'
        r['s' + i] = h.points
      }
    return r
  })
}
// Keep the original forms immutable. Signatures printed on individual game
// cards belong to the card, so only normalize the report-wide sections here.
function prepareSignoff(layout, kind, meta, options) {
  const certificate = kind.includes('荣誉证书')
  let signed = false
  for (const name of ['PageHeader', 'ReportHeader', 'PageFooter', 'ReportFooter']) {
    const section = layout[name]
    if (!section) continue
    section.items = section.items.filter((c) => {
      if (c.type === 'Picture' && !c.field) return false
      if (/裁判|[编編]排[长長]/.test(c.text)) {
        signed = true
        return false
      }
      return !c.text?.includes('司南比赛编排')
    })
  }
  if (!signed && !certificate) return
  const raw = options.signedOn || meta.时间
  const match = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(raw)
  const date = match
    ? match[1] + '年' + Number(match[2]) + '月' + Number(match[3]) + '日'
    : raw || '　　年　　月　　日'
  layout.signoff = {
    certificate,
    traditional: !!layout.alias,
    judge: meta.裁判,
    director: meta.编排长,
    host: meta.主办单位,
    date,
  }
  if (certificate) {
    const body = layout.columns[0]
    body.items = body.items.filter((c) => !['主办单位', 'organizer', '时间', 'time'].includes(c.param))
    layout.signoff.bodyEnd = Math.max(...body.items.map((c) => c.rect[1] + c.rect[3]))
    return
  }
  // Leave the left side free for the existing QR code and first-move note.
  const items = (layout.ReportFooter?.items || []).map((c) =>
    c.type === 'Barcode'
      ? { type: 'Barcode', rect: [0, 0.35, 2.4, 2.4] }
      : { ...c, center: undefined, rect: [2.65, 0.4, 3.8, 0.75] },
  )
  layout.ReportFooter = { h: meta.主办单位 ? 3.8 : 3.05, items }
}
export function reportData(source, kind, ev, g, i, options = {}) {
  const layout = structuredClone(source)
  const rounds = g.rounds.slice(0, i + 1),
    stats = standings(g, rounds),
    by = index(stats)
  const n = Math.max(1, maxRounds(g), rounds.length)
  const ordered = stats.slice().sort((a, b) => a.no - b.no)
  const selected = options.person ? ordered.filter((p) => p.no === Number(options.person)) : ordered
  const meta = {
    标题: ev.name,
    赛事名: ev.name,
    title: ev.name,
    Title: ev.name,
    组别: g.name,
    group: g.name,
    Group: g.name,
    GroupName: g.name,
    地点: ev.place,
    address: ev.place,
    add: ev.place,
    时间: ev.date,
    time: ev.date,
    titme: ev.date,
    主办单位: options.host,
    裁判: options.judge,
    referee: options.judge,
    编排长: options.director,
    PlanningD: options.director,
    ButMess: options.note,
    子标题: g.name,
    subTitle: g.name,
    轮次: i + 1,
    Round: i + 1,
    http: options.url,
    http1: options.url,
    Http: options.url,
    web: options.url,
    Codefile: options.url,
  }
  let rows = []
  if (kind.startsWith('台数编排表') || kind.startsWith('对局计分卡') || kind === '扑克双人赛(计算表)') {
    rows = kind.includes('循环赛')
      ? g.rounds.flatMap((_, j) => matches(g, j, kind, options))
      : kind.includes('多组')
        ? ev.groups.flatMap((group) => matches(group, i, kind, options))
        : matches(g, i, kind, options)
    if (kind.includes('多组')) layout.columns.unshift(col('组别', '组别', 2))
    if (kind.startsWith('台数编排表'))
      for (const c of layout.columns)
        if (c.children && ['红方', '黑方', '紅方'].includes(c.label))
          c.label = g.sides[c.label === '黑方' ? 1 : 0] + '方'
  } else if (kind === '桌号卡') {
    rows = count(
      options.tables || Math.max(g.rounds[i]?.length || 0, Math.ceil(ordered.length / 2), 1),
    ).map((j) => ({ Zh: j + 1 }))
  } else if (kind === '工作证') {
    rows = (options.staff || '')
      .split('\n')
      .filter(Boolean)
      .map((x) => {
        const [Name, ...job] = x.trim().split(/[\t,， ]+/)
        return { Name, Job: job.join(' ') }
      })
  } else if (kind.startsWith('名单卡') || kind === '多组名单卡') {
    rows = (kind === '多组名单卡' ? ev.groups : [g]).flatMap((t) =>
      t.players
        .slice()
        .sort((a, b) => a.no - b.no)
        .flatMap((p) =>
          (kind.includes('定台') && p.line.length ? p.line : [p.name]).map((Name) => ({
            Number: p.no,
            Name,
            troop: kind.includes('定台') ? p.name : p.team,
            GroupName: t.name,
          })),
        ),
    )
  } else if (kind.includes('团队')) {
    rows = teams(ev, g, kind, i)
    if (kind === '团队成绩') {
      const total = layout.columns.find((c) => c.field === 'Sum')
      if (total)
        total.label =
          { rank: '名次之和', points: '积分之和', total: '总得分之和' }[g.teamWay] || total.label
    }
  } else if (kind.includes('成绩表') && !kind.includes('扑克'))
    rows = allScores(layout, stats, g, n, kind.includes('空'), kind.includes('循环赛'))
  else if (/^(积分卡|等级分|对局得分表)/.test(kind)) {
    rows = selected.flatMap((p) => roundsFor(g, p, by, n, kind))
  } else if (kind.includes('证书')) {
    rows = stats
      .filter(
        (p) =>
          p.rank &&
          (!options.person || +options.person === p.no) &&
          (!options.top || p.rank <= +options.top),
      )
      .flatMap((p) =>
        (kind.includes('个人') && p.line.length ? p.line : [p.name]).map((name) => ({
          ...identity(p, g),
          姓名: name,
          名次: kind.includes('段级') ? p.level : '第' + p.rank + '名',
        })),
      )
  } else if (kind === '综合统计表') {
    layout.columns = table([
      ['组别', '组别', 3],
      ['赛制', '赛制', 3],
      ['人数', '人数'],
      ['单位', '单位'],
      ['男', '男'],
      ['女', '女'],
      ['退赛', '退赛'],
      ['轮次', '轮次'],
      ['对局', '对局'],
      [g.sides[0] + '胜', 'A'],
      ['和', 'D'],
      [g.sides[1] + '胜', 'B'],
      ['弃权', '弃权'],
      ['轮空', '轮空'],
    ])
    rows = ev.groups.map((t) => {
      const m = t.rounds.flat(),
        sum = (...v) => m.filter((x) => v.includes(x.result)).length
      return {
        组别: t.name,
        赛制: formats[t.format],
        人数: t.players.length,
        单位: new Set(t.players.map((x) => x.team).filter(Boolean)).size,
        男: t.players.filter((p) => p.sex === '男').length,
        女: t.players.filter((p) => p.sex === '女').length,
        退赛: t.players.filter((p) => p.out).length,
        轮次: t.rounds.length,
        对局: sum('A', 'B', 'D'),
        A: sum('A'),
        D: sum('D'),
        B: sum('B'),
        弃权: sum('af', 'bf', 'both'),
        轮空: sum('bye'),
      }
    })
  } else if (kind === '台次例表') {
    layout.columns = table([
      ['轮次', '轮次'],
      ['台号', '桌号'],
      ['编号', '编号'],
      [g.sides[0] + '方', '姓名', 3],
      ['成绩', '胜负'],
      [g.sides[1] + '方', '对手姓名', 3],
      ['编号', '对手编号'],
    ])
    rows = g.rounds.flatMap((_, j) => matches(g, j, kind, options))
  } else if (kind.startsWith('对阵图') || kind.startsWith('OrCode')) rows = [{}]
  else {
    const ranked = kind.startsWith('名次表') ? categoryStandings(stats, options.category) : stats
    rows = ranked.map((p) => identity(p, g))
    if (kind.startsWith('名次表')) {
      if (options.category) meta.组别 = meta.Group = g.name + ' · ' + options.category
      meta.轮次 = meta.Round = rounds.length ? ' 第' + rounds.length + '轮' : ''
      if (kind === '名次表' && g.mode !== 'fixed')
        layout.columns = table([
          ['编号', 'number', 1],
          ['单位', 'troop', 2.7],
          ['姓名', 'name', 2],
          ['积分', 'integral'],
          ['对手分', 'SmallMark'],
          ['累进分', 'Cumulative'],
          ['胜局', 'wins'],
          ['总得分', 'summation'],
          ['名次', 'compositor', 1],
        ])
      rows.forEach((r, j) => (r.wins = ranked[j].wins))
      if (kind === '名次表横') {
        const h = layout.columns.find((x) => x.children)
        if (h)
          h.children = count(Math.max(3, rounds.length)).map((j) =>
            col(String(j + 1), 'mc' + (j + 1), 1),
          )
        rounds.forEach((_, j) => {
          const s = index(categoryStandings(standings(g, rounds.slice(0, j + 1)), options.category))
          rows.forEach((r) => (r['mc' + (j + 1)] = s[r.number]?.rank))
        })
      }
    }
    if (kind === '名单列表') rows.sort((a, b) => a.number - b.number)
  }
  if (options.manual && kind.includes('扑克')) {
    const lines = options.manual.trim().split('\n')
    const keys = lines
      .shift()
      .split('\t')
      .map((s) => s.trim())
    lines.forEach((s, j) => {
      const values = s.split('\t')
      rows[j] = { ...rows[j], ...Object.fromEntries(keys.map((k, i) => [k, values[i]])) }
    })
  }
  if (!rows.length) rows = [{}]
  prepareSignoff(layout, kind, meta, options)
  return { layout, rows, meta, kind, rounds }
}

export function paginate({ layout: l, kind, rows }) {
  const [w, h] = l.paper,
    [left, top, right, bottom] = l.inset
  const width = (w - left - right - (l.n - 1) * l.gap) / l.n
  const start = top + (l.PageHeader?.h || 0) + (l.ReportHeader?.h || 0)
  const end = h - bottom - (l.PageFooter?.h || 0)
  const capacity = end - start
  const header = (l.GroupHeader?.h || 0) + l.head.h
  const footer = l.GroupFooter?.h || 0,
    tail = l.ReportFooter?.h || 0
  const lines = l.body.h
  const pages = []
  let y = start,
    column = 0
  const newPage = () => {
    pages.push([])
    column = 0
    y = start
  }
  const next = () => {
    if (++column >= l.n) newPage()
    y = start
  }
  newPage()
  const blocks = []
  for (const r of rows) {
    if (!blocks.length || ((l.by || kind === '对局得分表') && r._block !== blocks.at(-1)[0]._block))
      blocks.push([])
    blocks.at(-1).push(r)
  }
  const single = kind.includes('证书') || kind.startsWith('对阵图')
  for (const block of blocks) {
    const height = header + block.length * lines + footer + tail
    if (kind === '对局得分表' && y > start) newPage()
    if (y > start && height <= capacity + 0.001 && height > end - y + 0.001) next()
    let offset = 0
    while (offset < block.length) {
      const leftRows = block.length - offset
      if (y > start && end - y + 0.001 < header + lines + footer) next()
      const fit = single
        ? 1
        : lines
          ? Math.max(1, Math.floor((end - y + 0.002 - header - footer) / lines))
          : leftRows
      let size = Math.min(fit, leftRows)
      if (tail && size === leftRows && header + size * lines + footer + tail > end - y + 0.002) {
        // Move data with the signature instead of printing an orphaned footer.
        if (size === 1 && y > start) {
          next()
          continue
        }
        if (size > 1)
          size = Math.max(
            1,
            Math.min(size - 1, Math.floor((end - y - header - footer - tail + 0.002) / lines)),
          )
      }
      const batch = block.slice(offset, offset + size)
      const hasTail = size === leftRows
      const bodyHeight = header + lines * size + footer
      pages
        .at(-1)
        .push({
          x: left + column * (width + l.gap),
          y,
          width,
          batch,
          block,
          offset,
          hasTail,
          bodyHeight,
        })
      offset += size
      y += bodyHeight + (hasTail ? tail : 0)
      if (offset < block.length) next()
    }
  }
  return pages
}
