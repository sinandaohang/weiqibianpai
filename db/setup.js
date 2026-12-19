'use strict'
const { Client } = require('pg')
const fs = require('node:fs')
const config = require('../pages-public.json')
async function setup() {
  if (fs.existsSync('.env')) process.loadEnvFile()
  const db = new URL(process.env.DATABASE_URL)
  const api = new URL(config.dataApi)
  const expected = db.hostname.replace('-pooler.', '.').replace('.', '.apirest.')
  if (expected !== api.hostname || api.pathname !== db.pathname + '/rest/v1')
    throw Object.assign(Error(), { code:'WRONG_TARGET' })
  db.searchParams.set('sslmode', 'verify-full')
  const client = new Client({ connectionString: db.href, enableChannelBinding: true, connectionTimeoutMillis: 10000 })
  try {
    await client.connect()
    const {rows} = await client.query("SELECT to_regrole('authenticated') IS NOT NULL AND to_regrole('anonymous') IS NOT NULL AND to_regprocedure('auth.user_id()') IS NOT NULL AS ready")
    if (!rows[0].ready) throw Object.assign(Error(), { code:'NO_API' })
    console.log('正在为 neondb 的赛事表启用按账号隔离，不删除已有赛事。')
    await client.query(fs.readFileSync(__dirname + '/neon.sql','utf8'))
    console.log('赛事权限已提交。请在 Neon Data API 中刷新架构缓存，配置 Supabase 登录后再进行云端保存检查。')
    console.log('JWKS 地址', config.supabaseUrl + '/auth/v1/.well-known/jwks.json')
    console.log('登录回调地址 https://sinandaohang.github.io/weiqibianpai/')
    console.log('保存检查 https://sinandaohang.github.io/weiqibianpai/?check=cloud')
  } finally {
    await client.end()
  }
}
setup().catch(e => {
  const reasons = { WRONG_TARGET:'数据库和 Data API 不匹配。', NO_API:'请在对应分支的 neondb 启用 Data API。',
    ERR_INVALID_URL:'请检查本机 .env 的 DATABASE_URL。', '28P01':'请检查本机数据库密码。', '42501':'请使用赛事表所有者账号。',
    ENOTFOUND:'无法解析 Neon 域名，请检查网络。' }
  console.error('配置未确认', e.code || '', reasons[e.code] || '请在 Neon SQL Editor 中执行 db/neon.sql 查看具体错误。')
  process.exitCode = 1
})
