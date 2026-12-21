import { test } from 'node:test'
import { createRequire } from 'node:module'
import { inflateSync } from 'node:zlib'
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { reportData, paginate, leaves, read } from '../src/reports.js'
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
