'use strict'
const http = require('node:http')
const fs = require('node:fs')
const path = require('node:path')
const { AuthClient } = require('@supabase/auth-js')
const { Pool } = require('pg')
const Go = require('./engine')
if (fs.existsSync('.env')) process.loadEnvFile()
const types = {
  'index.html': 'text/html',
  'style.css': 'text/css',
  'app.js': 'text/javascript',
  'landscape.svg': 'image/svg+xml',
}
const table = 'weiqi_tournaments_v1'
function database(url) {
  const pool = new Pool({
    connectionString: url,
    enableChannelBinding: true,
    max: 4,
    connectionTimeoutMillis: 8000,
    idleTimeoutMillis: 15000,
  })
  pool.on('error', () => console.error('数据库连接中断'))
  let ready
  async function init() {
    if (!ready)
      ready = pool
        .query(
          `CREATE TABLE IF NOT EXISTS ${table} (
      owner uuid NOT NULL, id uuid PRIMARY KEY, revision integer NOT NULL DEFAULT 1,
      data jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now())`,
        )
        .catch((err) => {
          ready = null
          throw err
        })
    return ready
  }
  return {
    async list(owner) {
      await init()
      return (
        await pool.query(
          `SELECT id,revision,data FROM ${table} WHERE owner=$1 ORDER BY updated_at DESC`,
          [owner],
        )
      ).rows
    },
    async change(owner, id, revision, data) {
      await init()
      const q = !data
        ? `DELETE FROM ${table} WHERE owner=$1 AND id=$2 AND revision=$3 RETURNING revision`
        : revision === 0
          ? `INSERT INTO ${table}(owner,id,data) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING RETURNING revision`
          : `UPDATE ${table} SET data=$4,revision=revision+1,updated_at=now() WHERE owner=$1 AND id=$2 AND revision=$3 RETURNING revision`
      return (
        await pool.query(
          q,
          !data ? [owner, id, revision] : revision ? [owner, id, revision, data] : [owner, id, data],
        )
      ).rows[0]
    },
    close: () => pool.end(),
  }
}
function verifier() {
  const client = new AuthClient({
    url: process.env.NEXT_PUBLIC_SUPABASE_URL + '/auth/v1',
    headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY },
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  })
  return async (jwt) => {
    const { data, error } = await client.getUser(jwt)
    if (error && (!error.status || error.status >= 500 || error.status === 429)) {
      throw Error('Supabase 服务不可用')
    }
    return error ? null : data.user?.id
  }
}
function handler(store, verify = verifier()) {
  return async (req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; connect-src 'self' https://*.supabase.co; style-src 'self' 'unsafe-inline'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'",
    )
    const reply = (status, v) => {
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
      res.end(JSON.stringify(v))
    }
    const url = req.url.split('?')[0]
    const file = url === '/' ? 'index.html' : url.slice(1)
    if (req.method === 'GET' && Object.hasOwn(types, file)) {
      res.writeHead(200, { 'Content-Type': types[file] + '; charset=utf-8' })
      return fs.createReadStream(path.join(__dirname, file)).pipe(res)
    }
    if (url !== '/api/events') return reply(404, {})
    try {
      const auth = req.headers.authorization || ''
      if (!auth.startsWith('Bearer ') || !auth.slice(7)) return reply(401, {})
      let owner
      try {
        owner = await verify(auth.slice(7))
      } catch {
        return reply(502, {})
      }
      if (!owner) return reply(401, {})
      if (req.method === 'GET') return reply(200, await store.list(owner))
      if (!['PUT', 'DELETE'].includes(req.method) || req.headers['content-type'] !== 'application/json')
        return reply(400, {})
      let body = ''
      req.setEncoding('utf8')
      for await (const chunk of req) {
        body += chunk
        if (body.length > 4000000) return reply(413, {})
      }
      const { id, revision, data } = JSON.parse(body) || {}
      if (
        !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id) ||
        typeof id !== 'string' ||
        !Number.isSafeInteger(revision) ||
        revision < 0 ||
        (req.method === 'PUT' && !Go.valid(data))
      )
        return reply(400, {})
      const result = await store.change(owner, id, revision, req.method === 'DELETE' ? null : data)
      return result ? reply(200, result) : reply(409, {})
    } catch (e) {
      return reply(e instanceof SyntaxError ? 400 : 503, {})
    }
  }
}
if (require.main === module) {
  const { DATABASE_URL, HOST = '127.0.0.1', PORT = 3000 } = process.env
  if (!DATABASE_URL) throw Error('请设置 DATABASE_URL')
  http
    .createServer(handler(database(DATABASE_URL)))
    .listen(PORT, HOST, () => console.log('弈序服务已启动 http://' + HOST + ':' + PORT))
}
module.exports = { handler, database }
