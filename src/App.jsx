import { replay, auditMoves, compareMethods, replayMethods } from './replay.js'
import { readJet } from './jet.js'
import React, { createContext, useContext, useState, useEffect, useRef } from 'react'
import {
  Trophy,
  Users,
  Shuffle,
  Swords,
  ChartNoAxesColumn,
  Printer,
  BookOpen,
  Settings2,
  Plus,
  Check,
  ArrowLeftRight,
  Ellipsis,
  PanelLeft,
  HardDrive,
  ArrowDownToLine,
  Keyboard,
  Search,
  X,
  ChevronRight,
  Trash2,
  Lock,
  RotateCcw,
  ArrowUp,
  ArrowDown,
  Pencil,
  FileDown,
  Upload,
  Flag,
  Volume2,
  SlidersHorizontal,
  RefreshCw,
  MapPin,
  CalendarDays,
  Database,
  CheckCheck,
} from 'lucide-react'
import {
  autoOut,
  formats,
  ties,
  newGroup,
  person,
  maxRounds,
  active,
  complete,
  createRound,
  standings,
  teamRanks,
  record,
  drawNumbers,
  names,
  resultCodes,
  invert,
  boardResult,
  winner,
} from './engine.js'
import { demo, key, validate, saveFile, csv, parseNames, roster, presets } from './data.js'

const C = createContext(null),
  useDesk = () => useContext(C)
const pages = [
  [Trophy, '赛事管理'],
  [Users, '参赛名单'],
  [Shuffle, '抽签编号'],
  [Swords, '对阵编排'],
  [ChartNoAxesColumn, '成绩排名'],
  [Printer, '报表中心'],
  [Database, '本地数据'],
  [BookOpen, '使用指南'],
]
const num = (n) => String(n).padStart(2, '0')
const label = (g, s) =>
  ({
    A: g.sides[0] + '胜',
    D: '和棋',
    B: g.sides[1] + '胜',
    af: g.sides[0] + '弃',
    bf: g.sides[1] + '弃',
    both: '双弃',
    bye: '轮空',
  })[s] || '待登分'
const fmt = (x) => (Array.isArray(x) ? x.join(' / ') : typeof x === 'number' ? +x.toFixed(3) : x)
const status = (g) => (g.closed ? '已结束' : g.rounds.length ? '进行中' : '筹备中')
const nextNo = (g) => Math.max(0, ...g.players.map((p) => p.no)) + 1
const locked = (g) => g.closed || g.rounds.length > 0
function Icon({ icon: I, title, ...p }) {
  return (
    <button type="button" title={title} aria-label={title} className="icon" {...p}>
      <I size={17} />
    </button>
  )
}
function Field({ label, children }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  )
}
function Select({ options, value, onChange, ...p }) {
  return (
    <select {...p} value={value} onChange={(e) => onChange(e.target.value)}>
      {Object.entries(options).map(([v, t]) => (
        <option key={v} value={v}>
          {t}
        </option>
      ))}
    </select>
  )
}
function Popup({ title, children, wide = false, close }) {
  useEffect(() => {
    function keydown(e) {
      if (e.key === 'Escape') close()
    }
    window.addEventListener('keydown', keydown)
    return () => window.removeEventListener('keydown', keydown)
  }, [close])
  return (
    <div
      className="veil"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <section role="dialog" aria-modal="true" className={'popup ' + (wide ? 'wide' : '')}>
        <header>
          <h2>{title}</h2>
          <Icon icon={X} title="关闭" onClick={close} />
        </header>
        {children}
      </section>
    </div>
  )
}
function Submit({ label = '保存', children }) {
  const { close } = useDesk()
  return (
    <footer>
      {children}
      <span className="grow" />
      <button type="button" onClick={close}>
        取消
      </button>
      <button className="primary">{label}</button>
    </footer>
  )
}
function Table({ head, rows }) {
  return (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            {head.map((c, i) => (
              <th key={i}>{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i}>
              {row.map((v, k) => (
                <td key={k}>{v}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
function SearchBox({ q, set, placeholder = '搜索姓名、编号或单位' }) {
  return (
    <div className="search">
      <Search size={16} />
      <input placeholder={placeholder} value={q} onChange={(e) => set(e.target.value)} />
      {q && <Icon icon={X} title="清除" onClick={() => set('')} />}
    </div>
  )
}
function BoardArt() {
  const stones = [
    [0, 0, 0],
    [1, 0, 1],
    [2, 0, 1],
    [-1, 1, 0],
    [0, 1, 1],
    [1, 1, 0],
    [1, 2, 0],
    [2, 2, 1],
    [-2, -1, 1],
    [-2, 0, 0],
    [-3, 1, 0],
    [0, -1, 1],
    [2, -1, 0],
    [3, -1, 1],
    [3, 1, 0],
    [4, 1, 1],
    [-1, -2, 0],
  ]
  return (
    <svg className="art" viewBox="0 0 440 150" aria-hidden="true">
      <defs>
        <radialGradient id="dark" cx=".3" cy=".18" r=".8">
          <stop stopColor="#6a8186" />
          <stop offset=".55" stopColor="#263b41" />
          <stop offset="1" stopColor="#0a2025" />
        </radialGradient>
        <radialGradient id="light" cx=".32" cy=".18" r=".83">
          <stop stopColor="#fff" />
          <stop offset=".6" stopColor="#f8fcfa" />
          <stop offset="1" stopColor="#bccfcb" />
        </radialGradient>
        <linearGradient id="grid">
          <stop stopColor="#96bdb2" stopOpacity="0" />
          <stop offset=".55" stopColor="#709f94" stopOpacity=".75" />
          <stop offset="1" stopColor="#699489" stopOpacity=".47" />
        </linearGradient>
        <filter id="shadow" x="-70%" y="-80%" width="260%" height="300%">
          <feGaussianBlur stdDeviation="2.5" />
        </filter>
      </defs>
      <path
        fill="none"
        stroke="url(#grid)"
        strokeWidth=".9"
        d={Array.from(
          { length: 27 },
          (_, i) =>
            'M0 ' +
            (75 - 120 + (i - 13) * 28) +
            ' l460 230 M0 ' +
            (75 + 120 + (i - 13) * 28) +
            ' l460 -230',
        ).join(' ')}
      />
      {stones
        .sort(([a, b], [c, d]) => a + b - c - d)
        .map(([a, b, k], i) => (
          <g key={i} transform={'translate(' + (240 + (a - b) * 28) + ' ' + (70 + (a + b) * 14) + ')'}>
            <ellipse rx="20" ry="14" cx="3" cy="6" fill="#234e45" opacity=".33" filter="url(#shadow)" />
            <ellipse rx="19.5" ry="14" cy="1.8" fill={k ? '#a4b8b6' : '#0a2025'} />
            <ellipse rx="19.5" ry="14" cy="-1" fill={k ? 'url(#light)' : 'url(#dark)'} />
          </g>
        ))}
    </svg>
  )
}
function Banner() {
  const { g, ev, d, change, show } = useDesk()
  return (
    <section className="banner">
      <BoardArt />
      <div className="title">
        <h1>{ev.name}</h1>
        <span className={'badge ' + (g.closed ? 'done' : '')}>
          <i />
          {status(g)}
        </span>
        {ev.demo && <small>示例</small>}
      </div>
      <div className="details">
        <Select
          aria-label="切换组别"
          value={d.gi}
          onChange={(v) =>
            v === 'add'
              ? show('group')
              : change((d) => {
                  d.gi = +v
                })
          }
          options={{ ...Object.fromEntries(ev.groups.map((x, i) => [i, x.name])), add: '＋ 新建组别' }}
        />
        <span>{g.game}</span>
        <b />
        {formats[g.format]}
        <b />
        {g.players.length}
        {g.mode === 'fixed' ? ' 队' : ' 人'}
        <b />共 {Math.max(0, Math.floor(maxRounds(g)))} 轮
      </div>
    </section>
  )
}
function openData() {
  try {
    return validate(JSON.parse(localStorage.getItem(key)))
  } catch {
    return demo()
  }
}
export default function App({ initialPage = 3, account }) {
  const [d, setD] = useState(() => account?.initial ?? openData()),
    [page, setPage] = useState(initialPage),
    [dialog, setDialog] = useState(null),
    [msg, setMsg] = useState(''),
    [nav, setNav] = useState(false),
    [saved, setSaved] = useState(true)
  const ev = d.events[d.ei],
    g = ev.groups[d.gi],
    last = g.rounds.length - 1
  const [ri, setRi] = useState(last),
    timer = useRef(),
    safeRi = Math.max(-1, Math.min(ri, last))
  useEffect(() => {
    try {
      if (!account?.cloud) localStorage.getItem(key)
    } catch {
      setSaved(false)
    }
  }, [])
  useEffect(() => {
    setRi(last)
  }, [d.ei, d.gi, last])
  function flash(s) {
    clearTimeout(timer.current)
    setMsg(s)
    timer.current = setTimeout(() => setMsg(''), 3400)
  }
  function change(fn, success) {
    try {
      const data = structuredClone(d),
        event = data.events[data.ei]
      fn(data, event.groups[data.gi], event)
      validate(data)
      try {
        if (account) account.save(data)
        else localStorage.setItem(key, JSON.stringify(data))
        setSaved(true)
      } catch {
        setSaved(false)
      }
      setD(data)
      if (success) flash(success)
      return true
    } catch (e) {
      flash(e.message)
      return false
    }
  }
  function edit(fn, s) {
    return change((d, g) => fn(g), s)
  }
  function show(kind, props = {}) {
    setDialog({ kind, ...props })
  }
  function close() {
    setDialog(null)
  }
  function go(i) {
    setPage(i)
    setNav(false)
    close()
  }
  function backup() {
    saveFile(ev.name + '-全部赛事备份.json', JSON.stringify(d, null, 2))
  }
  const ctx = {
    account,
    d,
    ev,
    g,
    page,
    go,
    show,
    close,
    flash,
    edit,
    change,
    backup,
    ri: safeRi,
    setRi,
    last,
  }
  const Page = [Events, Roster, Draw, Matches, Ranking, Reports, Data, Guide][page]
  const Modal =
    dialog &&
    {
      group: Rules,
      rule: Rules,
      event: Rules,
      member: Member,
      bulk: Bulk,
      quick: Quick,
      desk: Desk,
      options: RoundOptions,
      card: Card,
      boards: Boards,
    }[dialog.kind]
  return (
    <C.Provider value={ctx}>
      <div className={'app ' + (nav ? 'opened' : '')}>
        {nav && <div className="shade" onClick={() => setNav(false)} />}
        <aside>
          <div className="logo">
            <svg viewBox="0 0 36 36" width="35">
              <rect width="36" height="36" rx="10" fill="#4ed8bf" />
              <path d="M11 5v26m14-26v26M5 11h26M5 25h26" stroke="#0f3e42" strokeWidth="1.5" />
              <circle cx="11" cy="11" r="5.5" fill="#10343e" />
              <circle cx="25" cy="25" r="5.5" fill="white" />
            </svg>
            <strong>司南</strong>
            <span>围棋编排</span>
          </div>
          {pages.map(([I, t], i) => (
            <React.Fragment key={i}>
              {[0, 3, 6].includes(i) && <label>{['赛事准备', '比赛工作台', '系统'][i / 3]}</label>}
              <button className={i === page ? 'active' : ''} onClick={() => go(i)}>
                <I size={18} />
                {i === 6 && account?.cloud ? '赛事数据' : t}
                {i === page && <i />}
              </button>
            </React.Fragment>
          ))}
          <div className="bottom">
            {account ? (
              account.control
            ) : (
              <>
                <HardDrive size={16} /> 本地离线版 <small>v2.0</small>
              </>
            )}
          </div>
        </aside>
        <main>
          <header className="top">
            <Icon icon={PanelLeft} title="展开或收起导航" onClick={() => setNav(!nav)} />
            <strong>{page === 6 && account?.cloud ? '赛事数据' : pages[page][1]}</strong>
            <span className="grow" />
            <span className="saved">
              {saved ? (
                <>
                  <CheckCheck size={16} /> {account?.cloud ? account.status : '本地自动保存'}
                </>
              ) : (
                '存储不可用，请备份'
              )}
            </span>
            <button onClick={backup}>
              <ArrowDownToLine />
              备份
            </button>
            <button onClick={() => show('rule')}>
              <Settings2 />
              组别设置
            </button>
          </header>
          {account?.warning}
          <div className="body">
            {page > 0 && page < 6 && <Banner />}
            <Page key={d.ei + '-' + d.gi} />
          </div>
        </main>
        {Modal && <Modal {...dialog} />}
        {msg && (
          <div role="status" className="toast">
            {msg}
          </div>
        )}
      </div>
    </C.Provider>
  )
}
function isEmptyWorkspace(d) {
  const e = d.events[0]
  return (
    d.events.length === 1 &&
    e.placeholder &&
    e.groups.length === 1 &&
    !e.groups[0].players.length &&
    !e.groups[0].rounds.length
  )
}
function removePlaceholder(d) {
  if (isEmptyWorkspace(d)) d.events = []
}
function Events() {
  const { d, go, change, show } = useDesk()
  return (
    <>
      <div className="bar">
        <h1>我的赛事</h1>
        <span className="grow" />
        <button className="primary" onClick={() => show('event')}>
          <Plus />
          新建赛事
        </button>
      </div>
      {isEmptyWorkspace(d) ? (
        <section className="panel first-event">
          <Trophy size={42} />
          <h2>创建第一场比赛</h2>
          <p>新建赛事后，录入名单、抽签编号，再生成首轮对阵。</p>
          <div className="line">
            <button className="primary" onClick={() => show('event')}>
              新建赛事
            </button>
            <button onClick={() => go(6)}>导入赛事</button>
          </div>
        </section>
      ) : (
        d.events.map((e, i) => (
          <section className="panel" key={i}>
            <div className="bar">
              <h2>{e.name}</h2>
              {e.demo && <small>示例</small>}
              <span className="grow" />
              <button
                onClick={() => {
                  change((d) => {
                    d.ei = i
                    d.gi = 0
                  })
                  show('group')
                }}
              >
                <Plus />
                添加组别
              </button>
              <Icon
                title="删除赛事"
                icon={Trash2}
                disabled={d.events.length === 1}
                onClick={() => {
                  if (confirm('永久删除整场赛事和全部组别？请确认已备份。'))
                    change((d) => {
                      d.events.splice(i, 1)
                      d.ei = 0
                      d.gi = 0
                    })
                }}
              />
            </div>
            <div className="meta">
              <CalendarDays />
              {e.date || '日期待定'}
              <MapPin />
              {e.place || '地点待定'}
            </div>
            <Table
              head={['组别', '赛制', '报名数', '已编轮数', '状态', '']}
              rows={e.groups.map((g, j) => [
                g.name,
                formats[g.format],
                g.players.length,
                g.rounds.length,
                status(g),
                <div className="line">
                  <button
                    onClick={() => {
                      change((d) => {
                        d.ei = i
                        d.gi = j
                      })
                      go(g.rounds.length ? 3 : 1)
                    }}
                  >
                    进入组别
                    <ChevronRight />
                  </button>
                  <Icon
                    title="删除组别"
                    icon={Trash2}
                    disabled={e.groups.length === 1}
                    onClick={() => {
                      if (confirm('删除该组所有数据？'))
                        change((d) => {
                          d.events[i].groups.splice(j, 1)
                          d.gi = 0
                        })
                    }}
                  />
                </div>,
              ])}
            />
          </section>
        ))
      )}
    </>
  )
}
function Rules({ kind }) {
  const { g, ev, d, change, close, go, flash } = useDesk(),
    isNew = kind === 'event',
    editing = kind === 'rule'
  const [x, set] = useState(() =>
    editing ? structuredClone(g) : newGroup({ name: isNew ? '公开组' : '' }),
  )
  const [event, update] = useState(() =>
    isNew ? { name: '', place: '', date: new Date().toISOString().slice(0, 10) } : { ...ev },
  )
  const [tab, tabTo] = useState(0),
    [template, choose] = useState('')
  const lock = editing && locked(g)
  const patch = (p) => set({ ...x, ...p })
  function f(k, title, opt, type = 'text', disable = false) {
    const props = { disabled: disable, value: x[k], onChange: (v) => patch({ [k]: v }) }
    return (
      <Field label={title}>
        {opt ? (
          <Select {...props} options={opt} />
        ) : (
          <input
            {...props}
            type={type}
            required
            step={type === 'number' ? 'any' : undefined}
            onChange={(e) => props.onChange(type === 'number' ? +e.target.value : e.target.value)}
          />
        )}
      </Field>
    )
  }
  function flag(k, t, disabled = false) {
    return (
      <label className="check">
        <input
          type="checkbox"
          disabled={disabled}
          checked={x[k]}
          onChange={(e) => patch({ [k]: e.target.checked })}
        />
        {t}
      </label>
    )
  }
  function submit(e) {
    e.preventDefault()
    if (!event.name.trim() || !x.name.trim()) return flash('请填写赛事和组别名称')
    if (!isNew && ev.groups.some((v, i) => v.name === x.name && (!editing || i !== d.gi)))
      return flash('组别名称已存在')
    if (
      ![x.limit, x.boards, x.cut, x.teamCount, x.auto, x.quitFrom, x.quitAfter].every(
        (n) => Number.isInteger(n) && n >= 0,
      ) ||
      x.kFactor < 0 ||
      x.boardWin <= x.boardLoss ||
      x.boardDraw < x.boardLoss ||
      x.boardDraw > x.boardWin ||
      x.boards < 1 ||
      x.boards > 32 ||
      x.limit < Math.max(1, x.rounds.length) ||
      x.win <= x.loss ||
      x.draw < x.loss ||
      x.draw > x.win
    )
      return flash('请检查轮次、台数及胜和负分值')
    if ((x.format === 'cross' && x.mode === 'fixed') || (x.format === 'ko' && x.mode === 'fixed'))
      return flash('对抗和淘汰请选择个人或队员总分模式')
    if (
      change((data) => {
        if (isNew) {
          removePlaceholder(data)
          data.events.push({ ...event, groups: [x] })
          data.ei = data.events.length - 1
          data.gi = 0
        } else {
          const current = data.events[data.ei]
          if (editing) {
            delete current.placeholder
            Object.assign(current, { name: event.name, date: event.date, place: event.place })
            current.groups[data.gi] = x
          } else {
            current.groups.push(x)
            data.gi = current.groups.length - 1
          }
        }
      }, '已保存')
    )
      editing ? close() : go(1)
  }
  const schemes = { ...presets, ...Object.fromEntries(d.templates.map((t) => [t.name, t.rules])) }
  return (
    <Popup title={isNew ? '新建赛事' : editing ? '赛事与组别设置' : '添加组别'} wide close={close}>
      <form onSubmit={submit}>
        <div className="tabs">
          {['基本信息', '编排方式', '记分与排名', '团体与退赛'].map((s, i) => (
            <button type="button" key={s} className={tab === i ? 'chosen' : ''} onClick={() => tabTo(i)}>
              {s}
            </button>
          ))}
        </div>
        <article>
          {lock && <p className="note">已有对阵，赛制、计分和参赛类型已锁定。排名规则可重新计算。</p>}
          {tab === 0 && (
            <div className="grid">
              {kind !== 'group' &&
                Object.entries({ name: '赛事名称', date: '比赛日期', place: '比赛地点' }).map(
                  ([k, t]) => (
                    <Field key={k} label={t}>
                      <input
                        type={k === 'date' ? 'date' : 'text'}
                        placeholder={k === 'name' ? '输入赛事名称' : '选填'}
                        value={event[k]}
                        onChange={(e) => update({ ...event, [k]: e.target.value })}
                      />
                    </Field>
                  ),
                )}
              {f('name', '组别名称')}
              <Field label="引用棋规">
                <Select
                  disabled={lock}
                  value={template}
                  options={{
                    '': '自定义规则',
                    ...Object.fromEntries(Object.keys(schemes).map((k) => [k, k])),
                  }}
                  onChange={(v) => {
                    choose(v)
                    if (v) patch(schemes[v])
                  }}
                />
              </Field>
              {f('game', '项目', null, 'text', lock)}
              {f('format', '比赛方法', formats, '', lock)}
              {f(
                'mode',
                '参赛类型',
                { individual: '个人赛', sum: '团体 · 队员总分制', fixed: '团体 · 定台制' },
                '',
                lock,
              )}
              {x.format === 'swiss' ? f('limit', '计划轮数', null, 'number') : <p>按参赛人数确定轮次</p>}
              {f(
                'sides',
                '先后手标识',
                { 黑白: '黑方 / 白方', 红黑: '红方 / 黑方', 白黑: '白方 / 黑方', 先后: '先手 / 后手' },
                '',
                lock,
              )}
            </div>
          )}
          {tab === 1 &&
            (x.format === 'swiss' ? (
              <div className="grid">
                {f('first', '首轮优先原则', {
                  near: '邻近',
                  ends: '首尾',
                  half: '拦腰',
                  random: '随机',
                  level: '等级分高者优先',
                })}
                {f('color', '首轮先手', {
                  small: '小号先走',
                  large: '大号先走',
                  alt: '1-2、4-3 交叉',
                  rev: '2-1、3-4 交叉',
                  oddSmall: '和号奇数小号先',
                  oddLarge: '和号奇数大号先',
                  evenSmall: '和号偶数小号先',
                  evenLarge: '和号偶数大号先',
                  level: '高等级分让先',
                  guess: '猜先',
                })}
                {f('next', '第二轮起配对', {
                  near: '临近 · 奇数轮小号、偶数轮大号',
                  ends: '首尾',
                  half: '拦腰',
                  floatHalf: '拦腰 · 上下调排序（试验）',
                })}
                {['half', 'ends', 'floatHalf'].includes(x.next) &&
                  f('pairSort', '同分组内排序', {
                    number: '编号从小到大',
                    opp: '对手分从高到低',
                    rank: '上轮名次从前到后',
                  })}
                {f('balance', '第二轮起先后手', {
                  balance: '平衡',
                  round: '奇数轮小号先，偶数轮大号先',
                  oddSmall: '和号奇数小号先',
                  avoid: '避三优先平衡',
                  level: '高等级分让先',
                  guess: '猜先',
                })}
                {f('avoid', '同队回避', { none: '不回避', soft: '尽量回避', hard: '强制回避' })}
                {flag('float', '平衡上下调')}
                {flag('noFree', '对手弃权后禁止轮空')}
                {x.next === 'floatHalf' && (
                  <p>
                    试验规则根据随包样例推断。启用「平衡上下调」后，按各积分组剩余人数和历史上下调排序，可能调整轮空人选或跨积分组配对。正式比赛前请试编核对。
                  </p>
                )}
              </div>
            ) : x.format === 'ko' ? (
              flag('bronze', '安排季军争夺赛', lock)
            ) : x.format === 'double' ? (
              flag('merge', '同一对手两局合并计分，按对手顺序计算累进分', lock)
            ) : (
              <p>
                {x.format === 'cross'
                  ? '按单位分队，队内按编号排序。支持两队等人数、三队各 2 或 4 人、四队各 3 人。两队各 2–15 或 17–19 人使用原表，其他两队规模使用轮转。'
                  : '固定末号轮转，人数为奇数时设置空位。'}
              </p>
            ))}
          {tab === 2 && (
            <>
              <div className="grid">
                {['胜', '和', '负', '轮空'].map((v, i) => (
                  <React.Fragment key={v}>
                    {f(['win', 'draw', 'loss', 'bye'][i], v + '得分', null, 'number', lock)}
                  </React.Fragment>
                ))}
                {f('comp', '轮空补对手分', {
                  none: '不补',
                  half: '已赛轮数 ÷ 2',
                  remaining: '已赛轮数 − 轮空轮次',
                  plus: '已赛轮数 − 轮空轮次 + 1',
                  min: '最低积分',
                  custom: '指定分',
                  aux: '辅助分',
                })}
                {x.comp === 'custom' && f('extra', '补分值', null, 'number')}
                {f('method', '主排名', { points: '积分', total: '总得分' })}
                {f('formula', '总得分公式', {
                  opp: '对手分 ÷ 最高积分的一半',
                  prog: '累进分 ÷ 最高积分的一半',
                  ...(x.mode === 'fixed' ? { teamStage: '定台样例 · 待登轮计累进，少扣一轮' } : {}),
                  doc: '对手分 ÷ 轮次（帮助第三式）',
                })}
                {f('cut', '中间分两端各去除人数', null, 'number')}
                {f('kFactor', 'ELO 等级分 K 值', null, 'number')}
                {flag('zero', '总得分最低为零')}
              </div>
              <h3>破同分顺序</h3>
              {x.breaks.map((k, i) => (
                <div key={k} className="line rule">
                  <span>
                    {i + 1}　{ties[k]}
                  </span>
                  <span className="grow" />
                  {[-1, 1].map((v) => (
                    <Icon
                      key={v}
                      icon={v < 0 ? ArrowUp : ArrowDown}
                      title={v < 0 ? '上移' : '下移'}
                      disabled={!x.breaks[i + v]}
                      onClick={() => {
                        let b = x.breaks.slice()
                        b.splice(i, 1)
                        b.splice(i + v, 0, k)
                        patch({ breaks: b })
                      }}
                    />
                  ))}
                  <Icon
                    icon={X}
                    title="移除"
                    onClick={() => patch({ breaks: x.breaks.filter((t) => t !== k) })}
                  />
                </div>
              ))}
              <Select
                value=""
                onChange={(k) => k && patch({ breaks: [...x.breaks, k] })}
                options={{
                  '': '＋ 添加破同分项',
                  ...Object.fromEntries(
                    Object.entries(ties).filter(([k]) => !x.breaks.includes(k) && k !== x.method),
                  ),
                }}
              />
            </>
          )}
          {tab === 3 && (
            <div className="grid">
              {x.mode === 'fixed' && (
                <>
                  {f('boards', '每场台数（1–32）', null, 'number', lock)}
                  {flag('alternate', '各台先后手交叉', lock)}
                  {f('boardWin', '单台胜分', null, 'number', lock)}
                  {f('boardDraw', '单台和分', null, 'number', lock)}
                  {f('boardLoss', '单台负分', null, 'number', lock)}
                </>
              )}
              {x.mode === 'sum' && (
                <>
                  {f('teamCount', '团体取前几名（0 为全部）', null, 'number')}
                  {f('teamWay', '团体成绩', {
                    points: '积分之和',
                    total: '总得分之和',
                    rank: '名次之和',
                  })}
                  {flag('champ', '冠军名次按 0 计')}
                </>
              )}
              {x.format === 'swiss' && (
                <>
                  {f('auto', '连弃几轮自动停赛（0 关闭）', null, 'number')}
                  {f('quitAfter', '累计弃权几轮停赛（0 关闭）', null, 'number')}
                  {f('quitFrom', '从第几轮起按条件停赛（0 关闭）', null, 'number')}
                  {f('quitMode', '自动停赛条件', {
                    low: '积分 ≤',
                    high: '积分 ≥',
                    equal: '积分 =',
                    top: '排名前 N',
                    bottom: '排名后 N',
                  })}
                  {f('quitValue', '条件值（0 关闭）', null, 'number')}
                  {flag('exclude', '手动退赛后不参加排名')}
                </>
              )}
              {x.mode === 'individual' && x.format !== 'swiss' && (
                <p>当前组别无需设置团体或自动退赛规则。</p>
              )}
            </div>
          )}
        </article>
        <Submit label={editing ? '保存设置' : '创建并录入名单'}>
          <button
            type="button"
            onClick={() => {
              const name = prompt('保存为棋规方案，输入名称')
              if (name?.trim() && !Object.hasOwn(schemes, name)) {
                const { players, rounds, name: groupName, paused, fixed, bans, closed, ...rules } = x
                change((d) => d.templates.push({ name, rules }), '已保存棋规方案')
              }
            }}
          >
            保存为棋规
          </button>
        </Submit>
      </form>
    </Popup>
  )
}
function Roster() {
  const { g, show, go, edit, flash } = useDesk(),
    [q, set] = useState('')
  const fixed = g.mode === 'fixed'
  const stats = standings(g),
    rankedCount = stats.filter((q) => q.rank).length,
    stopped = new Set(stats.filter((p) => autoOut(g, p, rankedCount)).map((p) => p.no))
  const rows = g.players
    .slice()
    .sort((a, b) => a.no - b.no)
    .filter((p) => match(p, q))
  const canAdd = !g.closed && (!g.rounds.length || g.format === 'swiss')
  return (
    <section className="panel">
      <div className="bar">
        <SearchBox q={q} set={set} />
        <span>{active(g).length} 在赛</span>
        <span className="grow" />
        <button onClick={() => csv(g.name + '名单', roster(g))}>
          <FileDown />
          导出
        </button>
        <button disabled={!canAdd} onClick={() => show('bulk')}>
          <Upload />
          批量导入
        </button>
        <button className="primary" disabled={!canAdd} onClick={() => show('member')}>
          <Plus />
          添加{fixed ? '队伍' : '选手'}
        </button>
      </div>
      <Table
        head={[
          '编号',
          fixed ? '队伍' : '姓名',
          '单位',
          fixed ? '队员' : '段级位',
          '等级分',
          '状态',
          '操作',
        ]}
        rows={rows.map((p) => [
          num(p.no),
          <strong>
            {p.name}
            {p.seed && ' ★'}
          </strong>,
          p.team || '—',
          fixed ? p.line.join('、') : p.level || '—',
          p.rating || '—',
          p.out ? '已退赛' : stopped.has(p.no) ? '下轮自动停赛' : '在赛',
          <div className="line">
            <Icon title="编辑" icon={Pencil} disabled={g.closed} onClick={() => show('member', { p })} />
            {!g.closed && (!g.rounds.length || g.format === 'swiss') && (
              <button
                onClick={() =>
                  edit((g) => {
                    const u = g.players.find((v) => v.no === p.no)
                    if (u.out || stopped.has(p.no)) {
                      u.out = false
                      u.resume = g.rounds.length
                    } else u.out = true
                  }, '已更新参赛状态，下一次编排生效')
                }
              >
                {p.out || stopped.has(p.no) ? '复赛' : '退赛'}
              </button>
            )}
            {!locked(g) && (
              <Icon
                title="移除"
                icon={Trash2}
                onClick={() =>
                  confirm('移除 ' + p.name + '？') &&
                  edit((g) => {
                    g.players = g.players.filter((v) => v.no !== p.no)
                    g.bans = []
                    g.fixed = []
                  })
                }
              />
            )}
          </div>,
        ])}
      />
      {!rows.length && (
        <div className="empty">{q ? '没有匹配的成员' : '添加成员或从 Excel 粘贴名单。'}</div>
      )}
      <footer>
        <span>
          已报名 {g.players.length}，退赛 {g.players.length - active(g).length}
        </span>
        <span className="grow" />
        <button
          onClick={() => (active(g).length < 2 ? flash('请先录入至少两名成员') : go(locked(g) ? 3 : 2))}
        >
          {locked(g) ? '返回对阵' : '抽签编号'}
          <ChevronRight />
        </button>
      </footer>
    </section>
  )
}
function match(p, q) {
  return (
    p &&
    [p.name, p.team, num(p.no), p.level, ...p.line]
      .join(' ')
      .toLowerCase()
      .includes(q.trim().toLowerCase())
  )
}
function Member({ p }) {
  const { g, edit, close, flash } = useDesk(),
    [x, set] = useState(p || person('', nextNo(g))),
    [line, lines] = useState(x.line.join('、'))
  return (
    <Popup close={close} title={p ? '编辑成员' : '添加成员'}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (!x.name.trim()) return flash('请输入名称')
          if (
            edit((g) => {
              const v = {
                ...x,
                name: x.name.trim(),
                team: x.team.trim(),
                line: line
                  .split(/[、,，；;\n]/)
                  .map((t) => t.trim())
                  .filter(Boolean),
              }
              if (p) g.players[g.players.findIndex((t) => t.no === p.no)] = v
              else g.players.push(v)
            }, '名单已保存')
          )
            close()
        }}
      >
        <article>
          <div className="grid">
            {Object.entries({
              name: g.mode === 'fixed' ? '队名' : '姓名',
              team: '单位 / 团队',
              level: '段级位',
              rating: '等级分',
              foul: '犯规次数',
              aux: '辅助分',
              sex: '性别',
            }).map(([k, t]) => (
              <Field key={k} label={t}>
                <input
                  required={k === 'name'}
                  type={typeof x[k] === 'number' ? 'number' : 'text'}
                  step="any"
                  value={x[k]}
                  onChange={(e) =>
                    set({ ...x, [k]: typeof x[k] === 'number' ? +e.target.value : e.target.value })
                  }
                />
              </Field>
            ))}
            <label className="check">
              <input
                type="checkbox"
                checked={x.seed}
                onChange={(e) => set({ ...x, seed: e.target.checked })}
              />
              种子选手
            </label>
          </div>
          {g.mode === 'fixed' && (
            <Field label="队员名单（按台次排列，用顿号分隔）">
              <textarea value={line} onChange={(e) => lines(e.target.value)} />
            </Field>
          )}
        </article>
        <Submit />
      </form>
    </Popup>
  )
}
function Bulk() {
  const { g, edit, close, flash } = useDesk(),
    [text, set] = useState('')
  const arr = parseNames(text, nextNo(g))
  return (
    <Popup title="批量导入名单" close={close}>
      <article>
        <p>
          请从 Excel 复制表格或选择 UTF-8 CSV，按下方顺序排列。只填第一列也可以。导入后追加到现有名单。
        </p>
        <p className="note">{roster(g)[0].join('　')}</p>
        <textarea
          rows={8}
          placeholder={'王知行，青松棋院，5段，1900\n李亦安，湖畔棋社，3段，1800'}
          value={text}
          onChange={(e) => set(e.target.value)}
        />
        <input
          type="file"
          accept=".csv,.txt,.tsv"
          onChange={async (e) => {
            const f = e.target.files[0]
            if (f) set(await f.text())
          }}
        />
        <p>
          识别 {arr.length} 条，预览{' '}
          {arr
            .slice(0, 5)
            .map((x) => x.name)
            .join('、')}
        </p>
      </article>
      <footer>
        <button onClick={() => csv('名单模板', [roster(g)[0]])}>下载模板</button>
        <span className="grow" />
        <button
          className="primary"
          onClick={() => {
            if (!arr.length) return flash('没有有效成员')
            if (edit((g) => g.players.push(...arr), '导入完成')) close()
          }}
        >
          确认导入
        </button>
      </footer>
    </Popup>
  )
}
function Draw() {
  const { g, edit, go, flash } = useDesk(),
    [mode, set] = useState('random'),
    [seed, s] = useState('off')
  const players = g.players.slice().sort((a, b) => a.no - b.no)
  return (
    <section className="panel">
      <div className="bar">
        <Select
          value={mode}
          onChange={set}
          options={{ random: '随机编号', input: '录入顺序', rating: '按等级分', team: '按单位' }}
        />
        <Select
          value={seed}
          onChange={s}
          options={{ off: '种子不处理', first: '种子置首', space: '种子平均分配' }}
        />
        <button
          className="primary"
          disabled={locked(g) || !players.length}
          onClick={() => edit((g) => drawNumbers(g, mode, seed), '编号已更新')}
        >
          <Shuffle />
          电脑抽签
        </button>
        <span className="grow" />
        <button onClick={() => go(3)}>
          对阵编排
          <ChevronRight />
        </button>
      </div>
      {locked(g) && <p className="note">已有对阵，编号已锁定。</p>}
      <Table
        head={['编号', '成员', '单位', '等级分', '种子', '手工换号']}
        rows={players.map((p) => [
          num(p.no),
          p.name,
          p.team,
          p.rating,
          p.seed ? '★' : '—',
          <button
            disabled={locked(g)}
            onClick={() => {
              const n = +prompt('将 ' + p.name + ' 和几号交换编号？')
              if (!n) return
              if (!players.some((x) => x.no === n)) return flash('找不到对应编号')
              edit((g) => {
                const a = g.players.find((x) => x.no === p.no),
                  b = g.players.find((x) => x.no === n)
                ;[a.no, b.no] = [b.no, a.no]
                g.fixed = []
                g.bans = []
              })
            }}
          >
            <ArrowLeftRight />
            换号
          </button>,
        ])}
      />
      {!players.length && (
        <div className="empty">
          <button onClick={() => go(1)}>先录入参赛名单</button>
        </div>
      )}
    </section>
  )
}
function Matches() {
  const { g, ev, edit, show, go, flash, ri, setRi, last } = useDesk(),
    [q, set] = useState(''),
    [pending, filter] = useState(false)
  const rr = g.rounds[ri] || [],
    by = names(g),
    done = rr.filter((x) => x.result).length,
    freeze = ri !== last || g.closed
  const remaining = rr.length - done,
    full = last + 1 >= maxRounds(g),
    final = g.rounds[last]
  const items = rr
    .map((m, i) => ({ m, i }))
    .filter(({ m }) => (!pending || !m.result) && (!q || match(by[m.a], q) || match(by[m.b], q)))
  const action = () => {
    if (g.closed) return edit((g) => (g.closed = false), '已解除锁定')
    if (active(g).length < 2 && !final) return go(1)
    if (last >= 0 && !complete(final)) {
      setRi(last)
      filter(true)
      set('')
      return flash('请先完成末轮登分，已筛选待登分台次')
    }
    if (full && final) {
      if (g.format === 'ko' && final.some((m) => !winner(m))) return flash('淘汰赛必须决出胜者')
      if (confirm('结束比赛并锁定成绩？')) {
        edit((g) => (g.closed = true))
        go(4)
      }
      return
    }
    if (
      edit((g) => {
        g.rounds.push(createRound(g))
        g.fixed = []
      }, '对阵已生成')
    ) {
      filter(false)
      set('')
    }
  }
  return (
    <section className="panel matches">
      <div className="roundline">
        <div className="tabs">
          {g.rounds.map((r, i) => (
            <button
              key={i}
              ref={(el) => {
                if (el && ri === i && el.parentElement.scrollWidth > el.parentElement.clientWidth)
                  el.parentElement.scrollLeft = el.offsetLeft - 60
              }}
              className={ri === i ? 'chosen' : ''}
              onClick={() => {
                setRi(i)
                filter(false)
                set('')
              }}
            >
              第 {i + 1} 轮{complete(r) ? <Check size={14} /> : <i />}
            </button>
          ))}
          {!g.rounds.length && <h2>准备编排</h2>}
        </div>
        <button className="primary" onClick={action}>
          {g.closed ? <RotateCcw /> : full && final ? <Flag /> : <Plus />}
          {g.closed
            ? '继续比赛'
            : active(g).length < 2 && !final
              ? '录入名单'
              : !final
                ? '生成首轮'
                : full
                  ? '结束比赛'
                  : '编排下一轮'}
        </button>
      </div>
      {!rr.length ? (
        <div className="empty">
          <Swords size={38} />
          <h2>{active(g).length < 2 ? '还没有足够的参赛成员' : '已准备好生成首轮对阵'}</h2>
          <p>确认参赛名单和编号后，生成第一轮对阵。</p>
          <div className="line">
            <button onClick={() => go(1)}>参赛名单</button>
            <button onClick={() => go(2)}>抽签编号</button>
            <button onClick={() => show('options')}>编排选项</button>
          </div>
        </div>
      ) : (
        <>
          <div className="bar tools">
            <div className="meter">
              已登分{' '}
              <strong>
                {done} / {rr.length}
              </strong>
              <div>
                <i style={{ width: (100 * done) / rr.length + '%' }} />
              </div>
            </div>
            <button className={pending ? 'soft' : 'plain'} onClick={() => filter(!pending)}>
              待登分 {remaining}
            </button>
            <span className="grow" />
            <SearchBox q={q} set={set} placeholder="查找姓名或编号" />
            {!freeze && g.mode !== 'fixed' && (
              <button className="soft" onClick={() => show('quick')}>
                <Keyboard />
                快速登分
              </button>
            )}
            <Icon
              icon={Printer}
              title="打印本轮对阵"
              onClick={() => {
                filter(false)
                set('')
                setTimeout(() => window.print(), 60)
              }}
            />
            <Icon icon={SlidersHorizontal} title="编排选项与轮次操作" onClick={() => show('options')} />
          </div>
          <h2 className="print">
            {ev.name} · {g.name} 第 {ri + 1} 轮对阵表
          </h2>
          <div className="scroll">
            <table className="matchesTable">
              <thead>
                <tr>
                  <th>台号</th>
                  <th>
                    <Stone side={g.sides[0]} />
                    {g.sides[0]}方 <small>先手</small>
                  </th>
                  <th>比赛结果</th>
                  <th>
                    <Stone side={g.sides[1]} />
                    {g.sides[1]}方 <small>后手</small>
                  </th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody>
                {items.map(({ m, i }) => {
                  function player(id) {
                    const p = by[id]
                    return p ? (
                      <button className="player" onClick={() => show('card', { id })}>
                        <em>{num(id)}</em>
                        <div>
                          <strong>{p.name}</strong>
                          <small>{p.team || p.level}</small>
                        </div>
                      </button>
                    ) : (
                      <span className="muted">空位</span>
                    )
                  }
                  return (
                    <tr key={i}>
                      <td>
                        <span className="desk">{num(i + 1)}</span>
                      </td>
                      <td>{player(m.a)}</td>
                      <td>
                        {m.games ? (
                          <button className="soft" onClick={() => show('boards', { i })}>
                            {boardResult(g, m).scores.join(' : ')} · {m.result ? '已完成' : '分台登分'}
                          </button>
                        ) : freeze || !m.a || !m.b ? (
                          <b className="result">{label(g, m.result)}</b>
                        ) : (
                          <div className="picks">
                            {['A', 'D', 'B'].map((r) => (
                              <button
                                key={r}
                                disabled={r === 'D' && g.format === 'ko'}
                                className={r === m.result ? 'picked' : ''}
                                onClick={() => edit((g) => record(g, ri, i, r === m.result ? '' : r))}
                              >
                                {label(g, r)}
                              </button>
                            ))}
                          </div>
                        )}
                        {!m.games && ['af', 'bf', 'both'].includes(m.result) && !freeze && (
                          <small className="warn">{label(g, m.result)}</small>
                        )}
                      </td>
                      <td>{player(m.b)}</td>
                      <td>
                        <div className="line">
                          <Icon
                            title="交换先后手"
                            icon={ArrowLeftRight}
                            disabled={freeze || !!m.result || m.games?.some(Boolean)}
                            onClick={() =>
                              edit((g) => {
                                const a = g.rounds[ri][i]
                                ;[a.a, a.b] = [a.b, a.a]
                              }, '已交换先后手')
                            }
                          />
                          <Icon title="台次操作" icon={Ellipsis} onClick={() => show('desk', { i })} />
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          {!items.length && (
            <div className="empty">{pending && !remaining ? '本轮已全部登分' : '没有匹配的对阵'}</div>
          )}
          <footer>
            <span>{freeze ? '当前对阵已锁定' : '点击结果直接登分，再次点击可撤销'}</span>
            <span className="grow" />
            <button onClick={() => show('options')}>
              <Settings2 />
              轮次操作
            </button>
            <button onClick={() => go(4)}>
              查看排名
              <ChevronRight />
            </button>
          </footer>
        </>
      )}
    </section>
  )
}
function Stone({ side }) {
  return <i className={'stone ' + side} />
}

function Quick() {
  const { g, ri, edit, close } = useDesk(),
    rr = g.rounds[ri],
    by = names(g)
  useEffect(() => () => window.speechSynthesis?.cancel(), [])
  const [cursor, at] = useState(
      Math.max(
        0,
        rr.findIndex((m) => !m.result),
      ),
    ),
    [scores, set] = useState(rr.map((m) => m.result))
  function pick(v, i = cursor) {
    if (scores[i] === 'bye' || (g.format === 'ko' && ['D', 'both'].includes(v))) return
    const x = scores.slice()
    x[i] = v
    set(x)
    const next = x.findIndex((s, k) => !s && k > i),
      other = x.findIndex((s) => !s)
    at(next >= 0 ? next : other >= 0 ? other : i)
  }
  useEffect(() => {
    function keydown(e) {
      const i = ['F3', 'F4', 'F5', 'F6', 'F7', 'F8'].indexOf(e.key)
      if (i >= 0) {
        e.preventDefault()
        pick(resultCodes[i])
      }
      if (['ArrowUp', 'ArrowDown'].includes(e.key)) {
        e.preventDefault()
        at(Math.max(0, Math.min(scores.length - 1, cursor + (e.key === 'ArrowUp' ? -1 : 1))))
      }
    }
    window.addEventListener('keydown', keydown)
    return () => window.removeEventListener('keydown', keydown)
  })
  useEffect(() => {
    document.getElementById('focus-row')?.scrollIntoView({ block: 'nearest' })
  }, [cursor])
  return (
    <Popup title={'快速登分 · 第 ' + (ri + 1) + ' 轮'} wide close={close}>
      <article>
        <div className="line">
          {resultCodes.map((s, i) => (
            <button
              key={s}
              disabled={g.format === 'ko' && ['D', 'both'].includes(s)}
              onClick={() => pick(s)}
            >
              {label(g, s)} F{i + 3}
            </button>
          ))}
        </div>
        <p>选择台号后按 F3–F8 登分，上下键切换。确认保存后写入本轮。</p>
        <div className="quick">
          {rr.map((m, i) => (
            <div
              className={'line ' + (i === cursor ? 'focus' : '')}
              id={i === cursor ? 'focus-row' : undefined}
              onClick={(e) => {
                if (e.target.tagName !== 'SELECT') at(i)
              }}
              key={i}
            >
              <span>{num(i + 1)} 台</span>
              <b>{by[m.a]?.name || '—'}</b> / <b>{by[m.b]?.name || '—'}</b>
              <span className="grow" />
              <Select
                disabled={scores[i] === 'bye'}
                value={scores[i]}
                onChange={(s) => pick(s, i)}
                options={Object.fromEntries(
                  [
                    '',
                    ...(scores[i] === 'bye'
                      ? ['bye']
                      : resultCodes.filter((r) => g.format !== 'ko' || !['D', 'both'].includes(r))),
                  ].map((r) => [r, label(g, r)]),
                )}
              />
            </div>
          ))}
        </div>
      </article>
      <footer>
        {'speechSynthesis' in window && (
          <button
            onClick={() => {
              speechSynthesis.cancel()
              speechSynthesis.speak(
                new SpeechSynthesisUtterance(
                  rr
                    .map(
                      (m, i) =>
                        i +
                        1 +
                        '台，' +
                        (by[m.a]?.name || '') +
                        '，' +
                        (by[m.b]?.name || '') +
                        '，' +
                        label(g, scores[i]),
                    )
                    .join('。'),
                ),
              )
            }}
          >
            <Volume2 />
            语音校对
          </button>
        )}
        <span className="grow" />
        <button
          className="primary"
          onClick={() => {
            if (
              edit(
                (g) =>
                  scores.forEach((s, i) => {
                    if (s !== 'bye') record(g, ri, i, s)
                  }),
                '本轮登分已保存',
              )
            )
              close()
          }}
        >
          确认保存
        </button>
      </footer>
    </Popup>
  )
}
function Boards({ i }) {
  const { g, ri, last, edit, close } = useDesk(),
    m = g.rounds[ri][i],
    by = names(g)
  const a = by[m.a],
    b = by[m.b],
    sc = boardResult(g, m)
  function lineup(p, k) {
    const list = m.lineups?.[p.no] || p.line
    if (list.length < 2 || g.closed || ri !== last || m.games.some(Boolean))
      return <strong>{list[k] || p.name}</strong>
    const opts = Object.fromEntries(
      Array.from({ length: Math.max(list.length, g.boards) }, (_, j) => [
        j,
        list[j] || p.name + ' · ' + (j + 1),
      ]),
    )
    return (
      <Select
        aria-label={p.name + '上场顺序'}
        options={opts}
        value={k}
        onChange={(j) =>
          edit((g) => {
            const game = g.rounds[ri][i]
            game.lineups ??= {}
            const x = (game.lineups[p.no] ??= [...p.line])
            while (x.length < g.boards) x.push('')
            ;[x[k], x[j]] = [x[j], x[k]]
          })
        }
      />
    )
  }
  return (
    <Popup title={a.name + '  ' + sc.scores.join(' : ') + '  ' + b.name} close={close}>
      <article>
        {m.games.map((r, k) => {
          const [x, y] = g.alternate && k % 2 ? [b, a] : [a, b]
          return (
            <div key={k} className="line rule">
              <span>{k + 1} 台</span>
              {lineup(x, k)}
              <span className="grow" />
              <Select
                disabled={g.closed || ri !== last}
                value={r}
                onChange={(v) => edit((g) => record(g, ri, i, v, k))}
                options={Object.fromEntries(['', ...resultCodes].map((r) => [r, label(g, r)]))}
              />
              <span className="grow" />
              {lineup(y, k)}
            </div>
          )
        })}
        <p>登分前可在下拉框中交换本场出场队员，全部登分后按总局分自动确定场次结果。</p>
      </article>
    </Popup>
  )
}
function Desk({ i }) {
  const { g, ri, last, close, edit } = useDesk(),
    rr = g.rounds[ri],
    m = rr[i],
    by = names(g),
    [target, set] = useState('')
  const lock = g.closed || ri !== last
  function swap(other, which) {
    if (
      edit((g) => {
        const r = g.rounds[ri],
          a = r[i],
          b = r[other]
        if (which === 'desk') {
          ;[r[i], r[other]] = [b, a]
          return
        }
        if ([a, b].some((x) => x.result || x.games?.some(Boolean))) throw Error('请先清除相关台次的成绩')
        const [u, v] = which.split('')
        ;[a[u], b[v]] = [b[v], a[u]]
        for (const x of [a, b]) {
          if (x.games) x.lineups = { [x.a]: [...by[x.a].line], [x.b]: [...by[x.b].line] }
          if (
            g.rounds
              .slice(0, -1)
              .some((r) => r.some((y) => [y.a, y.b].includes(x.a) && [y.a, y.b].includes(x.b)))
          )
            throw Error('已有历史交手')
          if (g.avoid === 'hard' && by[x.a].team && by[x.a].team === by[x.b].team)
            throw Error('强制同队回避')
          if (g.bans.some((z) => z.includes(x.a) && z.includes(x.b))) throw Error('禁止配对')
        }
      }, '已完成交换')
    )
      close()
  }
  return (
    <Popup
      title={'第 ' + (i + 1) + ' 台 · ' + (by[m.a]?.name || '空位') + ' / ' + (by[m.b]?.name || '空位')}
      close={close}
    >
      <article>
        <h3>{label(g, m.result)}</h3>
        {!lock && m.a && m.b && !m.games && (
          <div className="line">
            {[...resultCodes, ''].map((s) => (
              <button
                key={s}
                onClick={() => {
                  if (edit((g) => record(g, ri, i, s))) close()
                }}
              >
                {s ? label(g, s) : '清空'}
              </button>
            ))}
          </div>
        )}
        {!lock && rr.length > 1 && (
          <>
            <h3>手动调整</h3>
            <Select
              value={target}
              onChange={set}
              options={{
                '': '选择要交换的台次',
                ...Object.fromEntries(
                  rr.flatMap((p, j) =>
                    i === j
                      ? []
                      : [
                          [
                            j,
                            '第 ' +
                              (j + 1) +
                              ' 台 · ' +
                              (by[p.a]?.name || '空位') +
                              ' / ' +
                              (by[p.b]?.name || '空位'),
                          ],
                        ],
                  ),
                ),
              }}
            />
            {target !== '' && (
              <div className="line rule">
                <button onClick={() => swap(+target, 'desk')}>交换台号</button>
                {g.format === 'swiss' &&
                  ['aa', 'bb', 'ab', 'ba'].map((k) => (
                    <button key={k} onClick={() => swap(+target, k)}>
                      {k[0] === 'a' ? '先' : '后'} ↔ {k[1] === 'a' ? '先' : '后'}
                    </button>
                  ))}
              </div>
            )}
          </>
        )}
        {lock && <p>此轮已锁定。</p>}
      </article>
    </Popup>
  )
}
function RoundOptions() {
  const { g, last, edit, show, close, flash, go } = useDesk(),
    [a, setA] = useState(''),
    [b, setB] = useState('')
  const opts = Object.fromEntries(active(g).map((p) => [p.no, num(p.no) + ' ' + p.name]))
  function run(fn, msg) {
    if (edit(fn, msg)) close()
  }
  function end() {
    if (!g.rounds.every(complete)) return flash('存在未登分台次')
    if (g.format === 'ko' && (!g.rounds.at(-1).every(winner) || g.rounds.length < maxRounds(g)))
      return flash('请先完成决赛')
    if (confirm('结束并锁定比赛？')) {
      run((g) => (g.closed = true))
      go(4)
    }
  }
  return (
    <Popup title="编排与轮次操作" close={close}>
      <article>
        <button onClick={() => show('rule')}>
          <Settings2 />
          比赛规则与先后手
        </button>
        {!g.closed && g.format === 'swiss' && (
          <>
            <h3>指定或禁止配对</h3>
            <p>指定的先后手仅在下次生成或重排时生效，禁止配对持续到手动移除。</p>
            <div className="line">
              <Select options={{ '': '先手', ...opts }} value={a} onChange={setA} />
              <Select options={{ '': '后手', 0: '指定轮空', ...opts }} value={b} onChange={setB} />
            </div>
            <div className="line rule">
              {['fixed', 'bans'].map((k) => (
                <button
                  key={k}
                  disabled={!a || b === '' || a === b || (k === 'bans' && b === '0')}
                  onClick={() => edit((g) => g[k].push([+a, +b || null]))}
                >
                  {k === 'fixed' ? '指定' : '禁止'}配对
                </button>
              ))}
            </div>
            {['fixed', 'bans'].map((k) =>
              g[k].map(([l, r], i) => (
                <div className="line" key={k + i}>
                  {k === 'fixed' ? '指定' : '禁止'} · {opts[l] || l} / {r ? opts[r] || r : '轮空'}
                  <Icon icon={X} title="移除" onClick={() => edit((g) => g[k].splice(i, 1))} />
                </div>
              )),
            )}
          </>
        )}
        {last >= 0 && !g.closed && (
          <>
            <h3>第 {last + 1} 轮 · 末轮</h3>
            <div className="line">
              <button
                onClick={() =>
                  confirm('重新生成末轮？本轮已录入的成绩将被清空。') &&
                  run((g) => {
                    g.rounds.pop()
                    g.rounds.push(createRound(g))
                    g.fixed = []
                  }, '重排完成')
                }
              >
                <RefreshCw />
                重新编排
              </button>
              <button
                className="danger"
                onClick={() =>
                  confirm('删除末轮和该轮全部成绩？') && run((g) => g.rounds.pop(), '已删除末轮')
                }
              >
                <Trash2 />
                删除末轮
              </button>
              <button onClick={end}>
                <Lock />
                结束比赛
              </button>
            </div>
          </>
        )}
      </article>
    </Popup>
  )
}
function Card({ id }) {
  const { g, close } = useDesk(),
    p = standings(g).find((x) => x.no === id),
    by = names(g)
  return (
    <Popup title={num(p.no) + '　' + p.name + ' · 个人成绩'} close={close}>
      <article>
        <p>
          {p.team}　积分 {p.points}　对手分 {p.opp}　累进分 {p.prog}
          {g.format === 'swiss' && (
            <>
              　上调 {p.up} 次　下调 {p.down} 次
            </>
          )}
        </p>
        <Table
          head={['轮次', '先后', '对手', '结果', '得分', ...(g.format === 'swiss' ? ['上下调'] : [])]}
          rows={p.h.map((h) => [
            h.i + 1,
            g.sides[h.side],
            by[h.other]?.name || '轮空',
            label(g, h.side ? invert(h.r) : h.r),
            h.points,
            ...(g.format === 'swiss' ? [['—', '上调', '下调'][h.move]] : []),
          ])}
        />
      </article>
    </Popup>
  )
}
function Ranking() {
  const { g, ev, show } = useDesk(),
    [team, set] = useState(false),
    [round, till] = useState(''),
    [category, cat] = useState('')
  const stats = standings(g, round ? g.rounds.slice(0, +round) : g.rounds)
  const keys = [...new Set([g.method, ...g.breaks, 'points', 'opp', 'prog', 'wins', 'total'])].filter(
    (k) => k !== 'number',
  )
  const groups = Object.fromEntries(
    g.players
      .flatMap((x) => [x.team, x.sex])
      .filter(Boolean)
      .map((s) => [s, s]),
  )
  const data = category ? stats.filter((x) => x.team === category || x.sex === category) : stats
  const head = team
    ? ['名次', '团队', '入选队员', '团体成绩']
    : ['名次', '编号', '姓名 / 队名', '单位', ...keys.map((k) => ties[k])]
  const rows = team
    ? teamRanks(g, stats).map((t) => [t.rank, t.name, t.chosen.map((x) => x.name).join('、'), t.total])
    : data.map((p, i) => [
        !p.rank ? '—' : category ? data.findIndex((x) => x.rank === p.rank) + 1 : p.rank,
        num(p.no),
        p.name,
        p.team,
        ...keys.map((k) => fmt(p[k])),
      ])
  return (
    <section className="panel">
      <div className="bar">
        <h2>{g.closed ? '最终排名' : '即时排名'}</h2>
        {g.mode === 'sum' && (
          <button className={team ? 'soft' : ''} onClick={() => set(!team)}>
            {team ? '个人排名' : '团体排名'}
          </button>
        )}
        <Select
          value={round}
          onChange={till}
          options={{
            '': '全部已登分',
            ...Object.fromEntries(g.rounds.map((_, i) => [i + 1, '截至第 ' + (i + 1) + ' 轮'])),
          }}
        />
        {!team && <Select value={category} onChange={cat} options={{ '': '全部成员', ...groups }} />}
        <span className="grow" />
        <button onClick={() => csv(g.name + '排名', [head, ...rows])}>
          <FileDown />
          导出排名
        </button>
        <button onClick={() => window.print()}>
          <Printer />
          打印
        </button>
      </div>
      <h2 className="print">
        {ev.name} · {g.name} {team ? '团体' : ''}排名
      </h2>
      <p className="meta">
        排名依据　
        {team
          ? { rank: '名次之和', points: '积分之和', total: '总得分之和' }[g.teamWay]
          : [g.method, ...g.breaks].map((k) => ties[k]).join(' → ')}
      </p>
      <Table
        head={head}
        rows={rows.map((r, i) =>
          r.map((v, j) =>
            j === 0 ? (
              <b className={v <= 3 ? 'medal' : ''}>{v}</b>
            ) : j === 2 && !team ? (
              <button className="plain" onClick={() => show('card', { id: data[i].no })}>
                {v}
              </button>
            ) : j === 4 ? (
              <b className="result">{v}</b>
            ) : (
              v
            ),
          ),
        )}
      />
      {!rows.length && <div className="empty">暂无排名数据</div>}
    </section>
  )
}
function Reports() {
  const { g, ev } = useDesk(),
    [kind, set] = useState('match'),
    [index, at] = useState(Math.max(0, g.rounds.length - 1))
  const by = names(g),
    stats = standings(g),
    rr = g.rounds[index] || []
  const kinds = {
    match: '对阵表',
    rank: '名次表',
    roster: '参赛名单',
    all: '总成绩表',
    elo: '等级分计算表',
    slip: '对局记分卡',
    table: '桌号卡',
    cert: '荣誉证书',
    ...(g.mode === 'sum' ? { team: '团体成绩' } : {}),
    ...(g.format === 'ko' ? { tree: '淘汰赛程' } : {}),
  }
  const isRound = ['match', 'slip', 'table'].includes(kind)
  const title =
    ev.name + ' · ' + g.name + ' ' + (isRound ? '第 ' + (index + 1) + ' 轮 ' : '') + kinds[kind]
  const columns = {
    rank: ['名次', '编号', '姓名', '单位', '积分', '对手分', '累进分', '胜局', '总得分'],
    match: ['台号', g.sides[0] + '方', '单位', g.sides[1] + '方', '单位', '结果'],
    all: ['编号', '姓名', ...g.rounds.map((_, i) => '第' + (i + 1) + '轮'), '积分', '排名'],
    team: ['名次', '队名', '成员', '总成绩'],
  }
  let head = columns[kind],
    rows
  if (kind === 'roster') {
    const [h, ...rs] = roster(g)
    head = ['编号', ...h]
    rows = rs.map((r, i) => [g.players.slice().sort((a, b) => a.no - b.no)[i].no, ...r])
  }
  if (kind === 'elo') {
    head = ['编号', '姓名', '原等级分', '有效局数', '实得分', '期望分', 'K', '变动', '新等级分']
    rows = stats
      .filter((p) => p.rating > 0)
      .map((p) => [
        p.no,
        p.name,
        p.rating,
        p.rated,
        p.actual,
        fmt(p.expected),
        p.k ?? g.kFactor,
        fmt(p.delta),
        fmt(p.newRating),
      ])
  }
  if (kind === 'rank')
    rows = stats.map((p) => [
      p.rank || '—',
      p.no,
      p.name,
      p.team,
      p.points,
      p.opp,
      p.prog,
      p.wins,
      p.total,
    ])
  if (kind === 'all')
    rows = stats.map((p) => [
      p.no,
      p.name,
      ...g.rounds.map((_, i) => {
        const h = p.h.find((x) => x.i === i)
        return h ? (h.other ? g.sides[h.side] + h.other : '轮空') + ' / ' + h.points : '—'
      }),
      p.points,
      p.rank,
    ])
  if (kind === 'team')
    rows = teamRanks(g, stats).map((x) => [
      x.rank,
      x.name,
      x.chosen.map((p) => p.name).join('、'),
      x.total,
    ])
  if (kind === 'match')
    rows = rr.map((m, i) => [
      i + 1,
      by[m.a]?.name || '空位',
      by[m.a]?.team,
      by[m.b]?.name || '空位',
      by[m.b]?.team,
      label(g, m.result),
    ])
  return (
    <section className="panel">
      <div className="bar">
        <Select value={kind} options={kinds} onChange={set} />
        {isRound && (
          <Select
            value={index}
            options={Object.fromEntries(g.rounds.map((_, i) => [i, '第 ' + (i + 1) + ' 轮']))}
            onChange={(v) => at(+v)}
          />
        )}
        <span className="grow" />
        {rows && (
          <button onClick={() => csv(title, [head, ...rows])}>
            <FileDown />
            导出 CSV
          </button>
        )}
        <button className="primary" onClick={() => window.print()}>
          <Printer />
          打印 / PDF
        </button>
      </div>
      <div className="report">
        <h2>{title}</h2>
        <p>
          {ev.date}　{ev.place}
        </p>
        {rows ? (
          <Table head={head} rows={rows} />
        ) : kind === 'tree' ? (
          <div className="tree">
            {g.rounds.map((r, i) => (
              <div key={i}>
                <b>第 {i + 1} 轮</b>
                {r.map((m, j) => (
                  <article key={j}>
                    {m.bronze ? '季军赛' : ''}
                    {[m.a, m.b].map((n, k) => (
                      <p key={k}>
                        {by[n]?.name || '轮空'} {winner(m) === n && n ? ' ✓' : ''}
                      </p>
                    ))}
                  </article>
                ))}
              </div>
            ))}
          </div>
        ) : kind === 'cert' ? (
          stats
            .filter((p) => p.rank <= 3)
            .map((p) => (
              <div className="cert" key={p.no}>
                <Trophy />
                <h1>荣誉证书</h1>
                <h2>{p.name}</h2>
                <p>
                  在 {ev.name} {g.name} 比赛中荣获
                </p>
                <h1>第 {p.rank} 名</h1>
                {ev.date}
              </div>
            ))
        ) : (
          <div className="grid">
            {rr.map((m, i) => (
              <section className="slip" key={i}>
                {g.name} · 第 {index + 1} 轮<h2>第 {i + 1} 台</h2>
                {kind === 'slip' && (
                  <>
                    <p>
                      {by[m.a]?.name}　VS　{by[m.b]?.name || '轮空'}
                    </p>
                    <p>结果 __________　裁判 __________</p>
                  </>
                )}
              </section>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
function Data() {
  const { d, account, change, backup, go, flash } = useDesk()
  async function load(file) {
    if (!file) return
    try {
      const x = validate(JSON.parse(await file.text()))
      if (confirm('将备份中的赛事作为副本加入当前工作区？')) {
        if (
          change((d) => {
            removePlaceholder(d)
            d.ei = d.events.length + x.ei
            d.gi = x.gi
            d.events.push(...x.events)
            d.templates.push(...x.templates)
          }, '导入成功')
        )
          go(0)
      }
    } catch {
      flash('请选择有效的司南围棋编排 JSON 备份')
    }
  }
  return (
    <section className="panel prose">
      <h2>{account?.cloud ? '云端赛事数据' : '本地赛事数据'}</h2>
      <p>
        已保存 {isEmptyWorkspace(d) ? 0 : d.events.length} 场赛事。
        {account?.cloud
          ? '修改会自动同步到当前账号。请在换设备前确认已保存，并定期下载备份。'
          : '数据保存在当前浏览器中。清理浏览器数据、移动网页文件或更换浏览器之前，请先下载备份。'}
      </p>
      <button className="primary" onClick={backup}>
        <ArrowDownToLine />
        下载全部赛事备份
      </button>
      <h3>恢复 JSON 备份</h3>
      <p>导入时保留当前赛事，备份中的赛事作为副本加入。</p>
      <input type="file" accept=".json" onChange={(e) => load(e.target.files[0])} />
      <JetImport />
    </section>
  )
}
function Guide() {
  return (
    <section className="panel prose">
      <h2>围棋编排指南</h2>
      <h3>1　建赛与编号</h3>
      <p>
        从「赛事管理」新建赛事，选择项目、赛制、轮数及计分规则。同一赛事可以添加多个组别。参赛名单支持逐人录入和从
        Excel 复制粘贴。定台制以队为单位录入，队员按台号顺序填写。对抗赛请填写单位，各单位人数须相等。
      </p>
      <h3>2　生成对阵与登分</h3>
      <p>
        完成抽签编号后，在「对阵编排」生成首轮。点击胜、和、负登记结果，重复点击撤销。台次操作可登记弃权和交换座位。快速登分支持
        F3 到
        F8，录入后请确认保存。末轮登分完成后方可编排下一轮。已锁定的历史轮次如需更正，请先备份并从末轮开始撤销。
      </p>
      <h3>3　配对与排名</h3>
      <p>
        积分赛按积分分组，优先在同分段内配对。对手不足时可调整优先原则、同队回避和禁止配对。重排会清空末轮成绩。组别设置允许调整破同分优先级，未分出的同分名次并列。即时排名随登分更新，点击姓名可看逐轮对手和个人得分。
      </p>
      <h3>4　归档</h3>
      <p>
        结束比赛会锁定成绩，可点击继续比赛解锁。报表中心支持打印和 CSV，数据页可恢复本系统 JSON
        备份。请定期保存独立备份。
      </p>
      <p>
        司南围棋编排支持本机使用。样例回放范围见源码中的 research 与
        tests，复杂积分赛分组与原软件可能不同，正式使用前请用比赛规程复核。
      </p>
    </section>
  )
}

function ReplayReport({ item, close }) {
  const { group, roundRules, recordedMoves } = item
  const moves = React.useMemo(() => auditMoves(group, recordedMoves), [group, recordedMoves])
  const moveCount = moves.reduce((s, m) => s + m.known, 0)
  const correctMoves = moves.reduce((s, m) => s + m.correct, 0)
  const [method, setMethod] = useState('')
  const [comparison, compare] = useState(null)
  const methods = {
    near: '邻近',
    half: '拦腰',
    ends: '首尾',
    floatHalf: '拦腰（试验）',
    random: '随机',
    level: '段级位',
  }
  const rows = React.useMemo(() => replay(group, roundRules, method), [group, roundRules, method])
  const comparable = rows.filter((r) => r.exact !== undefined)
  const total = (field) => comparable.reduce((sum, row) => sum + row[field], 0)
  const differences = comparable.flatMap((r) =>
    r.differences.map((d) => [r.round, d.desk, d.expected, d.actual, d.reason, d.pairedDesk || '—']),
  )
  return (
    <Popup title={'逐轮核对 · ' + group.name} wide close={close}>
      <article>
        <p>按原文件中每轮的参赛名单和此前成绩重新编排。仅核对对阵，不修改原文件或导入设置。</p>
        {group.format === 'swiss' && (
          <>
            <Field label="第二轮起配对">
              <Select options={replayMethods} value={method} onChange={setMethod} />
            </Field>
            <p>
              旧版轮次参数含义可能不同。先后手一栏以原对手为前提，排除轮空。手动调台和特殊回避规则可能造成差异。
            </p>
            {group.rounds.length > 1 && (
              <button
                type="button"
                onClick={() => compare(comparison ? null : compareMethods(group, roundRules))}
              >
                {comparison ? '收起方式对比' : '对比全部配对方式'}
              </button>
            )}
            {comparison && (
              <Table
                head={['第二轮起配对', '已核对轮次', '同台同向', '对手相同', '首次差异或错误']}
                rows={comparison.map((c) => [
                  <button
                    type="button"
                    aria-pressed={method === c.method}
                    onClick={() => setMethod(c.method)}
                  >
                    {c.label}
                  </button>,
                  c.rounds + '/' + group.rounds.length,
                  c.desks ? c.exact + '/' + c.desks : '—',
                  c.desks ? c.opponents + '/' + c.desks : '—',
                  c.first
                    ? '第 ' + c.first + ' 轮'
                    : c.rounds === group.rounds.length
                      ? '无'
                      : '未核对完',
                ])}
              />
            )}
          </>
        )}
        {method === 'floatHalf' && (
          <p>试验方式按样例推断，沿用文件每轮的先后手设置。核对结果仅适用于当前文件。</p>
        )}
        <p>
          已核对 {comparable.length} 轮，共 {total('desks')} 台。
          <strong>同台同向 {total('exact')} 台</strong>，对手相同 {total('opponents')} 台（含同台同向）。
        </p>
        {comparable.length < group.rounds.length && (
          <p>
            有 {group.rounds.length - comparable.length} 轮因前轮成绩未齐或无法重新编排，未计入合计。
          </p>
        )}
        <Table
          head={['轮', '方式', '台数', '同台同向', '对手相同', '先后手', '首个差异']}
          rows={rows.map((r) => [
            r.round,
            methods[r.method] || formats[r.method],
            r.desks,
            r.exact ?? '—',
            r.opponents ?? '—',
            r.known ? r.correct + '/' + r.known : '—',
            r.mismatch || '无',
          ])}
        />
        {moveCount > 0 && (
          <details>
            <summary>
              原表上下调核对（{correctMoves}/{moveCount} 人次一致）
            </summary>
            <p>
              根据原文件的对手和赛前积分重算，轮空按未调计算。只比较文件中有标记的人次，含未登分的对阵。切换配对方式不会改变这张表。
            </p>
            <Table
              head={['轮', '重算上调', '重算下调', '未调', '标记一致']}
              rows={moves.map((m, i) => [
                i + 1,
                m.up,
                m.down,
                m.known - m.up - m.down,
                m.known ? m.correct + '/' + m.known : '—',
              ])}
            />
          </details>
        )}
        {differences.length > 0 && (
          <details>
            <summary>查看全部差异（{differences.length} 台）</summary>
            <Table
              head={['轮', '原台号', '原对阵', '网页同台对阵', '差异', '原对阵在网页的台号']}
              rows={differences}
            />
          </details>
        )}
        <footer>
          <button onClick={close}>关闭核对</button>
        </footer>
      </article>
    </Popup>
  )
}

function JetImport() {
  const { change, go, flash } = useDesk(),
    [items, preview] = useState([]),
    [report, inspect] = useState(null),
    [name, title] = useState('')
  async function open(f) {
    if (!f) return
    preview([])
    try {
      if (f.size > 64 * 1024 * 1024) throw Error('文件超过 64 MB')
      const rows = readJet(new Uint8Array(await f.arrayBuffer()))
      if (!rows.length) throw Error('未找到可读组别')
      rows.forEach((x) => (x.selected = !x.reason))
      title(f.name.replace(/\.ysbs$/i, ''))
      preview(rows)
    } catch (e) {
      flash('未能读取赛事文件。' + e.message)
    }
  }
  function add() {
    const groups = items
      .filter((x) => x.selected)
      .map((x) => (x.reason ? newGroup({ name: x.group.name, players: x.group.players }) : x.group))
    if (!groups.length) return flash('请选择要导入的组别')
    if (
      change((d) => {
        removePlaceholder(d)
        d.events.push({ name: name || '导入赛事', date: '', place: '', groups })
        d.ei = d.events.length - 1
        d.gi = 0
      }, '已作为独立赛事导入，请检查规则')
    )
      go(0)
  }
  return (
    <>
      {report && <ReplayReport item={report} close={() => inspect(null)} />}
      <h3>导入云蛇 .ysbs 文件</h3>
      <p>
        只读解析兼容的 Jet 4 文件，最多 64
        MB。原文件在本机解析，登录后导入的赛事将同步到云端。建议先核对分值、退赛状态、回避和破同分规则，再进行编排。
      </p>
      <input type="file" accept=".ysbs,.mdb" onChange={(e) => open(e.target.files[0])} />
      {items.length > 0 && (
        <>
          <p>选择要导入的组别。标为“仅名单”的组别将使用默认规则，不带入历史成绩。</p>
          <Table
            head={['选择', '组别', '人数 / 队数', '导入范围', '算法核对']}
            rows={items.map(({ group: g, reason, selected }, i) => [
              <input
                type="checkbox"
                checked={selected}
                onChange={() =>
                  preview(items.map((v, j) => (i === j ? { ...v, selected: !v.selected } : v)))
                }
              />,
              g.name,
              g.players.length,
              reason ? '仅名单 · ' + reason : '名单及 ' + g.rounds.length + ' 轮对阵与成绩',
              reason || !g.rounds.length ? (
                '—'
              ) : (
                <button onClick={() => inspect(items[i])}>逐轮核对</button>
              ),
            ])}
          />
          <button className="primary" onClick={add}>
            导入选中组别
          </button>
        </>
      )}
    </>
  )
}
