// Public endpoints only. Never sign up, exchange passwords or print data.
import { readFileSync } from 'node:fs'
const config = JSON.parse(readFileSync(new URL('../pages-public.json', import.meta.url)))
const origin = 'https://sinandaohang.github.io'
async function check(label, url, headers, accept) {
  try {
    const r = await fetch(url, {
      headers: { ...headers, Origin: origin },
      redirect: 'error',
      signal: AbortSignal.timeout(20000),
    })
    const cors = r.headers.get('access-control-allow-origin')
    const ok = await accept(r)
    console.log(label, 'HTTP', r.status, 'CORS', cors, 'check', ok)
    if (!ok) process.exitCode = 1
  } catch {
    console.error(label, 'request failed')
    process.exitCode = 1
  }
}
await check(
  'Supabase Auth',
  config.supabaseUrl + '/auth/v1/settings',
  { apikey: config.publishableKey },
  async (r) => r.ok && (await r.json()).external?.email === true,
)
await check(
  'Supabase JWKS',
  config.supabaseUrl + '/auth/v1/.well-known/jwks.json',
  {},
  async (r) => r.ok && (await r.json()).keys?.length > 0,
)
await check(
  'Neon Data API (anonymous denied)',
  config.dataApi + '/weiqi_access_v1?select=secured&limit=0',
  {},
  async (r) => r.status === 401 || r.status === 403,
)
