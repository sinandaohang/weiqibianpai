import { validate } from './data.js'
import { newGroup } from './engine.js'

export const product = '司南比赛编排'
export const guestKey = 'sinan.weiqi.guest.v2'
export function emptyWorkspace() {
  return {
    v: 1,
    ei: 0,
    gi: 0,
    events: [{ name: '未命名赛事', place: '', date: '', groups: [newGroup()], placeholder: true }],
    templates: [],
  }
}
export function localWorkspace(storage) {
  const raw = storage.getItem(guestKey)
  return raw ? validate(JSON.parse(raw)) : emptyWorkspace()
}

// One account owns one versioned document. Use a separate identity from
// all former tournament UUIDs and reject any unrecognized document.
const marker = 'sinan.workspace.v2'
const table = 'weiqi_tournaments_v1'
const conflict = '其他窗口已修改云端赛事。请先下载备份，再重新载入。'
const fail = (message, status) => {
  throw Object.assign(new Error(message), { status })
}
export function cloudStore(auth, owner, base, request = fetch) {
  if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(owner)) fail('账号标识无效', 401)
  async function query(path, method = 'GET', body) {
    const { data, error } = await auth.getSession()
    const s = data?.session
    if (error || !s?.access_token || s.user?.id !== owner) fail('登录已失效，请重新登录', 401)
    const headers = { Authorization: 'Bearer ' + s.access_token, Accept: 'application/json' }
    if (body)
      Object.assign(headers, { 'Content-Type': 'application/json', Prefer: 'return=representation' })
    let response
    try {
      response = await request(base + '/' + path, {
        method,
        headers,
        cache: 'no-store',
        credentials: 'omit',
        redirect: 'error',
        signal: AbortSignal.timeout(20000),
        body: body ? JSON.stringify(body) : undefined,
      })
    } catch {
      fail('无法连接云端，请检查网络后重试', 503)
    }
    if (response.status === 409) fail(conflict, 409)
    if ([401, 403, 404].includes(response.status))
      fail('云端未授权，请检查 Neon 身份验证和数据表权限。', response.status)
    if (!response.ok) fail('云端请求失败（HTTP ' + response.status + '）', response.status)
    const rows = await response.json().catch(() => null)
    if (!Array.isArray(rows)) fail('云端返回格式异常', 502)
    return rows
  }
  async function verify() {
    const rows = await query('weiqi_access_v1?select=owner,secured')
    if (rows.length !== 1 || rows[0].owner !== owner || rows[0].secured !== true)
      fail('账号或行级权限校验未通过，已停止访问。', 403)
  }
  const where = table + '?owner=eq.' + owner + '&id=eq.' + owner
  return {
    async load() {
      await verify()
      const rows = await query(where + '&select=owner,id,revision,data')
      if (!rows.length) return { revision: 0, state: emptyWorkspace() }
      const [r] = rows
      if (
        rows.length !== 1 ||
        r.owner !== owner ||
        r.id !== owner ||
        !Number.isSafeInteger(r.revision) ||
        r.revision < 1 ||
        r.data?.kind !== marker
      )
        fail('云端工作区不兼容，已停止加载', 422)
      return { revision: r.revision, state: validate(r.data.workspace) }
    },
    async save(state, revision) {
      if (!Number.isSafeInteger(revision) || revision < 0) fail('无效的版本号', 400)
      // Keep the Data API's event envelope, with all groups in the workspace.
      const data = {
        name: product,
        group: marker,
        players: [],
        rounds: [],
        kind: marker,
        workspace: validate(state),
      }
      if (new TextEncoder().encode(JSON.stringify(data)).length > 7500000)
        fail('工作区过大，请先备份并精简赛事。', 413)
      await verify()
      const rows =
        revision === 0
          ? await query(table + '?select=revision', 'POST', { owner, id: owner, data })
          : await query(where + '&revision=eq.' + revision + '&select=revision', 'PATCH', { data })
      if (!rows.length) fail(conflict, 409)
      if (rows.length !== 1 || rows[0].revision !== revision + 1)
        fail('云端版本异常，请先备份再重新载入。', 502)
      return revision + 1
    },
  }
}

// Coalesce intermediate edits. Never promote an old response over newer work.
export function syncQueue(store, revision, notify) {
  let pending,
    running = false,
    stopped = false,
    blocked = false
  async function flush() {
    if (running || stopped || !pending || blocked) return
    running = true
    try {
      while (pending && !stopped) {
        const next = pending
        pending = null
        try {
          revision = await store.save(next, revision)
        } catch (e) {
          pending = pending || next
          blocked = true
          if (!stopped) notify({ error: e.message, conflict: e.status === 409 })
          return
        }
      }
      if (!stopped) notify({ ready: true })
    } finally {
      running = false
    }
  }
  return {
    change(state) {
      pending = state
      if (!blocked && !stopped) {
        notify({ saving: true })
        return flush()
      }
    },
    retry() {
      blocked = false
      notify({ saving: true })
      return flush()
    },
    dirty() {
      return !!(running || pending)
    },
    stop() {
      stopped = true
    },
  }
}
