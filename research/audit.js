import fs from 'node:fs'
import { newGroup, person } from '../src/engine.js'
import { pathToFileURL } from 'node:url'
import { readJet } from '../src/jet.js'
import { replay, auditMoves, compareMethods, replayMethods } from '../src/replay.js'
const refs = JSON.parse(fs.readFileSync(new URL('./reference.json', import.meta.url)))

export function audit(id, next) {
  const ref = refs[id]
  const ids = [
    ...new Set(
      ref.rounds
        .flat(1)
        .flatMap(([a, b]) => [a, b])
        .filter(Boolean),
    ),
  ]
  const g = newGroup({
    win: ref.win,
    draw: ref.draw,
    bye: ref.win,
    limit: ref.rounds.length,
    first: ['near', 'ends', 'half'][ref.rules[0][0]],
    color: ref.rules[0][1] === 6 ? 'alt' : 'small',
    players: ids.map((no) => person('P' + no, no)),
    rounds: ref.rounds.map((r) =>
      r.map(([a, b, c]) => ({
        a,
        b,
        result: !a || !b ? 'bye' : { 0: '', 1: 'A', 2: 'B', 3: 'D', 6: 'af' }[c],
      })),
    ),
  })
  return replay(g, ref.rules, next)
}

function compareFile(path) {
  const stat = fs.statSync(path)
  if (!stat.isFile() || stat.size > 64 * 1024 * 1024) throw Error('请选择不超过 64 MB 的 .ysbs 赛事文件')
  const items = readJet(fs.readFileSync(path))
  let count = 0
  for (const [i, { group, roundRules, reason, recordedMoves }] of items.entries()) {
    if (group.format !== 'swiss' || reason || !group.rounds.length) continue
    count++
    const moves = auditMoves(group, recordedMoves)
    const total = (k) => moves.reduce((s, r) => s + r[k], 0)
    console.log(
      '第 ' +
        (i + 1) +
        ' 组，原表上下调标记 ' +
        (total('known') ? total('correct') + '/' + total('known') : '缺失'),
    )
    console.table(
      compareMethods(group, roundRules).map((c) => ({
        方式: c.label,
        已核对轮次: c.rounds + '/' + group.rounds.length,
        台数: c.desks,
        同台同向: c.exact,
        对手相同: c.opponents,
        首次差异或错误: c.first ?? (c.rounds === group.rounds.length ? '无' : '未核对完'),
      })),
    )
  }
  if (!count) throw Error('没有可核对的积分赛历史')
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  if (process.argv.length > 2) {
    for (const path of process.argv.slice(2)) {
      console.log('文件', path)
      try {
        compareFile(path)
      } catch (e) {
        console.error(e.message)
        process.exitCode = 1
      }
    }
  } else
    for (const [id, method] of [
      [1, ''],
      [1, 'floatHalf'],
      [1, 'half'],
      [1, 'ends'],
      [2, 'near'],
      [5, 'near'],
    ]) {
      console.log('第 ' + id + ' 组，第二轮起' + replayMethods[method])
      console.table(
        audit(id, method).map((x) => ({
          轮: x.round,
          台数: x.desks,
          同台同向: x.exact,
          对手相同: x.opponents,
          给定对手后先后手: x.known ? x.correct + '/' + x.known : '—',
          首个差异: x.mismatch,
        })),
      )
    }
}
