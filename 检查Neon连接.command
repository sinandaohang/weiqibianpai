#!/bin/zsh
set -e
cd "$(dirname "$0")"
if ! command -v node >/dev/null && [[ -s "$HOME/.nvm/nvm.sh" ]]; then
  source "$HOME/.nvm/nvm.sh"
fi
if ! command -v node >/dev/null || [[ ! -d node_modules/pg ]]; then
  echo '请先安装 Node.js 和项目依赖。'
  exit 1
fi
node <<'JS'
const { Client } = require('pg')
const { randomUUID } = require('node:crypto')
const { database } = require('./server')
async function check() {
  const url = new URL(process.env.DATABASE_URL)
  if (!url.hostname.endsWith('.neon.tech') || url.pathname !== '/neondb') {
    console.error('请核对 .env 中的 Neon 主机和数据库名。')
    process.exitCode = 1
    return
  }
  url.searchParams.set('sslmode', 'verify-full')
  const client = new Client({connectionString:url.href,enableChannelBinding:true,connectionTimeoutMillis:10000})
  let store
  try {
    await client.connect()
    const { rows } = await client.query('SELECT current_database() AS db, current_user AS role')
    console.log('已连接', url.hostname, rows[0].db, rows[0].role)
    store = database(url.href)
    await store.list(randomUUID())
    console.log('赛事表已就绪，可以读取。')
    await client.query('BEGIN')
    try {
      const id=randomUUID(), owner=randomUUID()
      const result=await client.query('INSERT INTO weiqi_tournaments_v1 (id,owner,data) VALUES ($1,$2,$3) RETURNING revision',[id,owner,{check:true}])
      if(result.rows[0].revision!==1)throw Error()
      const updated=await client.query('UPDATE weiqi_tournaments_v1 SET revision=2 WHERE id=$1 AND owner=$2 AND revision=1',[id,owner])
      if(updated.rowCount!==1)throw Error()
      const deleted=await client.query('DELETE FROM weiqi_tournaments_v1 WHERE id=$1 AND owner=$2',[id,owner])
      if(deleted.rowCount!==1)throw Error()
    } finally {
      await client.query('ROLLBACK')
    }
    console.log('读写测试通过，测试事务已回滚。')
  } finally {
    await client.end()
    if(store)await store.close()
  }
}
check().catch(e=>{
  const reason={ENOTFOUND:'无法解析 Neon 域名，请检查网络和主机名。',EAI_AGAIN:'DNS 暂时不可用。',ETIMEDOUT:'连接超时。','28P01':'密码验证失败。','42501':'数据库权限不足。',ERR_INVALID_URL:'请检查 .env 的 DATABASE_URL。'}
  console.error('连接检查失败',e.code||'',reason[e.code]||'请检查连接配置和数据库状态。')
  process.exitCode=1
})
JS
