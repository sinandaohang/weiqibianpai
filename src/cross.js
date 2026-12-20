import calendars from './calendars.js'
const slots = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'

function teamsOf(players) {
  const teams = new Map()
  for (const p of players) {
    if (!teams.has(p.team)) teams.set(p.team, [])
    teams.get(p.team).push(p.no)
  }
  return [...teams.values()]
}

export function crossLimit(players) {
  const count = teamsOf(players).length
  return count >= 2 ? Math.ceil((players.length * (count - 1)) / count) : Math.ceil(players.length / 2)
}

// Player numbers can have gaps or alternate teams. Map team slots, never row IDs.
export function crossRound(players, history) {
  const teams = teamsOf(players)
  const size = teams[0]?.length
  if (players.some((p) => !p.team.trim()) || teams.length < 2 || teams.some((t) => t.length !== size))
    throw Error('对抗赛要求填写单位，且每队人数相同')
  const table = calendars[teams.length + '-' + size]
  const ids = teams.flat()
  const decode = (i) => table[i].match(/../g).map((pair) => [...pair].map((c) => ids[slots.indexOf(c)]))
  const rotate = (r) =>
    teams[0].map((a, i) => {
      const b = teams[1][(i + r) % size]
      return (r + i) % 2 ? [b, a] : [a, b]
    })
  // A manually swapped side or desk does not change which opponents have met.
  const follows = (schedule) =>
    history.every((round, i) => {
      const opponents = new Map()
      for (const m of round) {
        opponents.set(m.a, m.b)
        opponents.set(m.b, m.a)
      }
      return opponents.size === ids.length && schedule(i).every(([a, b]) => opponents.get(a) === b)
    })
  if (table && follows(decode)) return decode(history.length)
  if (teams.length === 2 && follows(rotate)) return rotate(history.length)
  if (!table && teams.length !== 2) throw Error('多人对抗赛支持三队各 2 或 4 人、四队各 3 人')
  throw Error('历史对手与对抗赛赛程不一致，请核对单位、编号与对阵')
}
