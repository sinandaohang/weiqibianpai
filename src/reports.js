import { printDocument } from './print'
import Go from '../engine'
export function parsePlayers(text, start) {
  const lines = text
    .trimEnd()
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .filter((x) => x.trim())
  const result = []
  for (const [i, line] of lines.entries()) {
    const fields = line.includes('\t')
      ? line.split('\t')
      : line.split(/[,，](?=(?:[^"]*"[^"]*")*[^"]*$)/)
    const [name, team = '', level = ''] = fields.map((x) =>
      x
        .trim()
        .replace(/^"(.*)"$/, '$1')
        .replaceAll('""', '"'),
    )
    if (!i && name === '姓名') continue
    if (!name || fields.length > 3 || name.length > 50 || team.length > 80 || level.length > 16)
      throw Error('请检查第 ' + (i + 1) + ' 行的姓名、单位和段级位')
    result.push({ id: start + result.length, name, team, level })
  }
  if (!result.length) throw Error('名单为空')
  return result
}
export function download(name, text, type) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([text], { type }))
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}
const num = (x) => +x.toFixed(3)
const titles = {
  people: '棋手名单',
  pair: '对阵表',
  chart: '个人成绩表',
  team: '团体成绩表',
  history: '逐轮成绩表',
  cards: '对局计分卡',
}
const title = (g, type, i) =>
  g.name +
  ' · ' +
  g.group +
  ' ' +
  (['cards', 'pair'].includes(type) ? '第 ' + (i + 1) + ' 轮 ' : '') +
  titles[type]
function rows(g, type, i) {
  const list = Go.standings(g)
  if (type === 'people')
    return [
      ['编号', '姓名', '单位', '段级位', '状态'],
      ...g.players.map((p) => [p.id, p.name, p.team, p.level, p.out ? '退赛' : '在赛']),
    ]
  if (type === 'history')
    return [
      ['编号', '姓名', ...g.rounds.map((_, j) => '第' + (j + 1) + '轮'), '积分'],
      ...list.map((p) => [p.id, p.name, ...p.history, num(p.score)]),
    ]
  if (type === 'pair' || type === 'cards') {
    const p = new Map(Go.standings(g, i).map((x) => [x.id, x]))
    const seat = (id) =>
      id ? [id, p.get(id).name, p.get(id).team, num(p.get(id).score)] : ['', '轮空', '', '']
    return [
      ['台号', '黑方编号', '黑方', '单位', '积分', '白方编号', '白方', '单位', '积分', '结果'],
      ...g.rounds[i].map(({ b, w, r }, j) => [j + 1, ...seat(b), ...seat(w), Go.results[r] || '']),
    ]
  }
  if (type === 'team') {
    const teams = new Map()
    for (const p of list)
      if (p.team) {
        if (!teams.has(p.team)) teams.set(p.team, { name: p.team, score: 0, sos: 0, names: [] })
        const t = teams.get(p.team)
        if (t.names.length < g.teamSize) {
          t.score += p.score
          t.sos += p.sos
          t.names.push(p.name)
        }
      }
    return [
      ['名次', '代表队', '计分棋手', '总积分', '对手分合计'],
      ...[...teams.values()]
        .sort((a, b) => b.score - a.score || b.sos - a.sos)
        .map((t, i) => [i + 1, t.name, t.names.join('、'), num(t.score), num(t.sos)]),
    ]
  }
  const keys = [...new Set([...g.order, 'score', 'sos', 'wins'])]
  return [
    ['名次', '编号', '棋手', '单位', ...keys.map((k) => Go.metrics[k]), '和局', '负局', '轮空'],
    ...list.map((p, i) => [
      i + 1,
      p.id,
      p.name + (p.out ? ' (退赛)' : ''),
      p.team,
      ...keys.map((k) => num(p[k])),
      p.draws,
      p.losses,
      p.byes,
    ]),
  ]
}
export function csv(g, type, i) {
  const quote = (v) =>
    '"' +
    (typeof v === 'string' && /^\s*[=+@-]/.test(v) ? "'" : '') +
    String(v).replaceAll('"', '""') +
    '"'
  download(
    title(g, type, i) + '.csv',
    '\uFEFF' +
      rows(g, type, i)
        .map((row) => row.map(quote).join(','))
        .join('\r\n'),
    'text/csv;charset=utf-8',
  )
}
export function report(g, type, i, raw = false) {
  const data = rows(g, type, i)
  if (raw) return data
  const frame = document.createElement('iframe')
  frame.style = 'position:fixed;left:-2000px;width:1200px;height:1200px;border:0'
  document.body.appendChild(frame)
  const doc = frame.contentDocument
  printDocument(doc, g, type, i, data)
  frame.contentWindow.onafterprint = () => frame.remove()
  frame.contentWindow.print()
}
