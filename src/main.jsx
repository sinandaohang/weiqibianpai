const paths = {
  trophy: 'M7 3h10v6a5 5 0 0 1-10 0z M7 5H3q0 7 5 7m9-7h4q0 7-5 7M12 14v5m-5 2h10',
  pair: 'M3 5h3c6 0 6 14 12 14h3m-4-4 4 4-4 4M3 19h3c2 0 3-2 4-4m4-7c1-2 2-3 4-3h3m-4-4 4 4-4 4',
  people:
    'M15 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2M12 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M16 4q6 3 0 7m1 4q5 0 5 6',
  chart: 'M3 21V11h5v10m1 0V4h6v17m1 0v-7h5v7M2 21h20',
  gear: 'M9 4l1-2h4l1 2 2 1 2-.4 2 3.4-1.5 2v4l1.5 2-2 3.4-2-.4-2 1-1 2h-4l-1-2-2-1-2 .4L3 16l1.5-2v-4L3 8l2-3.4L7 5z M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  cloud: 'M6 18a5 5 0 0 1-1-10A7 7 0 0 1 18 7a5.5 5.5 0 0 1 0 11M8 15l3 3 6-6',
  folder: 'M3 5h7l2 2h9v13H3z M3 11h18',
  down: 'M6 9l6 6 6-6',
  plus: 'M12 5v14M5 12h14',
  check: 'M4 12l5 5L20 6',
  right: 'M4 12h16m-6-6 6 6-6 6',
  upload: 'M4 15v5h16v-5M12 15V3M7 8l5-5 5 5',
  export: 'M4 15v5h16v-5M12 3v12M7 10l5 5 5-5',
  print: 'M6 9V3h12v6m-12 8H3V9h18v8h-3m-12-3h12v7H6zM17 11h1',
  search: 'M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0M16 16l6 6',
  grid: 'M3 3h18v18H3zM3 9h18M3 15h18M9 3v18m6-18v18',
  swap: 'M3 8h17l-4-4M21 16H4l4 4',
  more: 'M4 12h.2m7.8 0h.2m7.8 0h.2',
  close: 'M5 5l14 14M5 19 19 5',
  clock: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2',
  help: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2l-2 2v1m0 3v.1',
  sheet: 'M5 2h10l4 4v16H5zM9 11h6m-6 5h6M14 2v5h5',
  edit: 'M4 16 17 3l4 4-13 13-5 1zM14 6l4 4',
}
const num = (n) => Number(n.toFixed(3))
const pad = (n) => String(n).padStart(2, '0')
const id = () => crypto.randomUUID()
const screens = {
  pair: '对阵编排',
  people: '棋手管理',
  chart: '成绩排名',
  sheet: '报表中心',
  gear: '赛事设置',
}
function demo() {
  const d = { ...Go.defaults(), name: '2026 年春晖杯围棋公开赛', demo: true }
  const teams = [
    '杭州棋院',
    '天元棋社',
    '西湖棋院',
    '星弈道场',
    '弈城棋院',
    '南山棋社',
    '明弈围棋',
    '钱塘棋院',
  ]
  d.players =
    '陈思远 林子墨 周奕辰 沈知行 李明轩 许博文 王嘉宁 徐一鸣 顾清和 杨宇航 苏若溪 方景明 赵云帆 陆子昂 唐心悦 张天佑 宋明泽 黄可欣 刘子恒 吴昊然 郑思齐 冯博远 马一诺 程若海 叶知秋 谢星辰 宋子涵 胡嘉木 孙一凡 孟浩宇 王语桐 何书言'
      .split(' ')
      .map((name, i) => ({
        id: i + 1,
        name,
        team: teams[(i + Math.floor(i / 8)) % 8],
        level: i % 3 ? '5段' : '4段',
      }))
  for (let i = 0; i < 3; i++) {
    const games = Go.arrange(d)
    games.forEach((m, j) => {
      if (i < 2 || [0, 1, 3, 5, 6, 8, 10, 11, 13, 15].includes(j))
        m.r = (j * 7 + i * 3) % 11 < 6 ? 'B' : 'W'
    })
    d.rounds.push(games)
  }
  return d
}
import React, { useState, useContext, useEffect, useRef, createContext } from 'react'
import { createRoot } from 'react-dom/client'
import Go from '../engine'
import { readYunShe, compare, readPairs } from '../yunshe'
import { report, download, csv, parsePlayers } from './reports'
import { auth, eventApi } from './supabase'
import { checkCloud } from './cloud-check'
const localKey = 'yixu.events.v1',
  fileMode = location.protocol === 'file:'
const C = createContext(null),
  useApp = () => useContext(C)
function Icon({ k, n = 18 }) {
  return (
    <svg
      aria-hidden
      width={n}
      height={n}
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={k === 'more' ? 3.7 : 1.75}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[k]} />
    </svg>
  )
}
function Btn({ icon, children, ...props }) {
  return (
    <button type="button" {...props}>
      {icon && <Icon k={icon} />}
      {children}
    </button>
  )
}
function Field({ label, name, values, options, ...props }) {
  const common = { name, defaultValue: values?.[name], ...props }
  return (
    <label>
      {label}
      {options ? (
        <select {...common}>
          {Object.entries(options).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      ) : (
        <input {...common} />
      )}
    </label>
  )
}
function Modal({ config, close, msg }) {
  const ref = useRef()
  useEffect(() => {
    ref.current.showModal()
  }, [])
  const { title, body, submit, ok } = config
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault()
          submit?.(Object.fromEntries(new FormData(e.target)))
        }}
      >
        <header>
          <h2>{title}</h2>
          <Btn icon="close" aria-label="关闭" className="ghost" onClick={close} />
        </header>
        <section>{body}</section>
        {ok && (
          <footer>
            <Btn onClick={close}>取消</Btn>
            <button className="primary">{ok}</button>
          </footer>
        )}
      </form>
      {msg && <div id="toast">{msg}</div>}
    </dialog>
  )
}
const readLocal = () => JSON.parse(localStorage.getItem(localKey) || '[]')
function App({ user, account }) {
  const api = (method, body) => eventApi(user?.id, method, body)
  const [entries, setEntries] = useState([]),
    [tab, setTab] = useState('pair'),
    [round, setRound] = useState(0)
  const [local, setLocal] = useState(fileMode),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('')
  const [modal, setModal] = useState(null),
    [msg, setMsg] = useState(''),
    timer = useRef()
  const current = entries[0],
    g = current?.data
  const toast = (text) => {
    setMsg(text)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setMsg(''), 3600)
  }
  const close = () => setModal(null)
  const ask = (title, body, ok, submit) => setModal({ title, body, ok, submit })
  function open(list, view = 'pair') {
    if (!list.length) list = [{ id: id(), revision: 0, data: demo() }]
    setEntries(list)
    setRound(Math.max(0, list[0].data.rounds.length - 1))
    setTab(view)
    close()
  }
  async function start(useLocal = !user) {
    try {
      const list = useLocal ? readLocal() : await api()
      setLocal(useLocal)
      setError('')
      open(list)
    } catch (e) {
      if (current) return toast(e.message || '暂时无法连接云端')
      setError(e.status === 401 ? 'login' : e.status === 502 ? '暂时无法连接 Supabase 账号服务。' : e.message || '暂时无法读取 Neon 赛事。')
    }
  }
  useEffect(() => {
    start()
  }, [])
  async function save(next, view, entry = current) {
    if (busy) return
    if (next && !Go.valid(next)) return toast('赛事数据格式有误，请检查内容')
    setBusy(true)
    try {
      const record = { id: entry.id, revision: entry.revision, data: next }
      const merge = (list) => {
        const rest = list.filter((x) => x.id !== record.id)
        return next ? [record, ...rest] : rest
      }
      if (local) {
        const old = readLocal()
        if ((old.find((e) => e.id === entry.id)?.revision || 0) !== entry.revision)
          throw Error('本组已更新，请刷新页面')
        record.revision++
        localStorage.setItem(localKey, JSON.stringify(merge(old)))
      } else record.revision = (await api(next ? 'PUT' : 'DELETE', record)).revision
      if (!next || view) open(merge(entries), view)
      else {
        setEntries(merge(entries))
        close()
      }
    } catch (e) {
      toast(e.message + '，此次操作未保存')
    } finally {
      setBusy(false)
    }
  }
  function change(fn, view) {
    const copy = structuredClone(g)
    fn(copy)
    return save(copy, view)
  }
  function create(d) {
    return save(d, d.players.length ? 'pair' : 'people', { id: id(), revision: 0 })
  }
  function settings(mode = 'edit') {
    const data =
      mode === 'edit'
        ? g
        : mode === 'group'
          ? {
              ...g,
              players: [],
              rounds: [],
              group: '',
              done: false,
              demo: false,
              source: undefined,
              originalScores: undefined,
              roundParameters: undefined,
            }
          : Go.defaults()
    ask(
      mode === 'edit' ? '赛事设置' : mode === 'group' ? '新增组别' : '新建赛事',
      <Settings data={data} />,
      mode === 'edit' ? '保存设置' : '创建',
      (v) => {
        const next = { ...data, referee: v.referee.trim(), organizer: v.organizer.trim() }
        for (const [key, value] of Object.entries(v))
          if (key in data) next[key] = typeof data[key] === 'number' ? Number(value) : value.trim()
        if (!next.name || !next.group) return toast('赛事和组别名称不能为空')
        if (
          entries.some(
            (e) =>
              e.data.name === next.name &&
              e.data.group === next.group &&
              (mode !== 'edit' || e !== current),
          )
        )
          return toast('该赛事已有同名组别')
        next.order = [...new Set([v.rank1, v.rank2, v.rank3, v.rank4].filter(Boolean))]
        if (next.win <= next.loss || next.draw > next.win || next.draw < next.loss)
          return toast('请检查胜、和、负得分')
        if (mode === 'edit') return save(next)
        create(next)
      },
    )
  }
  function yunSheFile(event) {
    const file = event.target.files[0]
    if (!file) return
    event.target.value = ''
    if (file.size > 64 * 1024 * 1024) return toast('云蛇文件超过 64 MB')
    file
      .arrayBuffer()
      .then((bytes) => {
        const options = readYunShe(bytes)
        ask(
          '导入云蛇赛事',
          <>
            <p>仅读取选中组别的棋手编号、姓名、单位、基本计分和已完成轮次。导入后请核对排名设置。</p>
            <Field
              name="name"
              label="比赛名称"
              defaultValue={file.name.replace(/\.ysbs$/i, '')}
              required
            />
            <Field
              name="group"
              label="选择组别"
              options={options.map((o) => o.name + ' · ' + o.size + ' 人 · ' + o.count + ' 轮')}
            />
            <p>{local ? '仅保存到本机。' : '选中的赛事数据将保存到你的 Neon 工作区。'}</p>
          </>,
          '保留原始对阵导入',
          (v) => {
            try {
              const d = options[v.group].load()
              d.name = v.name.trim()
              if (entries.some((e) => e.data.name === d.name && e.data.group === d.group))
                return toast('组别已存在，请修改比赛名称')
              create(d)
            } catch (e) {
              toast(e.message)
            }
          },
        )
      })
      .catch((e) => toast(e.message))
  }
  function switcher() {
    ask(
      '赛事管理',
      <>
        <div className="stack">
          {entries.map((e) => (
            <Btn
              className={e === current ? 'selected' : ''}
              key={e.id}
              onClick={() => open([e, ...entries.filter((x) => x !== e)])}
            >
              {e.data.name} · {e.data.group}
              {e.data.demo ? '（演示）' : ''}
              <small>{e.data.players.length} 人</small>
            </Btn>
          ))}
        </div>
        <div className="actions">
          <Btn icon="plus" onClick={() => settings('new')}>
            新建赛事
          </Btn>
          <Btn icon="plus" onClick={() => settings('group')}>
            新增组别
          </Btn>
          <label className="button">
            <Icon k="upload" />
            导入云蛇
            <input type="file" hidden accept=".ysbs,.mdb" onChange={yunSheFile} />
          </label>
          <label className="button">
            <Icon k="upload" />
            恢复备份
            <input
              type="file"
              hidden
              accept=".json"
              onChange={async (e) => {
                try {
                  const d = JSON.parse(await e.target.files[0].text())
                  if (!Go.valid(d)) throw Error()
                  while (entries.some((x) => x.data.name === d.name && x.data.group === d.group))
                    d.group += ' 副本'
                  ask(
                    '恢复备份',
                    <p>
                      将新建 {d.name} · {d.group}，包含 {d.players.length} 位棋手、{d.rounds.length}{' '}
                      轮对阵。
                    </p>,
                    '确认恢复',
                    () => create(d),
                  )
                } catch {
                  toast('备份文件格式错误')
                }
              }}
            />
          </label>
        </div>
      </>,
    )
  }
  function help() {
    ask(
      '使用帮助',
      <>
        <h3>1　建立比赛</h3>
        <p>
          新建赛事后，在棋手管理中添加棋手或粘贴 Excel 名单。每个组别独立编排，可在赛事管理中新增组别。
        </p>
        <h3>2　编排与录分</h3>
        <p>
          点击开始编排，台次旁的双向箭头可交换黑白。更多操作可调台或记录弃权。点击胜负即可保存，再点一次取消。进入下一轮前需录完所有结果。
        </p>
        <h3>3　核对与备份</h3>
        <p>
          历史轮次只读，撤回最新一轮后可更正上一轮。报表中心可下载完整组别备份。
          {local
            ? '当前为本机模式，清理浏览器数据前务必备份。'
            : 'Neon 按组别保存，换设备操作前请刷新页面。'}
        </p>
      </>,
    )
  }
  if (!g)
    return (
      <div className="welcome">
        <section className="panel">
          <h1>弈序 · 围棋编排</h1>
          {error === 'login' ? (
            <>
              <p>登录已失效，请退出当前账号后重新登录。</p>
              <Btn onClick={account}>账号管理</Btn>{' '}
              <Btn onClick={() => start(true)}>进入本机工作区</Btn>
            </>
          ) : error ? (
            <>
              <p>
                {error}
                可重试或进入独立的本机工作区，本机数据不会自动上传。
              </p>
              <Btn onClick={account}>账号管理</Btn>{' '}
              <Btn onClick={() => start(true)}>进入本机工作区</Btn>{' '}
              <Btn className="primary" onClick={() => start()}>
                重试连接
              </Btn>
            </>
          ) : (
            '正在加载…'
          )}
        </section>
      </div>
    )
  const View = { pair: Pairings, people: Players, chart: Rankings, sheet: Reports, gear: Overview }[tab]
  const count = g.players.filter((p) => !p.out).length
  return (
    <C.Provider value={{ g, save, change, ask, toast, round, setRound, setTab, settings, count, local }}>
      <div inert={busy ? '' : undefined} className={busy ? 'busy' : ''}>
        <aside>
          <div className="brand">
            <span className="mark">
              <i />
              <i />
            </span>
            <b>弈序</b>
            <small>围棋编排</small>
          </div>
          <nav>
            {Object.entries(screens).map(([k, title]) => (
              <Btn key={k} icon={k} className={tab === k ? 'active' : ''} onClick={() => setTab(k)}>
                {title}
              </Btn>
            ))}
          </nav>
          <div className="bottom">
            {local && user && <Btn disabled={busy} icon="cloud" onClick={() => start(false)}>重连云端</Btn>}
            <Btn icon="people" onClick={account}>
              {user ? <span className="email">{user.email}</span> : auth ? '登录 / 注册' : '本机存储说明'}
            </Btn>
            <Btn icon="folder" onClick={switcher}>
              赛事管理
            </Btn>
            <Btn icon="help" onClick={help}>
              使用帮助
            </Btn>
          </div>
        </aside>
        <main>
          <header className="top">
            <div>
              <Btn icon="trophy" className="ghost event" onClick={switcher}>
                <strong>{g.name}</strong>
                {g.demo && <em>演示</em>}
                <Icon k="down" n={16} />
              </Btn>
              <Btn className="group" onClick={switcher}>
                {g.group}
                <Icon k="down" n={15} />
              </Btn>
            </div>
            <div>
              <span className="status">
                <Icon k="cloud" n={17} />
                {busy
                  ? '正在保存…'
                  : local
                    ? '本机存储'
                    : current.revision
                      ? 'Neon 已保存'
                      : 'Neon 已连接'}
              </span>
              <Btn icon="plus" className="primary" onClick={() => settings('new')}>
                新建赛事
              </Btn>
            </div>
          </header>
          <article>
            <div className="hero">
              <h1>{screens[tab]}</h1>
              <div className="info">
                <span>
                  <Icon k="people" />
                  {count} 名棋手
                </span>
                <span>
                  <Icon k="pair" />
                  {Go.formats[g.format]}
                </span>
                <span>
                  <Icon k="grid" />共 {Go.limit(g)} 轮
                </span>
              </div>
            </div>
            <View key={current.id} />
          </article>
        </main>
      </div>
      {modal && <Modal key={modal.title} config={modal} close={close} msg={msg} />}
      {!modal && msg && (
        <div id="toast" role="status">
          {msg}
        </div>
      )}
    </C.Provider>
  )
}
function Settings({ data: d }) {
  const [format, setFormat] = useState(d.format)
  const locked = !!d.rounds.length,
    swiss = format === 'swiss'
  const number = (name, label, attrs = {}) => (
    <Field values={d} type="number" name={name} label={label} required min={0} max={999} {...attrs} />
  )
  return (
    <div className="fields">
      <Field
        values={d}
        name="name"
        label="赛事名称"
        required
        maxLength={60}
        placeholder="输入赛事名称"
      />
      <Field values={d} name="group" label="组别" required maxLength={30} />
      <Field values={d} name="location" label="比赛地点" maxLength={60} />
      <Field values={d} name="date" label="比赛日期" type="date" />
      <Field values={d} name="referee" label="裁判长（打印用）" maxLength={16} />
      <Field values={d} name="organizer" label="编排长（打印用）" maxLength={16} />
      <Field
        values={d}
        name="format"
        label="赛制"
        options={Go.formats}
        disabled={locked}
        onChange={(e) => setFormat(e.target.value)}
      />
      {swiss ? (
        <>
          {number('limit', '计划轮数', { min: Math.max(1, d.rounds.length), max: 99 })}
          <Field name="first" label="首轮配对" options={Go.firstModes} values={d} disabled={locked} />
          {number('avoid', '同队回避轮数')}
          <Field name="teamMode" label="同队回避" options={Go.teams} values={d} />
          <Field name="later" label="第二轮起配对" options={Go.laterModes} values={d} />
          <Field
            name="firstColor"
            label="首轮先后手"
            options={Go.colorModes}
            values={d}
            disabled={locked}
          />
          <Field name="laterColor" label="第二轮起先后手" options={Go.laterColors} values={d} />
          <Field
            name="banWalkover"
            label="对手弃权后禁止轮空"
            options={{ yes: '是', no: '否' }}
            values={d}
          />
          <Field
            name="floatBalance"
            label="上下调平衡"
            options={{ yes: '开启', no: '关闭' }}
            values={d}
          />
        </>
      ) : (
        <p>循环赛轮数按人数自动计算，双循环次回合交换黑白。</p>
      )}
      {['win', 'draw', 'loss', 'bye', 'byeSOS', 'teamSize'].map((k, i) => (
        <React.Fragment key={k}>
          {number(
            k,
            ['胜局得分', '和棋得分', '负局得分', '轮空得分', '轮空补对手分（指定分）', '团体取前几人'][
              i
            ],
            k === 'teamSize' ? { min: 1 } : { step: 0.5, disabled: locked },
          )}
        </React.Fragment>
      ))}
      <label className="wide">
        总得分公式
        <select name="totalMode" defaultValue={d.totalMode}>
          {Object.entries(Go.totals).map(([key, name]) => (
            <option value={key} key={key}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <Field name="byeMode" label="轮空补对手分方式" options={Go.byesSOS} values={d} />
      <div />
      {[1, 2, 3, 4].map((i) => (
        <Field
          key={i}
          label={i === 1 ? '排名依据' : '破同分顺序 ' + (i - 1)}
          name={'rank' + i}
          defaultValue={d.order[i - 1] || ''}
          options={i === 1 ? Go.metrics : { '': '不使用', ...Go.metrics }}
        />
      ))}
      <small className="wide">同分依次比较所选指标，仍相同按编号升序。已开赛的赛制和计分锁定。</small>
    </div>
  )
}
function Search({ value, set, placeholder }) {
  return (
    <div className="search">
      <Icon k="search" n={17} />
      <input
        type="search"
        value={value}
        onChange={(e) => set(e.target.value)}
        placeholder={placeholder}
      />
    </div>
  )
}
function Tools({ type, round }) {
  const { g } = useApp()
  return (
    <>
      <Btn icon="print" onClick={() => report(g, type, round)}>
        打印
      </Btn>
      <Btn icon="export" onClick={() => csv(g, type, round)}>
        导出
      </Btn>
    </>
  )
}
function Table({ head, children }) {
  return (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            {head.map((t, i) => (
              <th key={i}>{t}</th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
      {!React.Children.count(children) && <p className="empty">暂无匹配记录</p>}
    </div>
  )
}

function CloudCheck({ owner, busy, setBusy }) {
  const [message, setMessage] = useState('')
  const [state, setState] = useState('idle')
  async function run() {
    if (busy) return
    setBusy(true)
    setState('running')
    try {
      await checkCloud((method, body) => eventApi(owner, method, body), setMessage)
      setMessage('检查通过。Supabase 身份验证、Neon 保存与读回均正常，临时赛事已清理。')
      setState('success')
    } catch (err) {
      setMessage('检查未通过。' + err.message)
      setState('failed')
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="cloud-check">
      <small>创建一场临时赛事，录入一局棋并读回成绩，随后删除该赛事。</small>
      <Btn icon="cloud" disabled={busy} onClick={run}>
        检查云端保存
      </Btn>
      {message && (
        <p role="status" className={state}>
          {message}
        </p>
      )}
    </div>
  )
}
function Root() {
  const [user, setUser] = useState(null),
    [mode, setMode] = useState(''),
    [note, setNote] = useState(''),
    [pending, setPending] = useState(false),
    [initialized, setInitialized] = useState(!auth)
  const requestedCheck = useRef(new URLSearchParams(location.search).get('check') === 'cloud')
  const show = (m) => {
    setNote('')
    setMode(m)
  }
  useEffect(() => {
    if (!auth) return
    const { data } = auth.onAuthStateChange((event, session) => {
      setUser(session?.user || null)
      setInitialized(true)
      if (requestedCheck.current && event === 'INITIAL_SESSION') {
        requestedCheck.current = false
        show(session?.user ? 'profile' : 'login')
      }
      if (event === 'SIGNED_IN' && session?.user)
        setMode((m) => (['login', 'signup', 'recover'].includes(m) ? 'profile' : m))
      if (event === 'PASSWORD_RECOVERY') show('reset')
      if (event === 'SIGNED_OUT') show('')
    })
    return () => data.subscription.unsubscribe()
  }, [])
  async function submit(e) {
    e.preventDefault()
    if (pending) return
    const { email, password } = Object.fromEntries(new FormData(e.target))
    const redirectTo = new URL('./', location.href).href
    setPending(true)
    try {
      const { data, error } = await {
        login: () => auth.signInWithPassword({ email, password }),
        signup: () => auth.signUp({ email, password, options: { emailRedirectTo: redirectTo } }),
        recover: () => auth.resetPasswordForEmail(email, { redirectTo }),
        reset: () => auth.updateUser({ password }),
        profile: () => auth.signOut({ scope: 'local' }),
      }[mode]()
      if (error)
        return setNote(
          {
            invalid_credentials: '邮箱或密码不正确',
            email_not_confirmed: '请先确认邮箱',
            weak_password: '密码强度不足',
            user_already_exists: '邮箱已注册',
            signup_disabled: '当前项目暂未开放注册',
            over_email_send_rate_limit: '确认邮件发送频繁，请稍后重试',
            over_request_rate_limit: '请求频繁，请稍后重试',
          }[error.code] || error.message,
        )
      if (mode === 'recover' || (mode === 'signup' && !data.session))
        setNote('请在本浏览器中打开邮箱收到的确认链接。')
      else show(mode === 'login' || mode === 'signup' ? 'profile' : '')
    } catch {
      setNote('无法连接账号服务')
    } finally {
      setPending(false)
    }
  }
  if (!initialized) return <div className="welcome">正在恢复登录状态…</div>
  const label = {
    login: '登录',
    signup: '注册账号',
    recover: '发送重置邮件',
    reset: '设置新密码',
    profile: '退出登录',
  }
  return (
    <>
      <App key={user?.id || 'local'} user={user} account={() => show(user ? 'profile' : 'login')} />
      {mode && (
        <div className="overlay">
          <section className="panel login">
            <Btn
              icon="close"
              aria-label="关闭"
              disabled={pending}
              className="ghost"
              onClick={() => show('')}
            />
            <h2>弈序 · {!auth ? '本机存储' : user ? '我的账号' : '赛事账号'}</h2>
            {!auth ? (
              <p>赛事只保存在当前浏览器中，此版本不提供账号登录和云端同步。请在报表中心下载组别备份，换设备后可在赛事管理中恢复。</p>
            ) : (
              <form key={mode} onSubmit={submit}>
                {mode === 'profile' ? (
                  <>
                    <p>{user?.email}</p>
                    {user && (
                      <CloudCheck key={user.id} owner={user.id} busy={pending} setBusy={setPending} />
                    )}
                  </>
                ) : (
                  <>
                    <p>登录后使用 Neon 云端赛事。本机赛事可通过组别备份迁移。</p>
                    {mode !== 'reset' && <Field label="邮箱" name="email" type="email" required />}
                    {mode !== 'recover' && (
                      <Field
                        label="密码"
                        name="password"
                        type="password"
                        autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                        minLength={mode === 'login' ? 1 : 8}
                        required
                      />
                    )}
                  </>
                )}
                <button className={mode === 'profile' ? 'logout' : 'primary'} disabled={pending}>
                  {label[mode]}
                </button>
                {note && <p>{note}</p>}
                {!user && (
                  <div className="actions">
                    {['login', 'signup', 'recover']
                      .filter((k) => k !== mode)
                      .map((k) => (
                        <Btn disabled={pending} className="ghost" key={k} onClick={() => show(k)}>
                          {k === 'recover' ? '忘记密码' : label[k]}
                        </Btn>
                      ))}
                  </div>
                )}
              </form>
            )}
          </section>
        </div>
      )}
    </>
  )
}
function Pairings() {
  const { g, round, setRound, change, setTab, ask, toast, count } = useApp()
  const [filter, setFilter] = useState(0),
    [query, setQuery] = useState('')
  const list = g.rounds[round] || [],
    total = Go.limit(g),
    latest = round === g.rounds.length - 1,
    editable = latest && !g.done
  const players = new Map(Go.standings(g, round).map((p) => [p.id, p]))
  const done = list.filter((m) => m.r && m.w).length,
    left = list.filter((m) => !m.r).length
  useEffect(() => {
    const active = document.querySelector('.rounds .selected')
    if (!active) return
    const reveal = () => {
      active.parentNode.scrollLeft = active.offsetLeft - 100
    }
    reveal()
    window.addEventListener('resize', reveal)
    return () => window.removeEventListener('resize', reveal)
  }, [round])
  const setIndex = (i) => {
    setFilter(0)
    setQuery('')
    setRound(i)
  }
  function next() {
    if (g.source === 'ysbs' && !left && g.rounds.length < total) return importNext()
    if (left) return toast('还有 ' + left + ' 台未录入成绩')
    if (g.rounds.length === total && total)
      return ask('结束比赛', <p>确认所有对局已核对，结束本组比赛并生成最终排名？</p>, '确认结束', () =>
        change((d) => (d.done = true), 'chart'),
      )
    let games
    try {
      games = Go.arrange(g)
    } catch (e) {
      return toast(e.message)
    }
    const same =
      g.teamMode !== 'none' && g.format === 'swiss' && g.rounds.length < g.avoid
        ? games.filter(
            (m) => m.w && players.get(m.b).team && players.get(m.b).team === players.get(m.w).team,
          )
        : []
    const bye = games.find((m) => !m.w)
    ask(
      '编排第 ' + (g.rounds.length + 1) + ' 轮',
      <>
        <p className="danger">本次为独立算法试排，尚未与云蛇逐台一致。需要一致时请导入云蛇原对阵。</p>
        <p>
          共 {games.length} 台，
          {bye ? players.get(bye.b).name + ' 轮空，计 ' + g.bye + ' 分。' : '无轮空。'}
        </p>
        {!!same.length && <p className="danger">无法全部回避同队，本轮有 {same.length} 台同队对阵。</p>}
        <small>确认后上一轮成绩将锁定。可撤回最新一轮进行更正。</small>
      </>,
      '确认编排',
      () => {
        setFilter(0)
        setQuery('')
        change((d) => d.rounds.push(games), 'pair')
      },
    )
  }
  function importNext() {
    const index = g.rounds.length
    ask(
      '导入第 ' + (index + 1) + ' 轮对阵',
      <>
        <p>
          从云蛇的对阵表复制三列，依次为台号、黑方编号、白方编号。轮空的白方填
          0。按原台号保存，不自动调换。
        </p>
        <textarea name="pairs" required rows={9} placeholder={'1,1,18\n2,19,2\n3,17,0'} />
      </>,
      '导入对阵',
      (v) => {
        try {
          const data = readPairs(g, v.pairs)
          setQuery('')
          setFilter(0)
          change((d) => {
            d.rounds.push(data)
            d.source = 'ysbs'
          }, 'pair')
        } catch (e) {
          toast(e.message)
        }
      },
    )
  }
  const canImport = g.format === 'swiss' && !left && g.rounds.length < total && !g.done
  function score(i, r) {
    change((d) => {
      const m = d.rounds[round][i]
      m.r = m.r === r ? '' : r
    })
  }
  function adjust(i) {
    const m = list[i]
    const slots = {}
    list.forEach((x, j) => {
      if (j !== i && (!x.r || !x.w))
        for (const c of ['b', 'w']) if (x[c]) slots[j + c] = `${j + 1} 台 · ${players.get(x[c]).name}`
    })
    const canSwap =
      g.source !== 'ysbs' && g.format === 'swiss' && (!m.r || !m.w) && Object.keys(slots).length > 0
    ask(
      '第 ' + (i + 1) + ' 台 · 调整对局',
      <>
        {m.w !== 0 && (
          <>
            <p>
              {players.get(m.b).name}（黑） 对 {players.get(m.w).name}（白）
            </p>
            <div className="actions">
              {['BF', 'WF', 'X', ''].map((k) => (
                <Btn key={k} onClick={() => score(i, k)}>
                  {Go.results[k] || '清除成绩'}
                </Btn>
              ))}
            </div>
          </>
        )}
        {canSwap ? (
          <div className="fields">
            <Field
              label="本台棋手"
              name="from"
              options={{ b: players.get(m.b).name, ...(m.w ? { w: players.get(m.w).name } : {}) }}
            />
            <Field label="与其他台交换" name="to" options={slots} />
          </div>
        ) : (
          <p>仅积分编排中未录入成绩的台次可调换棋手。</p>
        )}
      </>,
      canSwap ? '调换棋手' : '',
      ({ from, to }) => {
        const j = Number(to.slice(0, -1)),
          c = to.at(-1),
          copy = structuredClone(list)
        ;[copy[i][from], copy[j][c]] = [copy[j][c], copy[i][from]]
        if ([copy[i], copy[j]].some((x) => x.w && players.get(x.b).opponents.some((o) => o.id === x.w)))
          return toast('调整后将重复对阵，操作已取消')
        change((d) => (d.rounds[round] = copy))
      },
    )
  }
  if (!list.length)
    return (
      <section className="panel empty">
        <Icon k="grid" n={42} />
        <h2>{count < 2 ? '请先添加参赛棋手' : '准备编排第 1 轮'}</h2>
        <p>
          已添加 {count} 名棋手 · {Go.formats[g.format]}
        </p>
        <Btn icon="people" onClick={() => setTab('people')}>
          棋手管理
        </Btn>{' '}
        {canImport && count >= 2 && g.source !== 'ysbs' && (
          <Btn icon="upload" onClick={importNext}>
            导入云蛇对阵
          </Btn>
        )}{' '}
        <Btn className="primary" icon="pair" disabled={count < 2} onClick={next}>
          {g.source === 'ysbs' ? '导入云蛇对阵' : '开始编排'}
        </Btn>
      </section>
    )
  const seat = (id) => {
    const p = players.get(id)
    return !p ? (
      '—'
    ) : (
      <div className="seat">
        <span className="no">{pad(id)}</span>
        <div>
          <b>{p.name}</b>
          <small>{p.team || p.level}</small>
        </div>
        <span className="points">{num(p.score)} 分</span>
      </div>
    )
  }
  const undo = () =>
    ask(
      '撤回第 ' + (round + 1) + ' 轮',
      <p>本轮对阵及成绩将被删除。此前轮次的成绩保留。</p>,
      '确认撤回',
      () =>
        change((d) => {
          d.rounds.pop()
          d.roundParameters?.pop()
          d.originalScores?.pop()
        }, 'pair'),
    )
  return (
    <section className="panel pairs">
      <div className="rounds">
        {Array.from({ length: total }, (_, i) => (
          <Btn
            key={i}
            className={i === round ? 'selected' : ''}
            disabled={!g.rounds[i]}
            onClick={() => setIndex(i)}
          >
            第 {i + 1} 轮
            {g.rounds[i]?.every((m) => m.r) ? <Icon k="check" n={15} /> : g.rounds[i] ? <i /> : null}
          </Btn>
        ))}
      </div>
      <div className="toolbar">
        <div>
          <h2>第 {round + 1} 轮</h2>
          <em className={'badge ' + (left ? 'live' : '')}>{left ? '进行中' : '已完成'}</em>
          <span className="progress">
            已录入 <b>{done}</b> / {done + left} 台
          </span>
          <progress value={done} max={done + left || 1} />
        </div>
        <div>
          <Tools type="pair" round={round} />
          {g.done ? (
            <Btn className="primary" icon="chart" onClick={() => setTab('chart')}>
              查看排名
            </Btn>
          ) : editable ? (
            <Btn className="primary" onClick={next}>
              {round + 1 === total ? '结束比赛' : g.source === 'ysbs' ? '导入下一轮' : '编排下一轮'}
              <Icon k="right" n={16} />
            </Btn>
          ) : (
            <Btn onClick={() => setIndex(g.rounds.length - 1)}>返回最新轮次</Btn>
          )}
        </div>
      </div>
      <div className="filters">
        <div>
          {['全部对局', '待录入', '已录入'].map((v, i) => (
            <Btn key={i} onClick={() => setFilter(i)} className={filter === i ? 'selected' : ''}>
              {v}
              <span>{[list.length, left, list.length - left][i]}</span>
            </Btn>
          ))}
        </div>
        <Search value={query} set={setQuery} placeholder="搜索台号、姓名或单位" />
      </div>
      <Table
        head={[
          '台号',
          <>
            <i className="stone black" />
            黑方
          </>,
          '',
          <>
            <i className="stone white" />
            白方
          </>,
          '比赛结果',
          '操作',
        ]}
      >
        {list.flatMap(({ b, w, r }, i) => {
          const keys = [
            pad(i + 1),
            ...[b, w].filter(Boolean).flatMap((j) => [pad(j), players.get(j).name, players.get(j).team]),
          ]
          if (
            (filter === 1 && r) ||
            (filter === 2 && !r) ||
            !keys.join(' ').toLowerCase().includes(query.toLowerCase())
          )
            return []
          return (
            <tr key={i}>
              <td className="board">{pad(i + 1)}</td>
              <td>{seat(b)}</td>
              <td>
                {editable && g.source !== 'ysbs' && !!w && !r ? (
                  <Btn
                    title="交换黑白"
                    icon="swap"
                    className="ghost"
                    onClick={() => change((d) => Object.assign(d.rounds[round][i], { b: w, w: b }))}
                  />
                ) : (
                  <span className="vs">VS</span>
                )}
              </td>
              <td>{seat(w)}</td>
              <td>
                {!w || !editable || ['BF', 'WF', 'X'].includes(r) ? (
                  <b>{Go.results[r] || '待录入'}</b>
                ) : (
                  <div className="scores">
                    {['B', 'D', 'W'].map((k) => (
                      <Btn
                        key={k}
                        aria-pressed={r === k}
                        className={r === k ? 'picked ' + k : ''}
                        onClick={() => score(i, k)}
                      >
                        {Go.results[k]}
                      </Btn>
                    ))}
                  </div>
                )}
              </td>
              <td>
                {editable ? (
                  <Btn icon="more" className="ghost" title="调整对阵与弃权" onClick={() => adjust(i)} />
                ) : (
                  '—'
                )}
              </td>
            </tr>
          )
        })}
      </Table>
      <div className="foot">
        棋手旁显示轮前积分
        {editable && canImport && g.source !== 'ysbs' && (
          <Btn className="ghost" icon="upload" onClick={importNext}>
            导入下一轮原对阵
          </Btn>
        )}
        {editable && (
          <Btn className="ghost" onClick={undo}>
            撤回本轮
          </Btn>
        )}
      </div>
    </section>
  )
}

function Players() {
  const { g, ask, toast, change, setTab } = useApp()
  const [q, set] = useState('')
  const started = !!g.rounds.length,
    locked = g.done || (started && g.format !== 'swiss')
  const nextId = () => Math.max(0, ...g.players.map((p) => p.id)) + 1
  function add(p) {
    ask(
      p ? '编辑棋手' : '添加棋手',
      <div className="fields">
        <Field name="name" label="姓名" required values={p} maxLength={50} />
        <Field name="team" label="单位 / 代表队" values={p} maxLength={80} />
        <Field name="level" label="段级位" values={p} placeholder="如 5段" maxLength={16} />
        <Field
          name="id"
          label="编号"
          type="number"
          min="1"
          max="999999"
          required
          disabled={started}
          defaultValue={p?.id || nextId()}
        />
      </div>,
      '保存',
      (v) => {
        const data = {
          name: v.name.trim(),
          team: v.team.trim(),
          level: v.level.trim(),
          id: Number(v.id || p.id),
        }
        if (!data.name || g.players.some((x) => x !== p && x.id === data.id))
          return toast('姓名为空或编号重复')
        change((d) =>
          p
            ? Object.assign(
                d.players.find((x) => x.id === p.id),
                data,
              )
            : d.players.push(data),
        )
      },
    )
  }
  function bulk() {
    ask(
      '批量导入棋手',
      <>
        <p>按姓名、单位、段级位三列，从 Excel 复制粘贴，或选择 UTF-8 CSV 文件。编号自动顺延。</p>
        <input
          type="file"
          accept=".txt,.csv,.tsv"
          onChange={async (e) => {
            const file = e.target.files[0],
              box = e.target.form.elements.rows
            if (file) box.value = await file.text()
          }}
        />
        <textarea
          name="rows"
          rows={9}
          required
          placeholder={'姓名,单位,段级位\n李明,天元棋社,3段\n周欣,西湖棋院,2段'}
        />
      </>,
      '导入名单',
      (v) => {
        try {
          const ps = parsePlayers(v.rows, nextId())
          change((d) => d.players.push(...ps))
        } catch (e) {
          toast(e.message)
        }
      },
    )
  }
  return (
    <section className="panel">
      <div className="toolbar">
        <div>
          <h2>参赛名单 · {g.players.length} 人</h2>
        </div>
        <div>
          <Tools type="people" />
          {!locked && (
            <>
              <Btn icon="upload" onClick={bulk}>
                批量导入
              </Btn>
              <Btn icon="plus" className="primary" onClick={() => add()}>
                添加棋手
              </Btn>
            </>
          )}
        </div>
      </div>
      <div className="filters">
        <div>
          {!started && (
            <Btn
              disabled={g.players.length < 2}
              onClick={() =>
                ask('抽签编号', <p>按随机顺序重新编号，原编号将被替换。</p>, '确认抽签', () =>
                  change((d) => Go.shuffle(d.players).forEach((x, i) => (x.id = i + 1))),
                )
              }
            >
              抽签编号
            </Btn>
          )}
          <Btn onClick={() => setTab('pair')}>
            前往编排 <Icon k="right" />
          </Btn>
        </div>
        <Search value={q} set={set} placeholder="搜索编号、姓名或单位" />
      </div>
      <Table head={['编号', '姓名', '单位', '段级位', '状态', '操作']}>
        {g.players
          .filter((p) => [p.id, p.name, p.team].join(' ').includes(q))
          .map((p) => (
            <tr key={p.id}>
              <td>{pad(p.id)}</td>
              <td>
                <b>{p.name}</b>
              </td>
              <td>{p.team || '—'}</td>
              <td>{p.level || '—'}</td>
              <td>
                <em>{p.out ? '已退赛' : '在赛'}</em>
              </td>
              <td>
                {!g.done && (
                  <Btn className="ghost" onClick={() => add(p)}>
                    编辑
                  </Btn>
                )}
                {!started ? (
                  <Btn
                    className="ghost danger"
                    onClick={() =>
                      ask('移除棋手', <p>确认移除 {p.name}？</p>, '移除', () =>
                        change((d) => (d.players = d.players.filter((x) => x.id !== p.id))),
                      )
                    }
                  >
                    移除
                  </Btn>
                ) : (
                  !locked && (
                    <Btn
                      className="ghost"
                      onClick={() =>
                        ask(
                          p.out ? '恢复参赛' : '退赛',
                          <p>{p.name} 的参赛状态自下一轮生效。已编排对局请正常录入结果或弃权。</p>,
                          '确定',
                          () => change((d) => (d.players.find((x) => x.id === p.id).out = !p.out)),
                        )
                      }
                    >
                      {p.out ? '恢复' : '退赛'}
                    </Btn>
                  )
                )}
              </td>
            </tr>
          ))}
      </Table>
    </section>
  )
}
function Rankings() {
  const { g } = useApp(),
    [team, set] = useState(false)
  const type = team ? 'team' : 'chart',
    data = report(g, type, 0, true)
  return (
    <section className="panel">
      <div className="toolbar">
        <div>
          <h2>{g.done ? '最终排名' : '实时排名'}</h2>
          <em>{g.rounds.length} 轮</em>
        </div>
        <div>
          <Tools type={type} />
        </div>
      </div>
      <div className="filters">
        <div>
          {['个人排名', '团体排名'].map((v, i) => (
            <Btn key={i} className={team === !!i ? 'selected' : ''} onClick={() => set(!!i)}>
              {v}
            </Btn>
          ))}
        </div>
        <small>
          {team
            ? '各队取个人排名前 ' + g.teamSize + ' 人的积分之和'
            : g.order.map((k) => Go.metrics[k]).join(' → ') + ' → 编号'}
        </small>
      </div>
      <Table head={data[0]}>
        {data.slice(1).map((row, i) => (
          <tr key={i}>
            {row.map((v, j) => (
              <td key={j}>{j === 0 && i < 3 ? <em className={'rank r' + i}>{v}</em> : v}</td>
            ))}
          </tr>
        ))}
      </Table>
    </section>
  )
}
function Reports() {
  const { g } = useApp(),
    [i, set] = useState(Math.max(0, g.rounds.length - 1))
  return (
    <section className="panel">
      <div className="toolbar">
        <h2>赛事报表</h2>
        <Btn
          icon="export"
          className="primary"
          onClick={() =>
            download(g.name + '-' + g.group + '.json', JSON.stringify(g), 'application/json')
          }
        >
          备份本组数据
        </Btn>
      </div>
      {Object.entries({
        people: '棋手名单',
        pair: '对阵表',
        chart: '个人成绩表',
        team: '团体成绩表',
        history: '逐轮成绩表',
        cards: '对局计分卡',
      }).map(([key, label]) => (
        <div className="report" key={key}>
          <b>
            <Icon k="sheet" />
            {label}
          </b>
          <div>
            {['pair', 'cards'].includes(key) && (
              <select value={i} onChange={(e) => set(+e.target.value)}>
                {g.rounds.map((_, j) => (
                  <option key={j} value={j}>
                    第 {j + 1} 轮
                  </option>
                ))}
              </select>
            )}
            {['pair', 'cards'].includes(key) && !g.rounds.length ? (
              '尚未编排'
            ) : key === 'cards' ? (
              <Btn icon="print" onClick={() => report(g, key, i)}>
                打印
              </Btn>
            ) : (
              <Tools type={key} round={i} />
            )}
          </div>
        </div>
      ))}
    </section>
  )
}
function Overview() {
  const { g, ask, save, change, settings } = useApp()
  function comparison() {
    const check = compare(g)
    const first = check.find((r) => r.exact !== r.total)
    const diffTable = (head, rows) => (
      <Table head={head}>
        {rows.map((row, i) => (
          <tr key={i}>
            {row.map((v, j) => (
              <td key={j}>{v ?? '—'}</td>
            ))}
          </tr>
        ))}
      </Table>
    )
    ask(
      '逐轮试排对照',
      <>
        <p>
          每轮使用该轮实际参赛名单和此前真实成绩单独试排。完全一致要求同一台号、黑白和轮空均相同。0
          表示轮空。现有对阵不变。
          {g.roundParameters &&
            '原文件的后续轮次优先代码与先后手代码仅供核对，试排使用当前选择的配对和先后手规则。'}
        </p>
        {check.map((r) => (
          <details key={r.round} open={r === first}>
            <summary>
              第 {r.round} 轮　对手一致 {r.opponents}/{r.total}　完全一致 {r.exact}/{r.total}
            </summary>
            {r.parameters && (
              <p>
                原文件参数　回避 {String(r.parameters.evite)} · 上下调 {r.parameters.move ? '开' : '关'}{' '}
                · 对手弃权禁轮空 {r.parameters.tcNull ? '开' : '关'} · 优先代码{' '}
                {String(r.parameters.priority)} · 先后手代码 {String(r.parameters.order)}
              </p>
            )}
            {!!r.scoreDifferences.length && (
              <details>
                <summary>原文件与重算的轮前积分不同 · {r.scoreDifferences.length} 人</summary>
                {diffTable(['编号', '文件轮前分', '按现有规则重算'], r.scoreDifferences)}
              </details>
            )}
            {r.error ||
              (!r.diffs.length ? (
                '全部一致'
              ) : (
                <>
                  {diffTable(['台号', '原黑', '原白', '试排黑', '试排白', '差异'], r.diffs)}
                  <h3>首个差异台次的轮前记录</h3>
                  {diffTable(['编号', '重算积分', '黑白顺序', '已遇对手'], r.context)}
                </>
              ))}
          </details>
        ))}
      </>,
    )
  }
  return (
    <section className="panel">
      <div className="toolbar">
        <h2>
          {g.name} · {g.group}
        </h2>
        <Btn icon="edit" className="primary" onClick={() => settings()}>
          编辑设置
        </Btn>
      </div>
      <section className="overview">
        <p>
          比赛地点　{g.location || '未设置'}　　比赛日期　{g.date || '未设置'}
        </p>
        <p>
          计分方式　胜 {g.win} 分，和 {g.draw} 分，负 {g.loss} 分，轮空 {g.bye} 分，轮空补对手分{' '}
          {g.byeSOS}
        </p>
        {g.format === 'swiss' && (
          <p>
            编排规则　首轮{Go.firstModes[g.first]}，第二轮起{Go.laterModes[g.later]}，前 {g.avoid} 轮
            {Go.teams[g.teamMode]}
          </p>
        )}
        <p>排名顺序　{g.order.map((k) => Go.metrics[k]).join(' → ')} → 编号</p>
        <p>团体成绩　各队取个人排名前 {g.teamSize} 人</p>
        {g.source === 'ysbs' && <p>此组使用云蛇原始对阵，后续轮次从云蛇导入。</p>}
        <p>自动编排采用独立算法，目前与云蛇存在差异。需严格一致时请导入云蛇原对阵。</p>
        {!!g.rounds.length && <Btn onClick={comparison}>对照原对阵试排</Btn>}
        <p>当前状态　{g.done ? '已结束' : g.rounds.length ? '进行中' : '未开赛'}</p>
        <div className="actions">
          {g.done ? (
            <Btn onClick={() => change((d) => (d.done = false), 'pair')}>重新开放比赛</Btn>
          ) : (
            !!g.rounds.length && (
              <Btn
                disabled={g.rounds.at(-1).some((m) => !m.r)}
                onClick={() =>
                  ask('结束本组比赛', <p>确认以当前成绩结束？</p>, '结束比赛', () =>
                    change((d) => (d.done = true), 'chart'),
                  )
                }
              >
                提前结束比赛
              </Btn>
            )
          )}
          <Btn
            className="danger"
            onClick={() =>
              ask(
                '删除组别',
                <p>
                  确认删除 {g.name} · {g.group} 及所有对局？此操作不可撤销。
                </p>,
                '确认删除',
                () => save(null),
              )
            }
          >
            删除本组
          </Btn>
        </div>
      </section>
    </section>
  )
}
createRoot(document.getElementById('app')).render(<Root />)
