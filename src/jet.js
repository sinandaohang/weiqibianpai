import { newGroup, person, ties, complete, boardResult, value, invert } from './engine.js'

// Read only the tournament columns in compatible Jet 4 files. No SQL,
// Access application objects, macros, attachments or linked tables.
const utf16 = new TextDecoder('utf-16le')
function text(bytes) {
  if (bytes[0] !== 255 || bytes[1] !== 254) return utf16.decode(bytes)
  let s = '',
    short = true
  for (let i = 2; i < bytes.length; ) {
    const code = short ? bytes[i++] : bytes[i++] | (bytes[i++] << 8)
    if (code === 0) short = !short
    else s += String.fromCharCode(code)
  }
  return s
}
const H = (d, n) => d.getUint16(n, true),
  I = (d, n) => d.getUint32(n, true)
function view(b) {
  return new DataView(b.buffer, b.byteOffset, b.byteLength)
}
function columns(p, pages) {
  const chain = new Set()
  let bytes = pages[p],
    n = I(view(bytes), 4)
  while (n) {
    if (!pages[n] || chain.has(n) || chain.size > 15) throw Error('表头损坏')
    chain.add(n)
    const next = new Uint8Array(bytes.length + 4088)
    next.set(bytes)
    next.set(pages[n].subarray(8), bytes.length)
    bytes = next
    n = I(view(pages[n]), 4)
  }
  const d = view(bytes),
    count = H(d, 45),
    base = 63 + 12 * I(d, 51)
  if (count > 1024) return []
  let pos = base + count * 25
  return Array.from({ length: count }, (_, i) => {
    const at = base + i * 25,
      len = H(d, pos)
    pos += len + 2
    if (pos > bytes.length) throw Error('字段长度无效')
    return {
      name: utf16.decode(bytes.subarray(pos - len, pos)),
      t: bytes[at],
      k: H(d, at + 5),
      v: H(d, at + 7),
      fixed: bytes[at + 15] & 1,
      offset: H(d, at + 21) + 2,
    }
  })
}
function row(pages, n, j, depth = 0) {
  if (depth > 3) throw Error('无法读取转移行')
  const page = pages[n],
    d = view(page),
    raw = H(d, 14 + j * 2),
    start = raw & 4095,
    end = j ? H(d, 12 + j * 2) & 4095 : 4096
  if (!depth && raw & 32768) return
  if (raw & 16384) return row(pages, I(d, start) >>> 8, page[start], depth + 1)
  return page.subarray(start, end)
}
function read(pages, n, fields, keep) {
  const cols = fields.filter((x) => keep.includes(x.name))
  const out = []
  pages.forEach((page, p) => {
    const d = view(page)
    if (page[0] !== 1 || I(d, 4) !== n) return
    for (let j = 0; j < H(d, 12); j++) {
      const bytes = row(pages, p, j)
      if (!bytes?.length) continue
      const r = view(bytes),
        count = H(r, 0),
        end = bytes.length - Math.ceil(count / 8),
        obj = {}
      for (const { name, t, k, v, fixed, offset } of cols) {
        if (k >= count) continue
        const present = !!(bytes[end + (k >> 3)] & (1 << (k % 8)))
        if (t === 1) obj[name] = present
        else if (present && fixed) {
          if (t === 2) obj[name] = bytes[offset]
          if (t === 3) obj[name] = r.getInt16(offset, true)
          if (t === 4) obj[name] = r.getInt32(offset, true)
          if (t === 6) obj[name] = r.getFloat32(offset, true)
        } else if (present && t === 10) {
          const i = end - 4 - v * 2
          obj[name] = text(bytes.subarray(H(r, i), H(r, i - 2)))
        }
      }
      out.push(obj)
    }
  })
  return out
}
const resultMap = new Map([
  ['00', ''],
  ['12', 'A'],
  ['21', 'B'],
  ['33', 'D'],
  ['61', 'af'],
  ['16', 'bf'],
  ['66', 'both'],
])
function decodeResult(left, right) {
  if (!left || !right) throw Error('先后手记录不完整')
  const result = resultMap.get('' + left.result + right.result)
  if (result === undefined) throw Error('特殊局分')
  return result
}

// Join the two team rows to their actual lineups by team name and round.
// Only accept alternating boards whose individual results explain the match.
function fixedBoards(group, players, teams, games, settings) {
  const boards = settings.iThs
  if (!teams.length || !Number.isInteger(boards) || boards < 1 || boards > 32)
    throw Error('特殊定台规则')
  const byName = new Map(teams.map((t) => [t.name, t]))
  if (byName.size !== teams.length) throw Error('重复队名')
  const byId = new Map(players.map((p) => [p.id, p]))
  const rosters = new Map(teams.map((t) => [t.number, []]))
  for (const p of players) {
    const t = byName.get(p.troop)
    if (!t) throw Error('无法关联队员')
    rosters.get(t.number).push(p)
  }
  const lineups = new Map()
  for (const row of games) {
    const p = byId.get(row.playid)
    if (!p || row.Seat <= 0) continue
    const key = byName.get(p.troop).number + '-' + row.Bout
    if (!lineups.has(key)) lineups.set(key, new Map())
    const line = lineups.get(key)
    if (line.has(row.Seat)) throw Error('重复台次')
    if (row.Seat > boards && row.result) throw Error('特殊替补局分')
    line.set(row.Seat, { ...row, player: p })
  }
  const fixed = {
    ...group,
    mode: 'fixed',
    boards,
    win: settings.victory_c,
    bye: settings.victory_c,
    draw: settings.deuce_c,
    loss: settings.fail_c,
    boardWin: settings.victory_h,
    boardDraw: settings.deuce_h,
    boardLoss: settings.fail_h,
    formula: group.format === 'swiss' ? 'teamStage' : 'opp',
    players: teams.map((t) => person(t.name, t.number, t.troop || '', t.IRating || 0)),
  }
  if (
    ![fixed.win, fixed.draw, fixed.loss, fixed.boardWin, fixed.boardDraw, fixed.boardLoss].every(
      Number.isFinite,
    )
  )
    throw Error('缺少局分设置')
  const byNo = new Map(fixed.players.map((p) => [p.no, p]))
  for (const [i, round] of group.rounds.entries()) {
    for (const m of round) {
      const { a, b } = m
      if (!a || !b) throw Error('团体轮空')
      const sides = [a, b].map((no) => lineups.get(no + '-' + (i + 1)))
      m.games = []
      m.lineups = {}
      for (let j = 0; j < boards; j++) {
        const left = sides[j % 2]?.get(j + 1),
          right = sides[1 - (j % 2)]?.get(j + 1)
        if (left?.order !== 0 || right?.order !== 1) throw Error('特殊台次或替补')
        const result = decodeResult(left, right)
        const rule = { win: fixed.boardWin, draw: fixed.boardDraw, loss: fixed.boardLoss }
        if (
          result &&
          (Math.abs(value(rule, result) - left.score) > 1e-5 ||
            Math.abs(value(rule, invert(result)) - right.score) > 1e-5)
        )
          throw Error('特殊分台计分')
        m.games.push(result)
      }
      if (boardResult(fixed, m).result !== m.result) throw Error('场分与分台结果不符')
      for (const [index, no] of [a, b].entries()) {
        const active = Array.from({ length: boards }, (_, j) => sides[index].get(j + 1).player)
        const line = active
          .concat(rosters.get(no).filter((p) => !active.includes(p)))
          .map((p) => p.name || '队员' + p.number)
        m.lineups[no] = line
        byNo.get(no).line = [...line]
      }
    }
  }
  return fixed
}

export function readJet(bytes) {
  if (
    bytes.length % 4096 ||
    bytes.length > 64 * 1024 * 1024 ||
    bytes[20] !== 1 ||
    String.fromCharCode(...bytes.slice(4, 19)) !== 'Standard Jet DB'
  )
    throw Error('仅支持 64 MB 以内的 Jet 4 赛事文件')
  const pages = Array.from({ length: bytes.length / 4096 }, (_, i) =>
    bytes.subarray(i * 4096, i * 4096 + 4096),
  )
  const schemas = []
  pages.forEach((d, p) => {
    if (d[0] !== 2 || I(view(d), 8) > 65536) return
    try {
      schemas.push([p, columns(p, pages)])
    } catch {
      /* continuation page */
    }
  })
  function table(keys, other = '') {
    const required = keys.split(' ')
    const match = schemas.find(([, cols]) => required.every((k) => cols.some((x) => x.name === k)))
    if (!match) throw Error('赛事文件表结构不兼容')
    return read(pages, ...match, required.concat(other.split(' ')))
  }
  const groups = table(
    'id name BpType Bout doneBout',
    'BsType ToopType victory deuce fail bGmcType sPtfFormat bXhIco bPtf bDecrMethod bDecrType jusum iThs victory_c deuce_c fail_c victory_h deuce_h fail_h bGmcType1 bPtf1 sPtfFormat1 bDecrMethod1 bDecrType1 bArrangeLy',
  )
  const members = table('id Group number name iType', 'troop bSeeds IRating RRating warning')
  const games = table('playid Bout Seat result order', 'score rival move')
  const rules = table('Group Bout priority evite', 'order move')
  const ids = {
    1: 'opp',
    4: 'prog',
    6: 'wins',
    7: 'direct',
    8: 'backWins',
    9: 'foul',
    11: 'board',
    15: 'lead',
    14: 'sb',
    21: 'reverse',
    ...Object.fromEntries(Object.entries(ties).map(([id, t]) => [t, id])),
  }
  return groups.map((g) => {
    const list = members.filter((p) => p.Group === g.id && p.iType === 0)

    const format = g.BpType === 5 ? 'cross' : ['swiss', 'single', 'double'][g.BpType]
    const personal = format === 'cross' && g.ToopType === 1
    const fixed = g.ToopType === 1 && ['swiss', 'single'].includes(format)
    const teams = members.filter((p) => p.Group === g.id && p.iType === 1)
    const nos = new Map((fixed ? teams : list).map((p) => [p.id, p.number]))
    const setting = (key) => (personal ? g[key + '1'] : undefined) ?? g[key]
    const first = rules.find((x) => x.Group === g.id && x.Bout === 1)
    const roundRules = []
    for (const rule of rules)
      if (rule.Group === g.id && rule.Bout >= 1 && rule.Bout <= g.Bout)
        roundRules[rule.Bout - 1] = [rule.priority, rule.order, rule.move]
    const second = rules.find((x) => x.Group === g.id && x.Bout === 2)
    const decrement =
      (setting('bDecrMethod') ? 'reverse' : 'forward') + (setting('bDecrType') === 1 ? 'Pts' : '')
    const group = newGroup({
      name: g.name || '导入组别',
      format: format || 'swiss',
      game: '棋类',
      sides: ['黑白', '红黑', '白黑'][g.bXhIco] || '黑白',
      limit: g.Bout || 7,
      mode: g.BsType ? 'sum' : 'individual',
      win: g.victory ?? 2,
      bye: g.victory ?? 2,
      draw: g.deuce ?? 1,
      loss: g.fail ?? 0,
      method: setting('bGmcType') === 0 ? 'total' : 'points',
      first: ['near', 'ends', 'half', 'random'][first?.priority] || 'near',
      pairSort: ['number', 'opp', 'rank'][g.bArrangeLy] || 'number',
      next: ['near', 'ends', 'half'][second?.priority] || 'near',
      float: second?.move ?? true,
      balance: second?.order === 0 ? 'balance' : 'avoid',
      color:
        ['small', 'large', 'oddLarge', 'oddSmall', 'evenLarge', 'evenSmall', 'alt', 'rev', 'level'][
          first?.order
        ] || 'small',
      breaks: setting('bPtf')
        ? [
            ...new Set(
              (setting('sPtfFormat') || '')
                .split(';')
                .map((x) => (x === '逐轮递减法' || x === '21' ? decrement : ids[x]))
                .filter(Boolean),
            ),
          ]
        : [],
      players: list.map((p) => ({
        ...person(p.name || '选手' + p.number, p.number, p.troop || '', p.IRating || 0),
        level: p.RRating || '',
        seed: !!p.bSeeds,
        foul: p.warning || 0,
      })),
    })
    // Keep recorded movement separate from the group passed to createRound.
    const recordedMoves = []
    let reason = ''
    try {
      if (!format || (g.ToopType > 0 && !personal && !fixed)) throw Error('特殊赛制')
      const all = games.filter((r) => nos.has(r.playid))
      for (let i = 1; i <= Math.min(g.Bout, g.doneBout + 1); i++) {
        const desks = new Map()
        for (const r of all.filter((r) => r.Bout === i && r.Seat > 0)) {
          if (!desks.has(r.Seat)) desks.set(r.Seat, [])
          desks.get(r.Seat).push(r)
        }
        if (!desks.size) break
        if (format === 'swiss')
          recordedMoves.push(
            all
              .filter((r) => r.Bout === i && r.Seat > 0 && [0, 1, 2].includes(r.move))
              .map((r) => [nos.get(r.playid), r.move]),
          )
        const rr = Array.from(desks)
          .sort((a, b) => a[0] - b[0])
          .map(([seat, rows], idx) => {
            if (seat !== idx + 1 || rows.length > 2 || rows.some((x) => ![0, 1].includes(x.order)))
              throw Error('特殊台次')
            const sides = [0, 1].map((v) => rows.find((x) => x.order === v))
            const [a, b] = sides.map((r) => (r ? nos.get(r.playid) : null))
            if (rows.length === 1) {
              if (rows[0].result !== 1 || rows[0].score !== group.bye) throw Error('特殊轮空')
              return { a, b, result: 'bye' }
            }
            const result = decodeResult(...sides)
            if (
              fixed &&
              result &&
              (Math.abs(
                value({ win: g.victory_c, draw: g.deuce_c, loss: g.fail_c }, result) - sides[0].score,
              ) > 1e-5 ||
                Math.abs(
                  value({ win: g.victory_c, draw: g.deuce_c, loss: g.fail_c }, invert(result)) -
                    sides[1].score,
                ) > 1e-5)
            )
              throw Error('特殊场分')
            return { a, b, result }
          })
        if (group.rounds.length && !complete(group.rounds.at(-1))) throw Error('历史轮次未完成')
        group.rounds.push(rr)
      }
      if (group.rounds.length < Math.min(g.Bout, g.doneBout + 1)) throw Error('轮次缺失')
      if (fixed)
        return {
          group: fixedBoards(group, list, teams, games, g),
          reason: '',
          roundRules,
          recordedMoves,
        }
    } catch (e) {
      group.rounds = []
      reason = e.message
    }
    return { group, reason, roundRules, recordedMoves: reason ? [] : recordedMoves }
  })
}
