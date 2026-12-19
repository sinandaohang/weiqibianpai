'use strict'
// Read the Jet 4 layout found in the bundled 3.992 example. Never execute embedded content.
const GoEngine = require('./engine')
function readYunShe(buffer) {
  const view = new DataView(buffer),
    u8 = (p) => view.getUint8(p),
    u16 = (p) => view.getUint16(p, true),
    u32 = (p) => view.getUint32(p, true)
  const text = (p, n) => new TextDecoder('utf-16le').decode(new Uint8Array(buffer, p, n))
  const check = (ok, msg = '不支持该云蛇文件版本或数据不完整') => {
    if (!ok) throw Error(msg)
  }
  check(
    buffer.byteLength >= 4096 &&
      buffer.byteLength % 4096 === 0 &&
      buffer.byteLength <= 64 * 1024 * 1024 &&
      u8(20) === 1 &&
      new TextDecoder().decode(new Uint8Array(buffer, 4, 15)) === 'Standard Jet DB',
  )
  const tables = new Map()
  for (let page = 4096; page < buffer.byteLength; page += 4096) {
    if (u8(page) !== 2) continue
    let p = page + 63 + u32(page + 51) * 12 + u16(page + 45) * 25
    let end = page + 4096
    if (p >= end && u32(page + 4)) {
      const next = u32(page + 4) * 4096
      if (next + 4096 > buffer.byteLength) continue
      p = next + 8 + p - end
      end = next + 4096
    }
    const cols = []
    for (let i = 0; i < 6 && p + 2 <= end; i++) {
      const length = u16(p)
      if (length > 128 || p + length + 2 > end) break
      cols.push(text(p + 2, length))
      p += length + 2
    }
    tables.set(cols.join(',').toLowerCase(), page / 4096)
  }
  function rows(prefix) {
    const table = [...tables].find(([name]) => name.startsWith(prefix))?.[1]
    check(table)
    const out = []
    for (let page = 4096; page < buffer.byteLength; page += 4096) {
      if (u8(page) !== 1 || u32(page + 4) !== table) continue
      const n = u16(page + 12)
      check(n < 2041)
      let end = page + 4096
      for (let i = 0; i < n; i++) {
        const flags = u16(page + 14 + 2 * i),
          start = page + (flags & 4095)
        check(start <= end && start >= page + 14 + 2 * n)
        if (flags < 4096 && end - start > 4) {
          const flagsOffset = end - Math.ceil(u16(start) / 8)
          const offsets = flagsOffset - 4
          out.push({
            bit: (j) => Boolean(u8(flagsOffset + (j >> 3)) & (1 << (j % 8))),
            byte: (j) => u8(start + j),
            word: (j) => u16(start + j),
            int: (j) => u32(start + j),
            float: (j) => view.getFloat32(start + j, true),
            str(j) {
              const a = u16(offsets - j * 2),
                b = u16(offsets - j * 2 - 2)
              check(b >= a && start + b <= offsets)
              return text(start + a, b - a)
                .replaceAll('\0', '')
                .trim()
            },
          })
        }
        end = start
      }
    }
    return out
  }
  const people = rows('id,group,number,itype,name,troop')
  const games = rows('id,playid,bout,seat,rival,integral')
  const rules = rows('id,group,bout,evite,move,tcnull')
  const groups = rows('id,name,add,time,bout,donebout')
  const options = []
  for (const group of groups) {
    if (group.word(13) !== 0 || group.word(17) !== 0) continue
    const groupId = group.int(2),
      byId = new Map()
    for (const p of people)
      if (p.int(6) === groupId && p.word(12) === 0) {
        byId.set(p.int(2), { id: p.word(10), name: p.str(0), team: p.str(1), level: '' })
      }
    if (!byId.size) continue
    const name = group.str(0)
    options.push({
      name,
      size: byId.size,
      count: group.word(8),
      load() {
        const data = {
          ...GoEngine.defaults(),
          name: '云蛇导入',
          group: name,
          location: group.str(1),
          limit: group.word(6),
          win: group.float(20),
          draw: group.float(24),
          loss: group.float(28),
          bye: group.float(20),
          players: [...byId.values()],
          teamMode: 'none',
          later: 'half',
          source: 'ysbs',
          // Preserve the source codes independently of our interpretation. The older
          // help and schema disagree on the meaning of priority after the first round.
          roundParameters: [],
          originalScores: [],
        }
        const rounds = Array.from({ length: group.word(8) }, () => new Map())
        check(rounds.length <= 99)
        for (const x of games) {
          const p = byId.get(x.int(6)),
            round = rounds[x.word(10) - 1],
            seat = x.word(12)
          if (!p || !round || !seat || seat === 65535) continue
          const r = x.word(10) - 1
          const original = x.float(16)
          if (Number.isFinite(original)) (data.originalScores[r] ??= {})[p.id] = original
          if (!round.has(seat)) round.set(seat, [])
          round.get(seat).push({ id: p.id, side: x.word(24), result: x.byte(26), bye: x.word(14) === 1 })
        }
        const config = rules.filter((x) => x.int(6) === groupId).sort((a, b) => a.byte(10) - b.byte(10))
        for (const rule of config) {
          const k = rule.byte(10) - 1
          if (k < 0 || k >= rounds.length) continue
          data.roundParameters[k] = {
            evite: rule.byte(11),
            move: rule.bit(4),
            tcNull: rule.bit(5),
            priority: rule.byte(12),
            order: rule.int(13),
          }
        }
        const first = data.roundParameters[0]
        if (first) {
          data.first = ['near', 'ends', 'half', 'random'][first.priority] || 'half'
          data.firstColor =
            ['high', 'low', 'oddHigh', 'oddLow', 'oddLow', 'oddHigh', 'alternate', 'reverse'][
              first.order
            ] || 'alternate'
        }
        if (config.some((x) => x.byte(11) !== 0)) {
          data.teamMode = 'soft'
          data.avoid = Math.max(...config.filter((x) => x.byte(11) !== 0).map((x) => x.byte(10)))
        }
        data.rounds = rounds.map((round, k) =>
          [...round.keys()]
            .sort((a, b) => a - b)
            .map((seat, i) => {
              const [b, w, ...rest] = round.get(seat).sort((a, b) => a.side - b.side)
              check(seat === i + 1 && !rest.length, '台号不连续或含多局制数据，无法安全导入')
              if (!w && b.bye) return { b: b.id, w: 0, r: 'bye' }
              check(
                w && b.side === 0 && w.side === 1 && !b.bye && !w.bye,
                '无法确认第 ' + (k + 1) + ' 轮第 ' + seat + ' 台黑白方',
              )
              const r = {
                '1,2': 'B',
                '2,1': 'W',
                '3,3': 'D',
                '1,6': 'WF',
                '6,1': 'BF',
                '6,6': 'X',
                '0,0': '',
              }[b.result + ',' + w.result]
              check(r !== undefined, '遇到不支持的对局结果，未导入')
              return { b: b.id, w: w.id, r }
            }),
        )
        check(GoEngine.valid(data), '原赛事含未完成的历史轮次或不兼容字段')
        return data
      },
    })
  }
  check(options.length, '没有找到可导入的个人积分编排组')
  return options
}
function compare(g) {
  return g.rounds.map((round, i) => {
    const active = new Set(round.flatMap((m) => [m.b, m.w]))
    const parameters = g.roundParameters?.[i]
    const scores = g.originalScores?.[i]
    const before = new Map(GoEngine.standings(g, i).map((p) => [p.id, p]))
    const scoreDifferences = []
    for (const id of active) {
      if (!id || !Number.isFinite(scores?.[id])) continue
      const computed = before.get(id).score
      if (Math.abs(scores[id] - computed) > 1e-6) scoreDifferences.push([id, scores[id], computed])
    }
    let generated = [],
      error = ''
    try {
      generated = GoEngine.arrange({
        ...g,
        done: false,
        ...(parameters && {
          floatBalance: parameters.move ? 'yes' : 'no',
          banWalkover: parameters.tcNull ? 'yes' : 'no',
          teamMode: parameters.evite ? g.teamMode : 'none',
        }),
        players: g.players.map((p) => ({ ...p, out: !active.has(p.id) })),
        rounds: g.rounds.slice(0, i),
      })
    } catch (e) {
      error = e.message
    }
    const diffs = []
    let exact = 0,
      opponents = 0
    for (const [j, m] of round.entries()) {
      const auto = generated[j]
      const seat = generated.findIndex(
        (x) => (x.b === m.b && x.w === m.w) || (x.b === m.w && x.w === m.b),
      )
      if (seat !== -1) opponents++
      if (auto?.b === m.b && auto.w === m.w) exact++
      else {
        const kind =
          seat < 0
            ? m.w
              ? '对手不同'
              : '轮空不同'
            : seat === j
              ? '黑白互换'
              : generated[seat].b === m.b
                ? '台号不同'
                : '台号和黑白不同'
        diffs.push([j + 1, m.b, m.w, auto?.b, auto?.w, kind])
      }
    }
    const involved = new Set(diffs[0]?.slice(1, 5).filter(Boolean))
    const context = [...involved].map((id) => {
      const p = before.get(id)
      return [id, p.score, p.colors || '—', p.opponents.map((o) => o.id).join('、') || '—']
    })
    return {
      round: i + 1,
      total: round.length,
      exact,
      opponents,
      diffs,
      error,
      parameters,
      context,
      scoreDifferences,
    }
  })
}
module.exports = { readYunShe, compare, readPairs }
function readPairs(g, text) {
  const ids = new Set(g.players.filter((p) => !p.out).map((p) => p.id))
  const games = []
  const lines = text
    .trim()
    .split(/\r?\n/)
    .filter((x) => x.trim())
  if (lines[0]?.startsWith('台号')) lines.shift()
  for (const line of lines) {
    const fields = line.trim().split(/[ ,，\t]+/)
    if (fields.length !== 3 || !fields.every((v) => /^\d+$/.test(v)))
      throw Error('请逐行输入三列数字，轮空填 0')
    const [i, b, w] = fields.map(Number)
    if (i !== games.length + 1 || !b || !ids.delete(b) || (w && !ids.delete(w)))
      throw Error('台号必须从 1 连续递增，不能重复或使用非在赛编号')
    games.push({ b, w, r: w ? '' : 'bye' })
  }
  if (ids.size || !games.length || games.filter((x) => !x.w).length > 1)
    throw Error('请核对名单，确保每人恰好出场一次')
  return games
}
