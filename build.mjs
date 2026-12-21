import { build } from 'esbuild'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
const pages = process.argv.includes('--pages')
const bundle = await build({
  stdin: {
    contents: pages
      ? "import './src/Online.jsx'"
      : "import React from 'react';import {createRoot} from 'react-dom/client';import App from './src/App.jsx';createRoot(document.getElementById('app')).render(<App/>)",
    resolveDir: process.cwd(),
    loader: 'jsx',
  },
  bundle: true,
  write: false,
  define: { 'process.env.NODE_ENV': '"production"' },
  minify: true,
  legalComments: 'inline',
  target: ['es2020'],
})
const escape = (s) => s.replace(/<\/script/gi, '<\\/script')
const notices =
  'QRCode for JavaScript, Copyright (c) 2009 Kazuhiko Arase. MIT license (terms below).\n' +
  ['react', 'react-dom', 'scheduler', 'lucide-react', 'qrcode-terminal']
    .map((name) => name + '\n' + readFileSync('node_modules/' + name + '/LICENSE', 'utf8'))
    .join('\n')
const html =
  '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>司南比赛编排</title><meta name="viewport" content="width=device-width,initial-scale=1"><style>' +
  readFileSync('src/app.css', 'utf8') +
  '</style></head><body><div id="app"></div><script>' +
  escape(bundle.outputFiles[0].text) +
  '</script></body></html><!--\n' +
  notices.replaceAll('--', '- -') +
  '\n-->'
if (pages) {
  mkdirSync('dist', { recursive: true })
  const js = bundle.outputFiles[0].text
  const css = readFileSync('src/app.css', 'utf8')
  const page = `<!doctype html><html lang="zh-CN"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; connect-src 'self' https://sksugqcecscpejhceotp.supabase.co https://ep-quiet-unit-borttvwa.apirest.c-11.us-east-2.aws.neon.tech; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; object-src 'none'; base-uri 'none'; form-action 'self'">
<title>司南比赛编排</title><link rel="stylesheet" href="./style.css"><script defer src="./app.js"></script>
</head><body><div id="app"></div><noscript>请开启 JavaScript 使用司南比赛编排。</noscript></body></html>`
  if (/postgres(?:ql)?:\/\/|npg_|sb_secret_/i.test(page + css + js))
    throw Error('检测到非公开的数据库配置')
  writeFileSync('dist/index.html', page)
  writeFileSync('dist/app.js', js)
  writeFileSync('dist/style.css', css)
  writeFileSync(
    'dist/licenses.txt',
    notices +
      '\n' +
      readFileSync('node_modules/@supabase/auth-js/LICENSE', 'utf8') +
      '\n' +
      readFileSync('node_modules/tslib/LICENSE.txt', 'utf8'),
  )
  console.log('司南比赛编排 GitHub Pages 已构建')
} else {
  writeFileSync('index.html', html)
  console.log('离线文件已生成 web/index.html')
}
