'use strict'
const Go = require('../engine')
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
const table = 'weiqi_tournaments_v1'
const conflict = '赛事版本已变化，请刷新后再操作。'
const setup = '请确认 Neon 已安装赛事权限脚本，并刷新 Data API 的架构缓存。'

function fail(status, message) {
  throw Object.assign(new Error(message), { status })
}

// Only the user's Supabase access token goes to the Data API. Never send a database URL.
async function neonEvents(base, token, owner, method, body, request = fetch) {
  if (!uuid.test(owner) || !token) fail(401, '请重新登录。')
  async function query(path, verb = 'GET', payload) {
    const headers = { Authorization: 'Bearer ' + token, Accept: 'application/json' }
    if (verb !== 'GET') headers.Prefer = 'return=representation'
    if (payload) headers['Content-Type'] = 'application/json'
    let res
    try {
      res = await request(base + '/' + path, {
        method: verb, headers, body: payload ? JSON.stringify(payload) : undefined,
        cache: 'no-store', credentials: 'omit', redirect: 'error', signal: AbortSignal.timeout(20000),
      })
    } catch {
      fail(503, '无法连接 Neon Data API，请检查网络和跨域设置。')
    }
    if (!res.ok) {
      const status = res.status
      if (status === 401) fail(403, 'Neon 未接受登录令牌，请重新登录或核对 Supabase 的 JWKS 和受众设置。')
      if (status === 403 || status === 404) fail(status, setup)
      if (status === 409) fail(status, conflict)
      if (status === 413) fail(status, '赛事文件过大。')
      fail(status, 'Neon 请求失败（HTTP ' + status + '），请刷新核对。')
    }
    const rows = await res.json().catch(() => null)
    if (!Array.isArray(rows)) fail(503, 'Neon 响应异常，请刷新核对。')
    return rows
  }
  // Fail closed before touching an existing table that may predate RLS.
  const access = await query('weiqi_access_v1?select=owner,secured')
  if (access.length !== 1 || access[0].owner !== owner || access[0].secured !== true)
    fail(403, setup)
  const target = table + '?owner=eq.' + owner
  if (method === 'GET') {
    const result = []
    for (;;) {
      const page = await query(target + '&select=owner,id,revision,data&order=updated_at.desc,id.asc&limit=100&offset=' + result.length)
      for (const row of page) {
        if (row.owner !== owner || !uuid.test(row.id) || !Number.isSafeInteger(row.revision) ||
            row.revision < 1 || !Go.valid(row.data))
          fail(403, '赛事归属或格式校验失败，已停止加载。')
        result.push({ id: row.id, revision: row.revision, data: row.data })
      }
      if (page.length < 100) return result
    }
  }
  const { id, revision, data } = body || {}
  if (!uuid.test(id) || !Number.isSafeInteger(revision) || revision < 0 ||
      (method === 'DELETE' ? !revision : method !== 'PUT' || !Go.valid(data)))
    fail(400, '赛事数据格式有误。')
  const filter = target + '&id=eq.' + id + '&revision=eq.' + revision + '&select=revision'
  const rows = method === 'DELETE'
    ? await query(filter, 'DELETE')
    : revision === 0
      ? await query(table + '?select=revision', 'POST', { id, owner, data })
      : await query(filter, 'PATCH', { data })
  if (!rows.length) fail(409, conflict)
  if (rows.length !== 1 || rows[0].revision !== (method === 'DELETE' ? revision : revision + 1))
    fail(503, '保存版本异常，请刷新核对。')
  return { revision: rows[0].revision }
}
module.exports = { neonEvents }
