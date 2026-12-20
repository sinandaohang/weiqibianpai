import {
  newGroup,
  person,
  createRound,
  record,
  formats,
  ties,
  defaults,
  resultCodes,
  boardResult,
} from './engine.js'
export function demo() {
  const people =
    '林知远 陈思齐 赵明轩 周子墨 江一鸣 沈嘉禾 苏雨桐 徐云舟 王若宁 刘承泽 李思源 张亦辰 顾清扬 许言之 郑可欣 蒋明哲'.split(
      ' ',
    )
  const g = newGroup({
    name: '公开组',
    limit: 5,
    players: people.map((name, i) => ({
      ...person(
        name,
        i + 1,
        ['青松棋院', '云谷棋社', '江南棋院', '弈星围棋', '清源棋社'][i % 5],
        1900 - i * 17,
      ),
      level: i < 5 ? '5段' : '4段',
    })),
  })
  for (const scores of ['AABABABA', 'BAABAABB', 'ABDA']) {
    g.rounds.push(createRound(g))
    ;[...scores].forEach((s, i) => record(g, g.rounds.length - 1, i, s))
  }
  return {
    v: 1,
    ei: 0,
    gi: 0,
    events: [
      {
        name: '青松杯围棋公开赛',
        demo: true,
        date: '2026-05-16',
        place: '杭州',
        groups: [g, newGroup({ name: '少年组', limit: 5 })],
      },
    ],
    templates: [],
  }
}
export function validate(d) {
  const check = (x) => {
    if (!x) throw Error('无法读取备份，文件内容不完整或版本不符')
  }
  const str = (x) => typeof x === 'string'
  check(d?.v === 1 && Array.isArray(d.events) && d.events.length > 0 && Array.isArray(d.templates))
  for (const t of d.templates) {
    check(str(t.name) && t.rules && typeof t.rules === 'object')
    if (t.rules.pairSort !== undefined) check(['number', 'opp', 'rank'].includes(t.rules.pairSort))
    for (const [k, v] of Object.entries(t.rules))
      check(
        Object.hasOwn(defaults, k) &&
          !['closed', 'rounds', 'players', 'name', 'fixed', 'bans', 'paused'].includes(k) &&
          (k === 'breaks'
            ? Array.isArray(v) && v.every((x) => Object.hasOwn(ties, x))
            : typeof v === typeof defaults[k]),
      )
  }
  for (const ev of d.events) {
    check(
      str(ev.name) && str(ev.date) && str(ev.place) && Array.isArray(ev.groups) && ev.groups.length > 0,
    )
    for (const g of ev.groups) {
      check(
        Object.hasOwn(formats, g.format) &&
          ['individual', 'sum', 'fixed'].includes(g.mode) &&
          Array.isArray(g.players) &&
          Array.isArray(g.rounds),
      )
      // The first offline release did not store an intra-group ordering.
      if (g.pairSort === undefined) g.pairSort = 'number'
      check(['number', 'opp', 'rank'].includes(g.pairSort))
      for (const [key, v] of Object.entries(defaults))
        check(Array.isArray(v) ? Array.isArray(g[key]) : typeof g[key] === typeof v)
      check(['points', 'total', 'rank'].includes(g.teamWay) && g.sides.length === 2)
      check(
        g.breaks.every((k) => Object.hasOwn(ties, k)) &&
          ['points', 'total'].includes(g.method) &&
          Number.isInteger(g.boards) &&
          g.boards >= 1 &&
          g.boards <= 32,
      )
      const ids = new Set()
      for (const p of g.players) {
        check(
          Number.isInteger(p.no) &&
            p.no > 0 &&
            !ids.has(p.no) &&
            str(p.name) &&
            str(p.team) &&
            str(p.level) &&
            Array.isArray(p.line) &&
            p.line.every(str) &&
            [p.rating, p.foul, p.aux].every(Number.isFinite),
        )
        ids.add(p.no)
      }
      for (const pair of [...g.bans, ...g.fixed])
        check(
          Array.isArray(pair) && pair.length === 2 && ids.has(pair[0]) && (!pair[1] || ids.has(pair[1])),
        )
      for (const r of g.rounds) {
        check(Array.isArray(r) && r.length)
        const seen = new Set()
        for (const m of r) {
          check(
            (m.a || m.b) &&
              (!m.a || !m.b ? m.result === 'bye' : ['', ...resultCodes].includes(m.result)),
          )
          for (const no of [m.a, m.b])
            if (no) {
              check(ids.has(no) && !seen.has(no))
              seen.add(no)
            }
          if (m.games) check(g.mode === 'fixed' && m.a && m.b)
          if (m.lineups) check(Object.values(m.lineups).every((x) => Array.isArray(x) && x.every(str)))
          if (g.mode === 'fixed' && m.a && m.b)
            check(
              Array.isArray(m.games) &&
                m.games.length === g.boards &&
                m.games.every((r) => ['', ...resultCodes].includes(r)) &&
                m.result === boardResult(g, m).result,
            )
        }
      }
    }
  }
  check(Number.isInteger(d.ei) && Number.isInteger(d.gi) && d.events[d.ei]?.groups[d.gi])
  return d
}
export const key = 'sinan.weiqi.local.v2'
export function saveFile(name, text, type = 'application/json') {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([text], { type }))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}
export function csv(title, rows) {
  saveFile(
    title + '.csv',
    '\uFEFF' +
      rows
        .map((r) =>
          r
            .map((s) => {
              let t = String(s ?? '')
              if (/^[=+@\-\t\r]/.test(t) && typeof s !== 'number') t = "'" + t
              return '"' + t.replaceAll('"', '""') + '"'
            })
            .join(','),
        )
        .join('\r\n'),
    'text/csv;charset=utf-8',
  )
}
export function parseNames(text, start) {
  return text
    .replace(/^\uFEFF/, '')
    .trim()
    .split(/\r?\n/)
    .filter((s) => s.trim())
    .map((line) =>
      (line.match(/("(?:[^"]|"")*"|[^,，\t]*)([,，\t]|$)/g) || []).slice(0, -1).map((t) =>
        t
          .replace(/[,，\t]$/, '')
          .trim()
          .replace(/^"(.*)"$/, '$1')
          .replaceAll('""', '"'),
      ),
    )
    .filter((a, i) => a[0] && !(i === 0 && ['姓名', '队名', '名称'].includes(a[0])))
    .map(([name, team, level, rating, sex, seed, line], i) => ({
      ...person(name, start + i, team || '', +rating || 0),
      level: level || '',
      sex: sex || '',
      seed: ['是', '1', '种子'].includes(seed),
      line: line?.split(/[、;；]/).filter(Boolean) || [],
    }))
}
export function roster(g) {
  return [
    [g.mode === 'fixed' ? '队名' : '姓名', '单位', '段级位', '等级分', '性别', '种子', '队员'],
    ...g.players
      .slice()
      .sort((a, b) => a.no - b.no)
      .map((p) => [p.name, p.team, p.level, p.rating, p.sex, p.seed ? '是' : '否', p.line.join('、')]),
  ]
}
export const presets = {
  '围棋 · 积分排名': {
    game: '围棋',
    format: 'swiss',
    sides: '黑白',
    win: 2,
    draw: 1,
    loss: 0,
    bye: 2,
    method: 'points',
    breaks: ['opp', 'wins', 'direct', 'aux'],
  },
  '围棋 · 总得分排名': {
    game: '围棋',
    format: 'swiss',
    sides: '黑白',
    win: 2,
    draw: 1,
    loss: 0,
    bye: 2,
    method: 'total',
    breaks: ['points', 'wins', 'direct', 'reverse'],
  },
  '象棋 · 对手分制': {
    game: '象棋',
    format: 'swiss',
    sides: '红黑',
    win: 2,
    draw: 1,
    loss: 0,
    bye: 2,
    method: 'points',
    breaks: ['opp', 'foul', 'wins', 'backWins', 'reverse'],
  },
  '象棋 · 累进分制': {
    game: '象棋',
    format: 'swiss',
    sides: '红黑',
    win: 2,
    draw: 1,
    loss: 0,
    bye: 2,
    method: 'points',
    breaks: ['prog', 'foul', 'wins', 'backWins', 'reverse'],
  },
  '国际象棋 · 瑞士制': {
    game: '国际象棋',
    format: 'swiss',
    sides: '白黑',
    win: 1,
    draw: 0.5,
    loss: 0,
    bye: 1,
    first: 'half',
    method: 'points',
    breaks: ['opp', 'sb', 'wins'],
  },
  '个人 · 双循环': {
    mode: 'individual',
    format: 'double',
    win: 1,
    draw: 0.5,
    loss: 0,
    bye: 1,
    method: 'points',
    merge: true,
    breaks: ['direct'],
  },
  '团体 · 定台制': {
    format: 'swiss',
    mode: 'fixed',
    method: 'points',
    breaks: ['board', 'opp', 'wins'],
  },
}
