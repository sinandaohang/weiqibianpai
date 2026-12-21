import { flushSync } from 'react-dom'
import award from './award.js'
import teamAward from './teamAward.js'
import React, { useMemo, useState, useEffect, useRef } from 'react'
import QRCode from 'qrcode-terminal/vendor/QRCode/index.js'
import { FileDown, Printer } from 'lucide-react'
import { saveFile, csv } from './data.js'
import { leaves, paginate, read, reportData, matchReport } from './reports.js'
import baseForms from './layouts.json'
import traditional from './traditional.json'
import documents from './documents.json'
// The two fixed-board rating templates in 3.992 have identical bytes.
export const forms = { ...baseForms, '等级分计算表(定台)': baseForms['等级分计算表(定台)WQ'] }
const layouts = {
  ...forms,
  ...traditional,
  总成绩表: forms.空成绩表,
  循环赛成绩表: forms.循环赛空成绩表,
}
const friendly = {
  OrCode: '赛事成绩二维码',
  OrCodeImg: '赛事成绩二维码（图片）',
  '对阵图(坚排)': '对阵图(竖排)',
  台数编排表1: '台数编排表（套印）',
  '对局计分卡(扑克)fs': '对局计分卡(扑克)逐副',
}
const groups = {
  编排与对阵: ['台数编排表', '编排数据表', '台次例表', '对阵图(横排)', '对阵图(坚排)'],
  成绩与名次: [
    '总成绩表',
    '名次表',
    '名次表横',
    '积分卡',
    '对局得分表',
    '等级分计算表',
    '等级分计算表WQ',
    '综合统计表',
    '空成绩表',
    '循环赛成绩表',
    '循环赛空成绩表',
  ],
  名单与证卡: [
    '名单列表',
    '名单卡',
    '对局计分卡',
    '对局计分卡(双局)',
    '桌号卡',
    '荣誉证书',
    '段级位证书',
    '工作证',
    'OrCode',
    'OrCodeImg',
  ],
  团队与多组: Object.keys(forms).filter((k) => /团队|多组/.test(k)),
  定台: Object.keys(forms).filter((k) => k.includes('定台')),
  扑克: Object.keys(forms).filter((k) => k.includes('扑克')),
  其他编排表: ['台数编排表循环赛', '台数编排表1'],
  赛事文书: Object.keys(documents),
  繁体: Object.keys(traditional),
}
export const catalog = groups
const cm = (n) => n + 'cm'
const box = (x, y, w, h) => ({
  position: 'absolute',
  left: cm(x),
  top: cm(y),
  width: cm(w),
  height: cm(h),
})
const precision = (x) => (typeof x === 'number' ? +x.toFixed(3) : x)
const fontStack = (f) => '"' + f + '", "SimSun","Songti SC","Noto Serif CJK SC",serif'
function Text({ x = 0, y = 0, w, h, font, style = {}, align = 'MiddleCenter', wrap, text }) {
  if (text == null || text === '') return null
  const str = String(precision(text)).replace(/\n+$/, '')
  const [family, size, bold] = font
  const measure = (s) => Array.from(s).reduce((v, c) => v + (c.charCodeAt(0) > 255 ? 1 : 0.55), 0)
  const limit = (Math.max(0.01, w - 0.06) * 72) / 2.54
  const lines = str.split('\n').map(measure)
  let pts = Math.min(size, (h * 72) / 2.54 / (1.13 * lines.length))
  if (wrap) {
    while (
      pts > 4 &&
      lines.reduce((s, len) => s + Math.max(1, Math.ceil((len * pts) / limit)), 0) * pts * 1.14 >
        (h * 72) / 2.54
    )
      pts -= 0.25
  } else pts = Math.min(pts, limit / Math.max(1, ...lines))
  const ha = align.endsWith('Right') ? 'right' : align.endsWith('Left') ? 'left' : 'center'
  return (
    <div
      style={{
        ...box(x, y, w, h),
        ...style,
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: align.startsWith('Top')
          ? 'flex-start'
          : align.startsWith('Bottom')
            ? 'flex-end'
            : 'center',
        textAlign: ha,
        whiteSpace: wrap ? 'pre-wrap' : 'pre',
        overflowWrap: 'anywhere',
        fontFamily: fontStack(family),
        fontWeight: bold ? 700 : 400,
        fontSize: Math.max(2, pts) + 'pt',
        lineHeight: 1.13,
      }}
    >
      {str}
    </div>
  )
}
function codePath(url) {
  try {
    const u = new URL(url)
    if (!['https:', 'http:'].includes(u.protocol) || u.href.length > 1000) return
    const qr = new QRCode(-1, 1)
    qr.addData(u.href)
    qr.make()
    return {
      dim: qr.getModuleCount() + 8,
      d: qr.modules
        .map((row, y) =>
          row.map((dot, x) => (dot ? 'M' + (4 + x) + ' ' + (4 + y) + 'h1v1h-1z' : '')).join(''),
        )
        .join(''),
    }
  } catch {
    return
  }
}
function Diagram({ rounds, g, vertical }) {
  const by = Object.fromEntries(g.players.map((x) => [x.no, x.name]))
  const n = Math.max(1, rounds.length),
    m = Math.max(1, ...rounds.map((x) => x.length))
  const W = vertical ? m * 160 : n * 175,
    H = vertical ? n * 108 : m * 92 + 28
  const pos = (i, j) =>
    vertical
      ? [((j + 0.5) * W) / rounds[i].length, i * 108 + 52]
      : [i * 175 + 85, 28 + ((j + 0.5) * (H - 28)) / rounds[i].length]
  return (
    <svg viewBox={'0 0 ' + W + ' ' + H} width="100%" height="100%" fontSize="12" textAnchor="middle">
      {rounds.map((rr, i) =>
        rr.map((game, j) => {
          const [x, y] = pos(i, j),
            prev = rounds[i - 1]
          return (
            <g key={i + '-' + j}>
              {g.format === 'ko' &&
                prev &&
                [game.a, game.b].map((id, k) => {
                  const from = prev.findIndex((p) => id && (p.a === id || p.b === id))
                  if (from < 0) return null
                  const [a, b] = pos(i - 1, from)
                  return (
                    <path
                      key={k}
                      d={
                        vertical
                          ? 'M' + a + ' ' + (b + 30) + 'V' + (y - 51) + 'H' + x + 'V' + (y - 30)
                          : 'M' +
                            (a + 68) +
                            ' ' +
                            b +
                            'H' +
                            (x - 87) +
                            'V' +
                            (y + 14 * (k ? 1 : -1)) +
                            'H' +
                            (x - 68)
                      }
                      stroke="black"
                      fill="none"
                    />
                  )
                })}
              <text x={x} y={y - 34}>
                第{i + 1}轮 · {j + 1}台
              </text>
              <rect x={x - 68} y={y - 29} width="136" height="58" fill="white" stroke="black" />
              <line x1={x - 68} y1={y} x2={x + 68} y2={y} stroke="black" />
              {[game.a, game.b].map((id, k) => (
                <text key={k} x={x} y={y + (k ? 19 : -10)}>
                  {g.sides[k]} {by[id] || '轮空'}{' '}
                  {game.result === (k ? 'B' : 'A') ? '胜' : game.result === 'D' ? '和' : ''}
                </text>
              ))}
            </g>
          )
        }),
      )}
    </svg>
  )
}
function formatText(t, ctx) {
  return (t || '').replaceAll('[#[*]#]', '').replace(/\[#(.*?)(?:#\]|\])/g, (_, token) => {
    const [key, fmt] = token.replace(/#$/, '').split(':')
    let v = read(ctx, key)
    if (ctx.最高分 && key.startsWith('Sum(得分)+'))
      v = ctx['Sum(得分)'] + (ctx['Sum(累分)'] || 0) / (ctx.最高分 / 2)
    if (typeof v === 'number' && fmt === '0.00') return v.toFixed(2)
    return precision(v)
  })
}
function Controls({ s, ctx, x = 0, y = 0, w, h = s?.h, font, cols = [], group = [] }) {
  if (!s || !h) return null
  return s.items.map((c, i) => {
    let [dx, dy, cw, ch] = c.rect
    const start = cols.find((k) => k.name === c.start),
      end = cols.find((k) => k.name === c.end)
    if (start) dx = start.x
    if (end) {
      if (!start) dx = end.x
      cw = end.x + end.width - dx
    }
    if (c.center) dx = (w - cw) / 2
    if (c.dock === 'Right') dx = w - cw
    if (c.dock === 'Left') dx = 0
    if (c.dock === 'Fill') {
      dx = dy = 0
      cw = w
      ch = h
    }
    if (c.type === 'Line') {
      const len = cw || (!ch ? w - dx : 0)
      return (
        <svg key={i} style={{ ...box(x + dx, y + dy, len || 0.01, ch || 0.01), overflow: 'visible' }}>
          <line
            x2={len ? '100%' : 0}
            y2={ch ? '100%' : 0}
            stroke="black"
            strokeWidth={c.pen || 1}
            strokeDasharray={c.dash ? '4 2' : undefined}
          />
        </svg>
      )
    }
    cw = cw || w - dx
    ch = ch || h - dy
    if (cw <= 0 || ch <= 0) return null
    const at = box(x + dx, y + dy, cw, ch)
    if (c.type === 'Shape')
      return <div key={i} style={{ ...at, border: (c.pen || 1) + 'px solid black' }} />
    if (c.type === 'Picture' && c.field === 'img')
      return (
        <div key={i} style={at}>
          <Diagram rounds={ctx._rounds} g={ctx._g} vertical={ctx._vertical} />
        </div>
      )
    if (c.type === 'Barcode' || (c.type === 'Picture' && ctx._poster)) {
      const code = ctx._qr
      return code ? (
        <svg key={i} style={at} viewBox={'0 0 ' + code.dim + ' ' + code.dim} shapeRendering="crispEdges">
          <path d={code.d} />
        </svg>
      ) : null
    }
    if (c.type === 'Picture') {
      const photo = c.field && ctx._pictures.get(ctx.Name || ctx.姓名)
      return photo ? <img key={i} src={photo} alt="" style={{ ...at, objectFit: 'contain' }} /> : null
    }
    if (c.text?.includes('照片') && ctx._pictures.has(ctx.Name || ctx.姓名)) return null
    let text =
      c.type === 'SystemVar'
        ? ctx._serial
        : c.param
          ? read(ctx, c.param)
          : c.field
            ? read(ctx, c.field)
            : formatText(c.text, ctx)
    if (c.type === 'Summary') text = group.reduce((sum, r) => sum + (Number(read(r, c.field)) || 0), 0)
    return (
      <Text
        key={i}
        x={x + dx}
        y={y + dy}
        w={cw}
        h={ch}
        font={c.font || s.font || font}
        text={text}
        wrap={c.wrap}
        align={c.align || 'MiddleLeft'}
        style={c.lines?.includes('DrawLeft') ? { borderLeft: '1px solid' } : {}}
      />
    )
  })
}
function geometry(columns, w) {
  const flat = leaves(columns)
  if (!flat.length) return []
  const scale = w / flat.reduce((s, c) => s + c.w, 0)
  let x = 0
  return flat.map((c) => {
    const cell = { ...c, x, width: c.w * scale }
    x += cell.width
    return cell
  })
}
const depth = (cols) => 1 + Math.max(0, ...cols.map((c) => (c.children ? depth(c.children) : 0)))
function Header({ columns, h, w, font, y, ctx }) {
  if (!h || !columns.length) return null
  const dh = h / depth(columns),
    scale = w / leaves(columns).reduce((s, c) => s + c.w, 0)
  let x = 0
  const draw = (c, level, key) => {
    const left = x,
      cw = leaves([c]).reduce((s, c) => s + c.w * scale, 0)
    const ch = c.children ? dh : h - dh * level
    if (!c.children) x += cw
    return (
      <React.Fragment key={key}>
        <div
          style={{
            ...box(left, y + dh * level, cw, ch),
            borderBottom: '1px solid',
            borderRight: '1px solid',
          }}
        >
          <Text
            text={formatText(c.label, ctx)}
            font={c.font || font}
            align={c.align}
            wrap={c.wrap}
            w={cw}
            h={ch}
          />
        </div>
        {c.children?.map((child, j) => draw(child, level + 1, j))}
      </React.Fragment>
    )
  }
  return columns.map((c, j) => draw(c, 0, j))
}
function GridBlock({ item, layout: l, ctx }) {
  const { x, y, width: w, batch, offset, block, hasTail } = item
  const cols = geometry(l.columns, w),
    rh = l.body.h,
    hh = l.head.h,
    gh = l.GroupHeader?.h || 0,
    bh = batch.length * rh
  const data = { ...ctx, ...batch[0] },
    font = l.font
  const args = { ctx: data, w, font, cols, group: block }
  const bottom = gh + hh + bh
  return (
    <div className="report-body-block" style={box(x, y, w, item.bodyHeight)}>
      <Controls s={l.GroupHeader} {...args} />
      {cols.length > 0 && bh + hh > 0 && (
        <div
          style={{ ...box(0, gh, w, bh + hh), outline: l.border ? l.border + 'px solid black' : 'none' }}
        >
          <Header columns={l.columns} h={hh} w={w} font={l.head.font || font} y={0} ctx={data} />
          {rh > 0 &&
            cols.map((c, j) => {
              let until = 0
              return batch.map((r, i) => {
                if (i < until) return null
                until = i + 1
                if (l.merge.includes(c.name)) {
                  while (
                    until < batch.length &&
                    batch[until]._block === r._block &&
                    read(batch[until], c.field) === read(r, c.field)
                  )
                    until++
                }
                const height = (until - i) * rh,
                  style = c.cell || {}
                return (
                  <div
                    key={j + '-' + i}
                    style={{
                      ...box(c.x, hh + rh * i, c.width, height),
                      borderRight: l.col ? l.col + 'px solid' : 0,
                      borderBottom: l.row ? l.row + 'px solid' : 0,
                    }}
                  >
                    {c.items?.length ? (
                      <Controls
                        s={{ items: c.items }}
                        h={height}
                        w={c.width}
                        ctx={{ ...ctx, ...r, _serial: offset + i + 1 }}
                        font={style.font || font}
                      />
                    ) : (
                      <Text
                        w={c.width}
                        h={height}
                        font={style.font || l.body.font || font}
                        text={read(r, c.field || c.name)}
                        align={style.align}
                        wrap={style.wrap}
                      />
                    )}
                  </div>
                )
              })
            })}
        </div>
      )}
      <Controls s={l.GroupFooter} {...args} y={bottom} />
      {hasTail && <Controls s={l.ReportFooter} {...args} y={item.bodyHeight} />}
      {l.signoff && (hasTail || l.signoff.certificate) && (
        <Signoff layout={l} bodyEnd={l.signoff.bodyEnd ?? item.bodyHeight} />
      )}
    </div>
  )
}
function GradeGuides() {
  return (
    <div className="grade-guides" aria-hidden="true">
      <div style={{ ...box(2.40771, 3.19604, 3.01625, 3.81), border: '1px dashed' }}>照片</div>
      {['姓名', '性别', '出生年月', '证件号', '单位', '证书编号'].map((name, i) => (
        <div
          key={i}
          style={{
            ...box(0.25, 7.8 + i * 0.8 + (i === 5 ? 0.2 : 0), 7, 0.8),
            borderBottom: '1px solid',
          }}
        >
          {name}
        </div>
      ))}
      <div style={box(11, 2.1, 1.8, 1)}>赛事</div>
      <div style={box(10.4, 3.6, 1.9, 1)}>组别</div>
    </div>
  )
}
function Signoff({ layout: l, bodyEnd }) {
  const { certificate, traditional, judge, director, host, date } = l.signoff
  const font = ['宋体', certificate ? 14 : 12, 0]
  const roles = certificate
    ? []
    : traditional
      ? [
          ['裁判長', judge],
          ['編排長', director],
        ]
      : [
          ['裁判长', judge],
          ['编排长', director],
        ]
  const line = certificate ? 0.85 : 0.75
  const width = 8
  const height = (roles.length + (host ? 1 : 0) + 1) * line
  const dateY = height - line
  return (
    <div
      className="report-signoff"
      aria-label="落款"
      style={{
        position: 'absolute',
        top: cm(bodyEnd + 0.3),
        right: 0,
        width: cm(width),
        height: cm(height),
      }}
    >
      {roles.map(([title, name], index) => (
        <div key={title} style={box(0, index * line, width, line)}>
          <Text
            font={font}
            w={4.2}
            h={line}
            align="MiddleRight"
            text={title + (traditional ? '（簽名）' : '（签名）')}
          />
          {name ? (
            <Text font={font} x={4.35} w={3.3} h={line} text={name} />
          ) : (
            <div style={{ ...box(4.35, line - 0.1, 3.3, 0), borderBottom: '1px solid' }} />
          )}
        </div>
      ))}
      {host && <Text font={font} w={width} y={dateY - line} h={line} text={host} />}
      <Text font={font} w={width} y={dateY} h={line} text={date} />
    </div>
  )
}
export function Sheet({ model, g, number, pages, qr, now, pictures = new Map(), stock = false }) {
  const { layout: l, meta, kind, rounds } = model
  const [w, h] = l.paper,
    [x, y, r, b] = l.inset
  const ctx = {
    ...meta,
    ...pages[number][0].batch[0],
    _pictures: pictures,
    _poster: kind === 'OrCodeImg',
    _qr: qr,
    _g: g,
    _rounds: rounds,
    _vertical: kind.includes('坚排'),
    'SystemVar(PageCount)': pages.length,
    'SystemVar(PageNumber)': number + 1,
    'SystemVar(Group1PageCount)': pages.length,
    'SystemVar(Group1PageNumber)': number + 1,
    'SystemVar(CurrentDateTime)': now,
  }
  const args = { ctx, x, w: w - x - r, font: l.font, cols: geometry(l.columns, w - x - r) }
  return (
    <section className="form-paper" style={{ width: cm(w), height: cm(h) }}>
      {kind === '段级位证书' && <GradeGuides />}
      {kind.includes('荣誉证书') && (
        <img
          alt=""
          className={stock ? 'preprinted' : ''}
          src={kind === '荣誉证书(定台)' ? teamAward : award}
          style={box(0, 0, w, h)}
        />
      )}
      <Controls {...args} s={l.PageHeader} y={y} />
      <Controls {...args} s={l.ReportHeader} y={y + (l.PageHeader?.h || 0)} />
      {pages[number].map((item, i) => (
        <GridBlock key={i} item={item} layout={l} ctx={ctx} />
      ))}
      <Controls {...args} s={l.PageFooter} y={h - b - (l.PageFooter?.h || 0)} />
    </section>
  )
}
async function downloadDoc(name, doc) {
  const bytes = Uint8Array.from(atob(doc.rtf), (s) => s.charCodeAt(0))
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'))
  saveFile(name + '.rtf', await new Response(stream).arrayBuffer(), 'application/rtf')
}
function Document({ doc }) {
  return (
    <>
      <style>{doc.css}</style>
      <section
        className="form-paper sinan-doc"
        style={{ padding: doc.inset.map(cm).join(' ') }}
        contentEditable
        suppressContentEditableWarning
        dangerouslySetInnerHTML={{ __html: doc.html }}
      />
    </>
  )
}

function useReport(ev, g, id, round, options) {
  const doc = documents[id],
    source = layouts[id],
    kind = source?.alias || id
  const model = useMemo(
    () => (doc ? null : reportData(source, kind, ev, g, round, options)),
    [source, kind, ev, g, round, options, doc],
  )
  const pages = useMemo(() => (model ? paginate(model) : []), [model])
  const qr = useMemo(() => codePath(options.url), [options.url])
  const stamp = new Date(),
    digits = (n) => String(n).padStart(2, '0')
  const now =
    stamp.getFullYear() +
    '年' +
    digits(stamp.getMonth() + 1) +
    '月' +
    digits(stamp.getDate()) +
    '日 ' +
    [stamp.getHours(), stamp.getMinutes(), stamp.getSeconds()].map(digits).join(':')
  const [w, h] = source?.paper || [21, 29.7]
  return { doc, kind, model, pages, qr, now, w, h, g, id, round }
}
function ReportPages({ report, actual = 0, pictures, stock }) {
  const { doc, model, pages, qr, now, w, h, g, id, round } = report
  return (
    <>
      <style>{'@page{size:' + cm(w) + ' ' + cm(h) + ';margin:0}'}</style>
      <div className="report-canvas" data-report={id} data-round={round + 1}>
        {doc ? (
          <Document key={id} doc={doc} />
        ) : (
          pages.map((_, i) => (
            <div key={i} className={i === actual ? 'report-current' : 'report-more'}>
              <Sheet
                model={model}
                pages={pages}
                number={i}
                now={now}
                g={g}
                qr={qr}
                pictures={pictures}
                stock={stock}
              />
            </div>
          ))
        )}
      </div>
    </>
  )
}
export function WorkReport({ ev, g, id, round, category }) {
  const report = useReport(ev, g, id, round, { ...g.reportOptions, category })
  return (
    <div className="work-print">
      <ReportPages report={report} />
    </div>
  )
}
// Render on demand so score entry never recomputes all printable pages.
// beforeprint also covers the browser menu and Ctrl/Cmd+P.
export function useReportPrint(props) {
  const [printing, setPrinting] = useState(false)
  const prepare = React.useCallback(() => flushSync(() => setPrinting(true)), [])
  useEffect(() => {
    const finish = () => setPrinting(false)
    window.addEventListener('beforeprint', prepare)
    window.addEventListener('afterprint', finish)
    return () => {
      window.removeEventListener('beforeprint', prepare)
      window.removeEventListener('afterprint', finish)
    }
  }, [prepare])
  function print() {
    prepare()
    window.print()
  }
  return { print, output: printing ? <WorkReport {...props} /> : null }
}

export default function Reports({ ev, g, edit, flash }) {
  const [id, choose] = useState(matchReport(g))
  const [round, setRound] = useState(Math.max(0, g.rounds.length - 1))
  const [options, set] = useState(g.reportOptions || {})
  const [page, show] = useState(0)
  const [stock, setStock] = useState(true)
  const [pictures, setPictures] = useState(() => new Map())
  const urls = useRef(new Set())
  useEffect(
    () => () => {
      for (const url of urls.current) URL.revokeObjectURL(url)
    },
    [],
  )
  function loadPictures(input) {
    const data = new Map(pictures)
    for (const file of input.files) {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) continue
      const key = file.name.replace(/\.[^.]+$/, '')
      if (data.has(key)) {
        URL.revokeObjectURL(data.get(key))
        urls.current.delete(data.get(key))
      }
      const url = URL.createObjectURL(file)
      data.set(key, url)
      urls.current.add(url)
    }
    input.value = ''
    setPictures(data)
  }
  const report = useReport(ev, g, id, round, options)
  const { doc, kind, model, pages, qr, w, h } = report
  const actual = Math.min(page, Math.max(0, pages.length - 1))
  const personal = /证书|对局得分|等级分|积分卡/.test(kind)
  const poker = kind.includes('扑克')
  const columns = model ? leaves(model.layout.columns) : []
  const update = (k, v) => {
    set((o) => ({ ...o, [k]: v }))
    show(0)
  }
  const field = (k, title, type = 'text', limit = 500) => (
    <label key={k}>
      {title}
      <input
        type={type}
        min={1}
        max={limit}
        value={k === 'signedOn' ? options.signedOn || ev.date || '' : (options[k] ?? '')}
        onChange={(e) =>
          update(
            k,
            type === 'number' && e.target.value
              ? Math.min(limit, Math.max(1, Math.floor(+e.target.value)))
              : e.target.value,
          )
        }
      />
    </label>
  )
  const select = (ev) => {
    choose(ev.target.value)
    show(0)
  }
  const table = columns.map((c) => [c.label || c.field || c.name, c.field || c.name])
  const exportCSV = () =>
    csv(ev.name + '-' + g.name + '-' + kind, [
      table.map((c) => c[0]),
      ...model.rows.map((row) => table.map(([, field]) => read(row, field))),
    ])
  return (
    <section className="panel reports-panel">
      <div className="bar">
        <select aria-label="报表类型" className="form-select" value={id} onChange={select}>
          {Object.entries(groups).map(([title, list]) => (
            <optgroup key={title} label={title}>
              {list.map((key) => (
                <option key={key} value={key}>
                  {traditional[key] ? '繁体 · ' + traditional[key].alias : friendly[key] || key}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        {!doc && g.rounds.length > 0 && (
          <select
            aria-label="报表轮次"
            value={round}
            onChange={(e) => {
              setRound(+e.target.value)
              show(0)
            }}
          >
            {g.rounds.map((_, j) => (
              <option key={j} value={j}>
                第 {j + 1} 轮
              </option>
            ))}
          </select>
        )}
        {personal && (
          <select
            aria-label="筛选选手"
            value={options.person || ''}
            onChange={(e) => update('person', e.target.value)}
          >
            <option value="">全部选手</option>
            {g.players.map((p) => (
              <option key={p.no} value={p.no}>
                {p.no} · {p.name}
              </option>
            ))}
          </select>
        )}
        <span className="grow" />
        {doc ? (
          <button
            onClick={() =>
              downloadDoc(id, doc).catch(() => flash('下载失败，请使用支持解压缩的新版浏览器'))
            }
          >
            <FileDown />
            下载 RTF
          </button>
        ) : (
          columns.length > 1 && (
            <button onClick={exportCSV}>
              <FileDown />
              导出 CSV
            </button>
          )
        )}
        <button className="primary" onClick={() => window.print()}>
          <Printer />
          打印 / PDF
        </button>
      </div>
      {!doc && (
        <div className="report-control">
          <details>
            <summary>报表设置 · 落款、照片和二维码</summary>
            <div className="report-meta">
              {field('judge', '裁判长')}
              {field('director', '编排长')}
              {field('host', '主办单位')}
              {field('signedOn', '落款日期', 'date')}
              {field('note', '对阵补充说明')}
              {field('url', '二维码链接', 'url')}
              <label>
                照片（以姓名命名）
                <input
                  type="file"
                  multiple
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => loadPictures(e.target)}
                />
              </label>
              <span>图片仅本次预览和打印使用，已选 {pictures.size} 张</span>
              <button
                onClick={() => {
                  const { judge, director, host, signedOn, note, url, staff } = options
                  edit((t) => {
                    t.reportOptions = { judge, director, host, signedOn, note, url, staff }
                  }, '报表设置已保存')
                }}
              >
                保存到组别
              </button>
            </div>
          </details>
          {kind === '桌号卡' && field('tables', '桌号数量', 'number', 1000)}
          {kind === '段级位证书' && <p>套印专用。灰色提示仅供定位，打印时请放入相应空白证书。</p>}
          {kind.includes('荣誉证书') && (
            <label>
              <input type="checkbox" checked={stock} onChange={(e) => setStock(e.target.checked)} />
              使用预印证书纸，仅打印文字
            </label>
          )}
          {kind.includes('荣誉证书') && field('top', '打印至第几名', 'number', 10000)}
          {kind === '工作证' && (
            <textarea
              aria-label="工作人员"
              placeholder="每行输入一位工作人员，姓名和职务之间用空格分隔"
              value={options.staff || ''}
              onChange={(e) => update('staff', e.target.value)}
            />
          )}
          {kind.endsWith('fs') && field('deals', '每桌副数', 'number', 100)}
          {poker && (
            <details>
              <summary>补录扑克专用字段</summary>
              <p>从电子表格粘贴，第一行填写字段名。可用字段为 {table.map((a) => a[1]).join('、')}。</p>
              <textarea
                value={options.manual || ''}
                onChange={(e) => update('manual', e.target.value)}
              />
            </details>
          )}
          {(kind.startsWith('OrCode') || options.url) && !qr && (
            <p>请在报表设置中填写有效的公开成绩链接以生成二维码。</p>
          )}
          {kind.includes('定台') && g.mode !== 'fixed' && <p>选择定台组别后可填入各台选手信息。</p>}
          {kind.includes('团队') && !model.rows[0].团队 && (
            <p>当前没有可统计的团队，请先在参赛名单填写单位。</p>
          )}
          {kind.includes('对阵图') && !g.rounds.length && <p>完成首轮编排后将显示对阵图。</p>}
        </div>
      )}
      <div className="bar report-nav">
        <span>
          {Math.round(w * 10)} × {Math.round(h * 10)} mm　{w > h ? '横向' : '纵向'}
        </span>
        <span className="grow" />
        {doc ? (
          '可直接填写后打印，RTF 下载保留原文书排版'
        ) : (
          <>
            <button disabled={!actual} onClick={() => show(actual - 1)}>
              上一页
            </button>
            第 {actual + 1} / {pages.length} 页
            <button disabled={actual >= pages.length - 1} onClick={() => show(actual + 1)}>
              下一页
            </button>
          </>
        )}
      </div>
      <ReportPages report={report} actual={actual} pictures={pictures} stock={stock} />
    </section>
  )
}
