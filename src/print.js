import Go from '../engine'

// Physical dimensions follow the 3.992 desktop report layouts. Keep all print styles inside the iframe.
const style = `
*{box-sizing:border-box}
html,body{margin:0;padding:0;color:#000;background:white}
body{font:12pt/1.15 SimSun,"Songti SC","STSong",serif}
.page{position:relative;break-after:page;break-inside:avoid;width:179.6mm;height:266mm}
.landscape{width:266mm;height:179mm}
.page:last-child{break-after:auto}
.line{display:flex;align-items:center;justify-content:space-between;gap:4mm;height:10mm;font-size:10.5pt;white-space:nowrap}
.line span{min-width:0}
h1,h2{margin:0;text-align:center;white-space:nowrap}
h1{font-size:15.75pt;line-height:12mm;font-weight:700}
h2{font-size:12pt;line-height:10mm;font-weight:400}
table{table-layout:fixed;border-collapse:collapse;font-size:inherit;text-align:center;width:100%;border:0.5mm solid}
th,td{padding:0 .4mm;border:.25mm solid;font-weight:400;vertical-align:middle;line-height:1.1}
td{height:var(--row-height)}
th{height:var(--head-height);font-family:SimHei,"PingFang SC",sans-serif;font-size:11pt}
.cell{display:block;white-space:pre;line-height:1.06}
.pair .line:first-child{border-bottom:.5mm solid}
.pair th{font:12pt/1.1 SimSun,"Songti SC",serif}
.pair td:first-child,.pair td:nth-child(6){font-weight:bold}
.pair .signature{padding-top:4mm;line-height:11mm;font-size:10.5pt}
.pair .signature .line{height:11mm}
.signature .line{font-size:10.5pt}
.bottom{position:absolute;bottom:0;left:0;right:0;height:7mm}
.chart h2{font-size:14pt}.chart h1{font-size:15pt;line-height:14mm}
.history .line{height:8mm}.history td{font-size:10.5pt}
.people td,.people th,.team td,.team th{font-size:10.5pt}
.cards{width:283mm;height:198mm;display:grid;grid-template-columns:repeat(2,140.5mm);grid-template-rows:repeat(2,97.9mm);gap:0 2mm}
.card{position:relative;padding:0 2mm;outline:.2mm dashed #888;outline-offset:-.2mm}
.card h1{line-height:10mm}
.card h2,.card .detail{font-size:15.75pt;text-align:left;line-height:7.7mm;padding-left:2mm}
.seats{display:flex;height:52mm;border-block:.45mm solid}
.side{width:50%;font-size:14.25pt}
.side+.side{border-left:.3mm solid}
.side>div{display:flex;align-items:center}
.side .score{height:18mm;border-bottom:.3mm solid}
.score b{width:23mm;text-align:center;line-height:18mm;border-right:.25mm solid;font-size:21pt}
.score div{padding-left:2mm;line-height:9mm;flex:1}
.person{height:24mm}
.person>div{height:100%;width:31mm;text-align:center;padding-top:2mm}
.person>div:first-child{border-right:.25mm solid}
.person strong{display:block;margin:3mm 1mm;font-size:20pt;white-space:nowrap}
.person small{display:block;white-space:nowrap;font-size:13pt}
.person>div+div{font-size:10.5pt;text-align:left;padding-left:2mm}
.side .club{font-size:10.5pt;height:9mm;padding-inline:2mm;white-space:nowrap}
.card footer{display:flex;justify-content:space-around;font-size:14pt;line-height:12mm}
.card footer span{width:40%}
`
const number = (n) => +n.toFixed(3)
const brand = '弈序围棋编排'
function element(parent, name, text, cls) {
  const el = parent.ownerDocument.createElement(name)
  if (text != null) el.textContent = text
  if (cls) el.className = cls
  parent.appendChild(el)
  return el
}
function line(parent, parts, cls = '') {
  const el = element(parent, 'div', null, 'line ' + cls)
  for (const text of parts) element(el, 'span', text)
}
function fitText(doc) {
  const cells = [...doc.querySelectorAll('.cell,h1,h2,.line span,.person strong,.person small,.club')]
  // Measure in batches so hundreds of rows do not trigger a layout per cell.
  const sizes = cells.map((el) => {
    if (el.scrollWidth <= el.clientWidth + 1 || !el.clientWidth) return 0
    const size = parseFloat(doc.defaultView.getComputedStyle(el).fontSize)
    return ((size * el.clientWidth) / el.scrollWidth) * 0.96
  })
  cells.forEach((el, i) => {
    if (sizes[i]) el.style.fontSize = sizes[i] + 'px'
  })
}
function table(parent, widths, header, body, h, headH) {
  const el = element(parent, 'table')
  el.style.setProperty('--row-height', h + 'mm')
  el.style.setProperty('--head-height', headH + 'mm')
  const cols = element(el, 'colgroup')
  const total = widths.reduce((n, x) => n + x, 0)
  widths.forEach((w) => (element(cols, 'col').style.width = (100 * w) / total + '%'))
  for (const [rows, section, tag] of [
    [header, 'thead', 'th'],
    [body, 'tbody', 'td'],
  ]) {
    const group = element(el, section)
    for (const row of rows) {
      const tr = element(group, 'tr')
      for (const cell of row) {
        const [value, colSpan = 1, rowSpan = 1] = Array.isArray(cell) ? cell : [cell]
        const td = element(tr, tag)
        td.colSpan = colSpan
        td.rowSpan = rowSpan
        element(td, 'span', value ?? '', 'cell')
      }
    }
  }
}
function cardPage(doc, g, i, rows) {
  const page = element(doc.body, 'section', null, 'page cards')
  for (const row of rows) {
    const box = element(page, 'div', null, 'card')
    element(box, 'h1', g.name)
    element(box, 'h2', '第' + (i + 1) + '轮对局计分卡')
    element(box, 'div', '组别：' + g.group, 'detail')
    element(box, 'div', '第 ' + row[0] + ' 台', 'detail')
    const seats = element(box, 'div', null, 'seats')
    for (const pos of [1, 5]) {
      const side = element(seats, 'div', null, 'side')
      const score = element(side, 'div', null, 'score')
      element(score, 'b', pos === 1 ? '黑' : '白')
      const values = element(score, 'div')
      element(values, 'div', '原来积分　' + row[pos + 3])
      element(values, 'div', '本轮成绩')
      const person = element(side, 'div', null, 'person')
      const info = element(person, 'div')
      element(info, 'small', '编号：' + row[pos])
      element(info, 'strong', row[pos + 1])
      element(person, 'div', '签名：')
      element(side, 'div', '队别：' + row[pos + 2], 'club')
    }
    const footer = element(box, 'footer')
    element(footer, 'span', '裁判员：')
    element(footer, 'span', '裁判长：' + (g.referee || ''))
  }
}
function pagesOf(items, n) {
  const pages = []
  for (let i = 0; i < items.length; i += n) pages.push(items.slice(i, i + n))
  return pages.length ? pages : [[]]
}
const span2 = (v) => [v, 1, 2]
function layout(g, type, i, rows) {
  const body = rows.slice(1)
  if (type === 'pair') {
    const top = [span2('台号'), ['黑　方', 4], span2('成绩'), ['白　方', 4]]
    const lower = ['编\n号', '单位', '姓名', '上轮\n积分', '上轮\n积分', '姓名', '单位', '编\n号']
    return [
      {
        widths: [10, 10, 27, 20, 10.32, 14, 10, 20, 27, 10],
        header: [top, lower],
        h: 10,
        headH: 10,
        per: 18,
        body: body.map(([no, b, bn, bt, bs, w, wn, wt, ws, result]) => [
          no,
          b,
          bt,
          bn,
          bs,
          result,
          ws,
          wn,
          wt,
          w,
        ]),
      },
    ]
  }
  if (type === 'people')
    return [
      {
        widths: [16, 38, 73, 31, 22],
        header: [['编号', '姓名', '单位', '段级位', '状态']],
        body,
        h: 6.1,
        headH: 6.1,
        per: 35,
      },
    ]
  const ranking = Go.standings(g)
  if (type === 'team') {
    const teams = new Map()
    ranking.forEach((p, j) => {
      if (!p.team) return
      if (!teams.has(p.team)) teams.set(p.team, [])
      if (teams.get(p.team).length < g.teamSize)
        teams.get(p.team).push([p.id, p.name, j + 1, number(p.score)])
    })
    const groups = body.map(([rank, name, , sum]) => ({ rank, name, sum, members: teams.get(name) }))
    const pages = [[]]
    for (const { rank, name, sum, members } of groups) {
      for (const part of pagesOf(members, 27)) {
        if (pages.at(-1).length + part.length > 27) pages.push([])
        part.forEach((r, k) =>
          pages
            .at(-1)
            .push(k ? r : [[rank, 1, part.length], [name, 1, part.length], ...r, [sum, 1, part.length]]),
        )
      }
    }
    return [
      {
        widths: [17.7, 34.1, 9.3, 24.6, 16.9, 21.2, 16.9],
        header: [['团队名次', '团队', '编号', '姓名', '个人名次', '积分', '积分之和']],
        h: 7.3,
        headH: 6.1,
        pages,
      },
    ]
  }
  const history = type === 'history'
  const rounds = Array.from({ length: g.rounds.length }, (_, j) => j + 1)
  const order = [...new Set(['score', ...g.order])]
  const roundData = rounds.map((n) => {
    const map = new Map()
    if (!history)
      Go.standings(g, n).forEach((p, index) => {
        if (p.history.at(-1) !== '缺席') map.set(p.id, index + 1)
      })
    else
      for (const { b, w, r } of g.rounds[n - 1]) {
        const black = r === 'B' || r === 'WF',
          white = r === 'W' || r === 'BF'
        const earned = (won) => (!r ? '' : won ? g.win : r === 'D' ? g.draw : g.loss)
        map.set(b, w ? '*' + w + '\n' + earned(black) : '轮空\n' + g.bye)
        if (w) map.set(w, b + '\n' + earned(white))
      }
    return map
  })
  const players = ranking.map((p, index) => ({ ...p, rank: index + 1 }))
  if (history) players.sort((a, b) => a.id - b.id)
  return pagesOf(rounds, history ? 12 : 11).map((chunk) => {
    const left = ['编号', '单位', '姓名'],
      right = [...order.map((k) => Go.metrics[k]), '名次']
    const header = chunk.length
      ? [
          [
            ...left.map(span2),
            [history ? '对 手 与 得 分' : '轮 次 与 排 名', chunk.length],
            ...right.map(span2),
          ],
          chunk,
        ]
      : [[...left, ...right]]
    return {
      widths: [11, 31, 20, ...chunk.map(() => 11), ...order.map((k) => (k === 'score' ? 10 : 16)), 11],
      header,
      body: players.map((p) => [
        p.id,
        p.team,
        p.name,
        ...chunk.map((n) => roundData[n - 1].get(p.id) ?? ''),
        ...order.map((k) => number(p[k])),
        p.rank,
      ]),
      h: 8.8,
      headH: history ? 12 : 8.8,
      per: history ? 11 : 12,
    }
  })
}
export function printDocument(doc, g, type, i, rows) {
  const cards = type === 'cards',
    landscape = cards || type === 'history' || type === 'chart'
  element(
    doc.head,
    'style',
    style +
      '@page{size:A4 ' +
      (landscape ? 'landscape' : 'portrait') +
      ';margin:' +
      (cards ? '5mm 8mm 5mm 5mm' : '15mm') +
      '}',
  )
  if (cards) {
    const real = rows.slice(1).filter((row) => row[5])
    for (const group of pagesOf(real, 4)) cardPage(doc, g, i, group)
    fitText(doc)
    return
  }
  const pages = layout(g, type, i, rows).flatMap((spec) =>
    (spec.pages || pagesOf(spec.body, spec.per)).map((items) => ({ ...spec, items })),
  )
  const referee = g.referee || '',
    organizer = g.organizer || ''
  const venue = '地点：' + (g.location || ''),
    date = '比赛时间：' + (g.date || '')
  pages.forEach(({ widths, header, items, h, headH }, idx) => {
    const page = element(doc.body, 'section', null, 'page ' + type + (landscape ? ' landscape' : ''))
    const paged = '第' + (idx + 1) + '页(共' + pages.length + '页)'
    const roundText = '第' + g.rounds.length + '轮'
    const labels = {
      pair: ['', '第' + (i + 1) + '轮编排对阵表', '裁判长：' + referee],
      team: ['团队成绩表', '', venue],
      chart: ['名次表', g.done ? '最终名次' : roundText, venue],
      history: ['成绩表', '', brand],
      people: ['', '名单表', '组别：' + g.group],
    }
    const [suffix, subtitle, meta] = labels[type]
    const lowerPage = type === 'team' || type === 'chart'
    line(page, [meta, lowerPage ? date : paged])
    element(page, 'h1', g.name + suffix)
    if (type === 'history') {
      line(page, ['组别：' + g.group, '比赛' + venue])
      line(page, ['裁判长：' + referee, date])
    } else element(page, 'h2', (type === 'people' ? '' : g.group + '　') + subtitle)
    table(page, widths, header, items, h, headH)
    if (idx === pages.length - 1 && type !== 'people') {
      const footer = element(page, 'div', null, 'signature')
      if (type === 'pair') element(footer, 'div', '裁判长（签名）：')
      line(footer, [
        ...(type === 'pair' ? [] : ['裁判长：' + referee]),
        '编排长：' + organizer,
        type === 'history' ? '* 号代表先手' : brand,
      ])
    }
    if (lowerPage) line(page, ['', paged], 'bottom')
    if (type === 'people')
      line(page, ['打印时间：' + new Date().toLocaleString('zh-CN'), brand], 'bottom')
  })
  fitText(doc)
}
