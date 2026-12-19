const Go = require('../engine')

// Use the regular event API. Only touch this run's random ID and never delete a conflicting revision.
async function checkCloud(api, progress) {
  const id = crypto.randomUUID()
  const data = {
    ...Go.defaults(),
    name: '云端连接测试 ' + id.slice(0, 8),
    limit: 1,
    demo: true,
    players: [1, 2].map((id) => ({ id, name: '测试棋手' + id, team: '', level: '' })),
  }
  const read = async () => (await api('GET')).find((row) => row.id === id)
  progress('正在验证 Supabase 登录状态并读取赛事')
  if (await read()) throw Error('测试编号冲突，请重试')
  let revision = 0
  let creating = false
  try {
    progress('登录验证通过，正在创建临时赛事')
    creating = true
    const created = await api('PUT', { id, revision, data })
    revision = created.revision
    if (revision !== 1) throw Error('新赛事版本异常')
    progress('正在保存第 1 轮成绩')
    const round = Go.arrange(data)
    round[0].r = 'B'
    const updated = await api('PUT', { id, revision, data: { ...data, rounds: [round] } })
    revision = updated.revision
    progress('正在从 Neon 重新读取并核对成绩')
    const saved = await read()
    const game = saved?.data?.rounds?.[0]?.[0]
    if (
      revision !== 2 ||
      saved?.revision !== revision ||
      saved?.data?.name !== data.name ||
      game?.b !== round[0].b ||
      game?.w !== round[0].w ||
      game?.r !== 'B' ||
      Go.standings(saved.data)[0].score !== data.win
    )
      throw Error('读回的赛事版本、台次或积分与写入值不符')
  } catch (err) {
    if (creating && !revision && err.status === 409) creating = false
    throw err
  } finally {
    if (creating) {
      progress('正在清理临时赛事')
      try {
        // If a write response was lost, identify the test record before cleaning up.
        const row = await read()
        if (row) {
          if (row.data.name !== data.name || !row.data.demo || ![1, 2].includes(row.revision))
            throw Error('测试记录已变更')
          await api('DELETE', { id, revision: row.revision })
          if (await read()) throw Error('临时数据仍存在')
        }
      } catch {
        throw Error('无法确认清理结果，请重新连接后核对「' + data.name + '」')
      }
    }
  }
}
module.exports = { checkCloud }
