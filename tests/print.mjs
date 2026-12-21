import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createRequire } from 'node:module'
import { build } from 'esbuild'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { demo } from '../src/data.js'
import { reportData, paginate } from '../src/reports.js'
import assert from 'node:assert/strict'

const require = createRequire(import.meta.url)
const src = await build({
  entryPoints: ['src/Reports.jsx'],
  platform: 'node',
  format: 'cjs',
  bundle: true,
  external: ['react'],
  write: false,
})
const mod = { exports: {} }
Function('module', 'exports', 'require', src.outputFiles[0].text)(mod, mod.exports, require)
const { Sheet, WorkReport } = mod.exports
const dir = mkdtempSync(join(tmpdir(), 'print-'))
try {
  const forms = require('../src/layouts.json'),
    ev = demo().events[0],
    g = ev.groups[0]
  const css = readFileSync('src/app.css', 'utf8')
  for (const kind of ['台数编排表', '名次表', '团队积分', '对局计分卡', '积分卡', '荣誉证书']) {
    const model = reportData(forms[kind], kind, ev, g, 2, { top: 1 })
    const pages = paginate(model)
    const [w, h] = model.layout.paper
    const body = pages
      .map(
        (_, number) =>
          '<div class="' +
          (number ? 'report-more' : 'report-current') +
          '">' +
          renderToStaticMarkup(React.createElement(Sheet, { model, number, pages, g, now: '2026' })) +
          '</div>',
      )
      .join('')
    const quick = ['台数编排表', '名次表', '团队积分'].includes(kind)
    const markup = quick
      ? renderToStaticMarkup(React.createElement(WorkReport, { ev, g, id: kind, round: 2 })) +
        '<div style="height:60cm">操作面板</div>'
      : '<div class="report-canvas">' + body + '</div>'
    if (quick) assert.ok(markup.includes(body))
    const f = join(dir, 'sheet.html'),
      print = join(dir, 'sheet.pdf')
    writeFileSync(
      f,
      '<!doctype html><meta charset="utf-8"><style>' +
        css +
        '@page{size:' +
        w +
        'cm ' +
        h +
        'cm;margin:0}</style><div class="app"><main><div class="body"><section class="panel">' +
        markup +
        '</section></div></main></div>',
    )
    execFileSync(
      'google-chrome',
      [
        '--headless',
        '--disable-gpu',
        '--no-pdf-header-footer',
        '--user-data-dir=' + dir + '/chrome',
        '--print-to-pdf=' + print,
        pathToFileURL(f).href,
      ],
      { stdio: 'ignore', timeout: 25000 },
    )
    const pdf = readFileSync(print, 'latin1')
    const sheets = pdf.match(/\/Type\s*\/Page\b/g)?.length
    const box = pdf.match(/\/MediaBox\s*\[0\s+0\s+([\d.]+)\s+([\d.]+)/)
    console.log(kind, 'preview', pages.length, 'PDF', sheets, 'MediaBox', box?.[0])
    assert.equal(sheets, pages.length, kind)
    assert.ok(
      box && Math.abs((box[1] * 2.54) / 72 - w) < 0.11 && Math.abs((box[2] * 2.54) / 72 - h) < 0.11,
      kind,
    )
    rmSync(print)
  }
} finally {
  rmSync(dir, { recursive: true, force: true })
}
