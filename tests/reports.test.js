import { test } from 'node:test'
import { createRequire } from 'node:module'
import { inflateSync } from 'node:zlib'
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import {
  reportData,
  paginate,
  leaves,
  read,
  matchReport,
  rankingReport,
  categoryStandings,
} from '../src/reports.js'
import { demo } from '../src/data.js'
import { standings, newGroup, person } from '../src/engine.js'
const require = createRequire(import.meta.url)
const manifest = require('./report-files.json'),
  tc = require('../src/traditional.json'),
  docs = require('../src/documents.json')
const bundle = await build({
  entryPoints: ['src/Reports.jsx'],
  platform: 'node',
  format: 'cjs',
  bundle: true,
  external: ['react'],
  write: false,
})
const mod = { exports: {} }
Function('module', 'exports', 'require', bundle.outputFiles[0].text)(mod, mod.exports, require)
const { Sheet, catalog, forms } = mod.exports
const ev = demo().events[0],
  g = ev.groups[0]
const render = (component, props) => renderToStaticMarkup(React.createElement(component, props))
test('51 个简体目录模板、27 个繁体模板及 5 份文书都可从报表中心选择', () => {
  const list = Object.values(catalog).flat()
  assert.deepEqual(
    [forms, tc, docs].map((x) => Object.keys(x).length),
    [51, 27, 5],
  )
  assert.equal(list.length, new Set(list).size)
  const files = [
    ...Object.keys({ ...forms, ...tc }).map((k) => k + '.grf'),
    ...Object.keys(docs).map((k) => k + '.rtf'),
  ]
  assert.deepEqual(files.sort(), Object.keys(manifest).sort())
  assert.equal(manifest['等级分计算表(定台).grf'], manifest['等级分计算表(定台)WQ.grf'])
  assert.deepEqual(forms['等级分计算表(定台)'], forms['等级分计算表(定台)WQ'])
  for (const k in { ...forms, ...tc, ...docs }) assert.ok(list.includes(k), k)
  for (const doc of Object.values(docs)) {
    assert.match(inflateSync(Buffer.from(doc.rtf, 'base64')).toString(), /^\{\\rtf1/)
    assert.doesNotMatch(doc.html, /<script|<iframe|on\w+=/i)
  }
})
test('逐页渲染所有报表，检查空白模板、分页和打印边界', () => {
  for (const [id, source] of Object.entries({
    ...forms,
    ...tc,
    总成绩表: forms.空成绩表,
    循环赛成绩表: forms.循环赛空成绩表,
  })) {
    for (const group of [g, newGroup()]) {
      const model = reportData(source, source.alias || id, ev, group, 2),
        pages = paginate(model)
      assert.equal(pages.flat(2).flatMap((x) => x.batch).length, model.rows.length, id)
      let all = ''
      for (const [number, items] of pages.entries()) {
        const html = render(Sheet, { model, number, pages, g: group, now: '2026' })
        assert.doesNotMatch(
          html.replace(/data:image[^"]+/g, ''),
          /NaN|undefined|\[#|Infinity|StaticBox\d|２００６|丽水市/,
          id,
        )
        all += html
        for (const { batch, y, hasTail } of items) {
          const l = model.layout
          const end =
            y +
            l.head.h +
            (l.GroupHeader?.h || 0) +
            batch.length * l.body.h +
            (l.GroupFooter?.h || 0) +
            (hasTail ? l.ReportFooter?.h || 0 : 0)
          assert.ok(end <= l.paper[1] + 0.01, id + ' ' + end)
        }
      }
      if (group === g && id === '台数编排表')
        for (const v of [
          g.name,
          ev.name,
          '黑方',
          '白方',
          '上轮积分',
          '第3轮编排对阵表',
          g.players[0].name,
        ])
          assert.ok(all.includes(v), v)
    }
  }
})
test('上轮积分、名次和动态成绩表按指定轮次取值', () => {
  const m = reportData(forms.台数编排表, '台数编排表', ev, g, 1)
  const prev = standings(g, [g.rounds[0]])
  m.rows.forEach((row, i) => {
    const match = g.rounds[1][i]
    assert.equal(row.累分, prev.find((x) => x.no === match.a).points)
    assert.equal(row.对手累分, prev.find((x) => x.no === match.b).points)
  })
  const r = reportData(forms.名次表横, '名次表横', ev, g, 1)
  for (const row of r.rows) assert.equal(row.mc1, prev.find((p) => p.no === row.number).rank)
  const x = reportData(forms.空成绩表, '总成绩表', ev, { ...g, limit: 12 }, 1)
  assert.equal(leaves(x.layout.columns).filter((c) => /^r\d+$/.test(c.name)).length, 12)
  assert.ok(x.rows.every((r) => r.r0 && r.r1 && !r.r2))
})
test('双栏卡片逐台输出，定台分台和团体分组无遗漏', () => {
  const key = '对局计分卡'
  const a = reportData(forms[key], key, ev, g, 0)
  assert.equal(a.layout.n, 2)
  assert.equal(a.rows.length, g.rounds[0].length)
  assert.deepEqual(
    paginate(a)
      .flat()
      .flatMap((x) => x.batch.map((r) => r.桌号)),
    [1, 2, 3, 4, 5, 6, 7, 8],
  )
  const t = newGroup({
    mode: 'fixed',
    players: [
      { ...person('甲队', 1), line: ['甲一', '甲二'] },
      { ...person('乙队', 2), line: ['乙一', '乙二'] },
    ],
    boards: 2,
    rounds: [[{ a: 1, b: 2, games: ['A', 'B'], result: 'A' }]],
  })
  const b = reportData(forms['对局计分卡(定台)'], '对局计分卡(定台)', ev, t, 0)
  assert.deepEqual(
    b.rows.map((r) => [r.姓名, r.对手姓名]),
    [
      ['*甲一', '乙一'],
      ['甲二', '*乙二'],
    ],
  )
})

test('多页报表只在末页落款，留出签名和日期位置，页首和页尾不带标志', () => {
  const players = Array.from({ length: 86 }, (_, n) => person('选手' + n, n + 1, '俱乐部'))
  const group = newGroup({ players })
  const options = { judge: '李思明', director: '张大川', host: '春季赛组委会', signedOn: '2026-03-09' }
  for (const key of ['名次表', '名次表横', '总成绩表', 'tc/RankingTable', 'tc/RankingTable(h)']) {
    const source = forms[key] || tc[key] || forms.空成绩表
    const model = reportData(source, source.alias || key, ev, group, 0, options)
    const pages = paginate(model)
    assert.ok(pages.length > 1)
    const l = model.layout
    pages.forEach((items, number) => {
      const last = number === pages.length - 1
      const html = render(Sheet, { model, number, pages, g: group })
      assert.doesNotMatch(html, /aria-label="司南"|司南比赛编排/)
      for (const s of ['report-signoff', '李思明', '张大川', '春季赛组委会', '2026年3月9日']) {
        assert.equal(html.split(s).length - 1, last ? 1 : 0, key + ' ' + s)
      }
      const end = l.paper[1] - l.inset[3] - (l.PageFooter?.h || 0) - (last ? l.ReportFooter.h : 0)
      for (const item of items) assert.ok(item.y + l.head.h + l.body.h * item.batch.length <= end + 0.01)
    })
  }
})
test('证书逐张使用主办单位和中文日期，计分卡仍可逐台签名', () => {
  const options = { host: '青松组委会', top: 4 }
  for (const key of ['荣誉证书', '荣誉证书(定台)', 'tc/Certificate']) {
    const source = forms[key] || tc[key]
    const model = reportData(source, source.alias || key, ev, g, 2, options)
    const pages = paginate(model)
    assert.ok(pages.length > 1)
    for (let number = 0; number < pages.length; number++) {
      const html = render(Sheet, { model, number, pages, g })
      assert.equal(html.split('青松组委会').length, 2)
      assert.equal(html.split('2026年5月16日').length, 2)
      assert.doesNotMatch(html, /裁判长|编排长|2026-05-16/)
    }
  }
  const model = reportData(forms.对局计分卡, '对局计分卡', ev, g, 2, options)
  const html = render(Sheet, { model, number: 0, pages: paginate(model), g })
  assert.match(html, /签名/)
  assert.doesNotMatch(html, /report-signoff/)
})

test('快捷打印按模式和团体计分方式选择报表，分类排名保留并列名次', () => {
  assert.equal(matchReport(g), '台数编排表')
  assert.equal(matchReport({ ...g, mode: 'fixed' }), '台数编排表(定台)')
  for (const [teamWay, form] of Object.entries({
    rank: '团队名次',
    points: '团队积分',
    total: '团队成绩',
  })) {
    const group = { ...g, mode: 'sum', teamWay }
    assert.equal(rankingReport(group, false), '名次表')
    assert.equal(rankingReport(group, true), form)
    const report = reportData(forms[form], form, ev, group, 0)
    assert.ok(report.rows.length)
    assert.ok(
      leaves(report.layout.columns).some(
        (c) => c.label === { rank: '名次之和', points: '积分之和', total: '总得分之和' }[teamWay],
      ),
    )
  }
  const stats = [
    { team: '甲', rank: 1 },
    { team: '乙', rank: 2 },
    { team: '乙', rank: 2 },
    { team: '乙', rank: 4 },
  ]
  assert.deepEqual(
    categoryStandings(stats, '乙').map((p) => p.rank),
    [1, 1, 3],
  )
  const category = g.players[0].team
  const report = reportData(forms.名次表, '名次表', ev, g, 0, { category })
  assert.deepEqual(
    report.rows.map((r) => [r.name, r.compositor, r.integral]),
    categoryStandings(standings(g, g.rounds.slice(0, 1)), category).map((p) => [
      p.name,
      p.rank,
      p.points,
    ]),
  )
})
test('落款跟随末行，长表分页后不出现只有落款的空页', () => {
  for (const size of [1, 2, 14, 18, 19, 20, 21, 22, 23, 24, 38, 59, 127]) {
    const group = newGroup({
      players: Array.from({ length: size }, (_, i) => person('选手' + i, i + 1)),
    })
    const model = reportData(forms.名次表, '名次表', ev, group, 0, { host: '组委会' })
    const pages = paginate(model)
    const last = pages.at(-1).at(-1)
    assert.ok(last.batch.length > 0)
    const html = render(Sheet, { model, g: group, pages, number: pages.length - 1 })
    const offset = Number(html.match(/class="report-signoff"[^>]*top:([.\d]+)cm/)?.[1])
    assert.ok(Math.abs(offset - last.bodyHeight - 0.3) < 0.001)
    assert.ok(
      Math.abs(last.bodyHeight - model.layout.head.h - last.batch.length * model.layout.body.h) < 0.001,
    )
  }
})

test('报表中心和本轮快捷打印使用相同的签名、二维码和纸张', () => {
  const group = {
    ...g,
    reportOptions: {
      url: 'https://example.org/results',
      judge: '陆裁判',
      director: '吴老师',
      host: '青松组委会',
    },
  }
  const { default: Center, WorkReport } = mod.exports
  const html = render(Center, { ev, g: group })
  const quick = render(WorkReport, { ev, g: group, id: matchReport(group), round: g.rounds.length - 1 })
  const printed = quick.slice(quick.indexOf('<div class="report-canvas"'), quick.lastIndexOf('</div>'))
  assert.ok(html.includes('陆裁判') && html.includes('crispEdges'))
  assert.ok(html.includes(printed))
})
