import { neonEvents } from './neon-events'
import { createClient } from '@supabase/supabase-js'

export const auth =
  location.protocol !== 'file:' && SUPA_URL && SUPA_KEY
    ? createClient(SUPA_URL, SUPA_KEY, {
        auth: {
          storageKey: 'yixu.auth',
          flowType: 'pkce',
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: true,
        },
      }).auth
    : null

export async function eventApi(owner, method = 'GET', body) {
  const {
    data: { session },
    error,
  } = await auth.getSession()
  if (error || !session?.access_token || session.user.id !== owner) {
    throw Object.assign(Error('登录状态已变化，请重新登录'), { status: 401 })
  }
  if (NEON_DATA_API)
    return neonEvents(NEON_DATA_API, session.access_token, owner, method, body)
  const res = await fetch('/api/events', {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + session.access_token },
    body: body ? JSON.stringify(body) : undefined,
    cache: 'no-store',
  })
  if (!res.ok)
    throw Object.assign(
      Error(
        {
          401: '登录已失效，请重新登录',
          409: '本组数据已在别处更新，请刷新后重新操作',
          400: '数据格式不正确',
          413: '文件过大',
          502: '暂时无法连接 Supabase 账号服务，请重试',
          503: '无法连接 Neon，请检查数据库配置',
        }[res.status] || '赛事服务连接失败',
      ),
      { status: res.status },
    )
  return res.json()
}
