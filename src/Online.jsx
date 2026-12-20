import React, { useEffect, useState, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import { AuthClient } from '@supabase/auth-js'
import { Cloud, ArrowRight, Compass, HardDrive, LogOut } from 'lucide-react'
import App from './App.jsx'
import { guestKey, localWorkspace, cloudStore, product, syncQueue } from './workspace.js'
import config from '../pages-public.json'

const auth = new AuthClient({
  url: config.supabaseUrl + '/auth/v1',
  headers: { apikey: config.publishableKey },
  storageKey: 'sinan.weiqi.auth.v2',
  flowType: 'pkce',
  detectSessionInUrl: true,
  persistSession: true,
  autoRefreshToken: true,
})
const redirect = location.origin + location.pathname
const labels = { login: '登录', signup: '注册', forgot: '发送重置邮件', reset: '设置新密码' }
const messages = {
  invalid_credentials: '邮箱或密码不正确',
  email_not_confirmed: '请先到邮箱完成确认',
  user_already_exists: '该邮箱已注册，请直接登录',
  over_email_send_rate_limit: '邮件发送过于频繁，请稍后重试',
  weak_password: '请使用更强的密码',
  signup_disabled: '当前未开放注册',
  email_address_invalid: '请输入有效的邮箱地址',
  same_password: '请换用新密码',
}

function Entry({ children }) {
  return (
    <main className="entry">
      <div className="gate">
        <section className="gate-art">
          <div className="site-name">
            <Compass size={30} />
            {product}
          </div>
          <svg viewBox="0 0 340 320" focusable="false" aria-hidden="true">
            <defs>
              <radialGradient id="ink" cx="36%" cy="25%" r="78%">
                <stop stopColor="#536565" />
                <stop offset="1" stopColor="#081d20" />
              </radialGradient>
              <radialGradient id="pearl" cx="35%" cy="26%" r="72%">
                <stop stopColor="white" />
                <stop offset="1" stopColor="#d6e4d9" />
              </radialGradient>
            </defs>
            <g transform="rotate(-12 165 161)">
              <rect x="12" y="8" width="316" height="316" rx="9" fill="#eac38a" />
              {Array.from({ length: 9 }, (_, i) => (
                <path
                  key={i}
                  d={'M30 ' + (26 + 35 * i) + 'h280 M' + (30 + 35 * i) + ' 26v280'}
                  stroke="#765024"
                  strokeWidth="1.1"
                />
              ))}
              {[
                [2, 2],
                [2, 6],
                [4, 4],
                [6, 2],
                [6, 6],
              ].map(([x, y]) => (
                <circle key={x + ':' + y} cx={30 + x * 35} cy={26 + y * 35} r="3.4" fill="#735126" />
              ))}
              {[
                [6, 2],
                [2, 6],
                [6, 6],
                [2, 2],
                [3, 5],
                [2, 5],
                [3, 4],
                [3, 6],
                [4, 5],
                [5, 6],
                [5, 5],
                [6, 5],
                [6, 4],
                [5, 4],
                [5, 3],
                [4, 4],
                [4, 3],
              ].map(([x, y], i) => (
                <g key={i} transform={'translate(' + (30 + x * 35) + ' ' + (26 + y * 35) + ')'}>
                  <circle r="17" cy="3" fill="#805b32" opacity=".55" />
                  <circle r="16.6" fill={i % 2 ? 'url(#pearl)' : 'url(#ink)'} />
                </g>
              ))}
            </g>
          </svg>
          <p>赛事管理　 / 　对阵编排　 / 　成绩排名</p>
        </section>
        <section className="gate-form">{children}</section>
      </div>
    </main>
  )
}

function Login({ recovery, finish, guest }) {
  const [mode, setMode] = useState(recovery ? 'reset' : 'login'),
    [busy, setBusy] = useState(false),
    [info, note] = useState('')
  const change = (next) => {
    setMode(next)
    note('')
  }
  async function submit(e) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const email = String(form.get('email') || '').trim(),
      password = form.get('password')
    setBusy(true)
    note('')
    try {
      const { data, error } = await (mode === 'login'
        ? auth.signInWithPassword({ email, password })
        : mode === 'signup'
          ? auth.signUp({ email, password, options: { emailRedirectTo: redirect } })
          : mode === 'forgot'
            ? auth.resetPasswordForEmail(email, { redirectTo: redirect })
            : auth.updateUser({ password }))
      if (error) note(messages[error.code] || '操作未完成，请检查邮箱、密码或网络后重试。')
      else if (mode === 'reset') finish()
      else if (!data?.session) {
        setMode('login')
        note('请查看邮箱，并用当前浏览器打开确认链接。')
      }
    } catch {
      note('连接失败，请稍后重试。')
    } finally {
      setBusy(false)
    }
  }
  return (
    <Entry>
      <h1>
        {mode === 'login'
          ? '登录赛事工作台'
          : mode === 'signup'
            ? '注册账号'
            : mode === 'forgot'
              ? '找回密码'
              : '设置新密码'}
      </h1>
      <p>{mode === 'forgot' ? '请输入注册时使用的邮箱。' : '登录后可在不同设备上继续编排。'}</p>
      <form onSubmit={submit} key={mode}>
        {mode !== 'reset' && (
          <label>
            邮箱
            <input name="email" type="email" autoComplete="email" required placeholder="邮箱地址" />
          </label>
        )}
        {mode !== 'forgot' && (
          <label>
            {mode === 'reset' ? '新密码' : '密码'}
            <input
              name="password"
              type="password"
              required
              minLength={mode === 'login' ? 1 : 8}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              placeholder={mode === 'login' ? '请输入密码' : '至少 8 位'}
            />
          </label>
        )}
        {info && <p role="status">{info}</p>}
        <button className="primary" disabled={busy}>
          {busy ? '请稍候…' : labels[mode]}
          <ArrowRight />
        </button>
      </form>
      {mode !== 'reset' && (
        <>
          <div className="gate-links">
            <button disabled={busy} onClick={() => change(mode === 'login' ? 'signup' : 'login')}>
              {mode === 'login' ? '注册账号' : '返回登录'}
            </button>
            {mode === 'login' && (
              <button disabled={busy} onClick={() => change('forgot')}>
                忘记密码
              </button>
            )}
          </div>
          <button className="guest" disabled={busy} onClick={guest}>
            <HardDrive />
            仅在本机使用
          </button>
        </>
      )}
    </Entry>
  )
}
function Workspace({ user, leave }) {
  const [initial, setInitial] = useState(),
    [error, setError] = useState(''),
    [status, setStatus] = useState({ ready: true }),
    [attempt, retry] = useState(0)
  const queue = useRef()
  useEffect(() => {
    let stopped = false
    const warn = (e) => {
      if (queue.current?.dirty()) {
        e.preventDefault()
        e.returnValue = ''
      }
    }
    window.addEventListener('beforeunload', warn)
    setError('')
    async function start() {
      if (!user) {
        setInitial(localWorkspace(localStorage))
        return
      }
      const store = cloudStore(auth, user.id, config.dataApi)
      const remote = await store.load()
      if (!stopped) {
        queue.current = syncQueue(store, remote.revision, setStatus)
        setInitial(remote.state)
      }
    }
    start().catch((e) => {
      if (!stopped) setError(e.message)
    })
    return () => {
      stopped = true
      queue.current?.stop()
      window.removeEventListener('beforeunload', warn)
    }
  }, [user?.id, attempt])
  const exit = async () => {
    if (queue.current?.dirty() && !confirm('云端尚未保存当前修改。退出将丢失未保存的内容，确认退出？'))
      return
    if (user) await auth.signOut({ scope: 'local' })
    leave()
  }
  if (!initial)
    return (
      <Entry>
        <h1>{error ? '工作区暂不可用' : '正在打开赛事…'}</h1>
        <p role="status">{error}</p>
        {error && (
          <button className="primary" onClick={() => retry((x) => x + 1)}>
            重试
          </button>
        )}{' '}
        <button onClick={exit}>返回登录</button>
      </Entry>
    )
  const account = {
    cloud: !!user,
    initial,
    save: (state) =>
      user ? queue.current.change(state) : localStorage.setItem(guestKey, JSON.stringify(state)),
    status: status.saving ? '正在同步' : status.error ? '同步暂停' : '已保存到云端',
    control: (
      <button className="account-exit" title={user?.email || '返回登录'} onClick={exit}>
        {user ? <Cloud /> : <HardDrive />}
        <span>{user?.email || '本机模式'}</span>
        {user ? '退出' : '登录'}
        <LogOut />
      </button>
    ),
    warning: status.error && (
      <div className="cloud-error" role="alert">
        {status.error}
        {!status.conflict && <button onClick={() => queue.current.retry()}>重试保存</button>}
        <button onClick={() => location.reload()}>重新载入</button>
      </div>
    ),
  }
  return <App account={account} initialPage={0} />
}

function Online() {
  const [user, setUser] = useState(undefined),
    [guest, setGuest] = useState(false),
    [recovery, setRecovery] = useState(false)
  useEffect(() => {
    const { data } = auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') setRecovery(true)
      if (event === 'SIGNED_OUT') setRecovery(false)
      if (session) setGuest(false)
      setUser(session?.user || null)
    })
    return () => data.subscription.unsubscribe()
  }, [])
  if (user === undefined)
    return (
      <Entry>
        <h1>正在检查登录状态…</h1>
      </Entry>
    )
  if ((user && !recovery) || guest)
    return (
      <Workspace
        key={user?.id || 'guest'}
        user={user}
        leave={() => {
          setGuest(false)
          setUser(null)
        }}
      />
    )
  return (
    <Login
      key={String(recovery)}
      recovery={recovery}
      finish={() => setRecovery(false)}
      guest={() => setGuest(true)}
    />
  )
}
createRoot(document.getElementById('app')).render(<Online />)
