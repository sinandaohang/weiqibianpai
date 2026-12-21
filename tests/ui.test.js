import fs from 'node:fs'
import { execFileSync, spawnSync } from 'node:child_process'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { createRequire } from 'node:module'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import vm from 'node:vm'
import { setTimeout as pause } from 'node:timers/promises'
const require = createRequire(import.meta.url)
test('React 八个页面可独立渲染', async () => {
  const output = await build({
    entryPoints: ['src/App.jsx'],
    bundle: true,
    platform: 'node',
    format: 'cjs',
    external: ['react'],
    write: false,
  })
  const mod = { exports: {} }
  Function('module', 'exports', 'require', output.outputFiles[0].text)(mod, mod.exports, require)
  for (let i = 0; i < 8; i++) {
    const html = renderToStaticMarkup(React.createElement(mod.exports.default, { initialPage: i }))
    assert.ok(html.includes('<main>'))
    assert.equal(html.includes('添加组别'), i === 0)
    assert.doesNotMatch(html, /新建组别|>创建组别</)
    assert.ok(!html.includes('NaN'))
  }
})
// Minimal DOM adapter for React DOM on Node. Checks bundled actions,
// persistence and rerendering. It does not emulate CSS or a browser.
class Element {
  constructor(tag, doc) {
    this.nodeType = 1
    this.nodeName = this.tagName = tag.toUpperCase()
    this.ownerDocument = doc
    this.children = []
    this.style = {}
    this.attrs = {}
    this.text = ''
    this.namespaceURI = 'http://www.w3.org/1999/xhtml'
  }
  get firstChild() {
    return this.children[0] || null
  }
  get lastChild() {
    return this.children.at(-1) || null
  }
  get parentElement() {
    return this.parentNode
  }
  get options() {
    return this.children
  }
  get textContent() {
    if (this.nodeType === 3) return this.nodeValue ?? this.text
    return this.text + this.children.map((x) => x.textContent).join('')
  }
  set textContent(v) {
    this.children = []
    this.text = String(v)
  }
  get value() {
    return this.attrs.value ?? this.textContent
  }
  set value(v) {
    this.attrs.value = v
  }
  setAttribute(k, v) {
    this.attrs[k] = v
  }
  getAttribute(k) {
    return this.attrs[k]
  }
  removeAttribute(k) {
    delete this.attrs[k]
  }
  addEventListener() {}
  removeEventListener() {}
  scrollIntoView() {}
  appendChild(child) {
    this.children.push(child)
    child.parentNode = this
  }
  insertBefore(c, b) {
    this.children.splice(this.children.indexOf(b), 0, c)
    c.parentNode = this
  }
  removeChild(child) {
    this.children.splice(this.children.indexOf(child), 1)
  }
  get props() {
    return this[Object.keys(this).find((k) => k.startsWith('__reactProps'))] || {}
  }
  find(fn) {
    if (fn(this)) return this
    for (const c of this.children) {
      const x = c.find(fn)
      if (x) return x
    }
  }
}
test('离线单文件在 DOM 适配器中启动并完成建赛、名单、登分、锁定流程', async () => {
  const html = fs.readFileSync('index.html', 'utf8')
  assert.doesNotMatch(html, /<script [^>]*src=|<link [^>]*href=/)
  const doc = {
    nodeType: 9,
    createElement: (t) => new Element(t, doc),
    createElementNS: (_, t) => new Element(t, doc),
    createTextNode: (t) => {
      const x = new Element('text', doc)
      x.nodeType = 3
      x.text = t
      return x
    },
    addEventListener() {},
    getElementById: (id) => (id === 'app' ? root : null),
  }
  const root = doc.createElement('div')
  doc.body = doc.createElement('body')
  doc.documentElement = doc.createElement('html')
  let saved, printed
  const win = {
    print() {
      printed = root.find((x) => x.props.className === 'report-canvas')?.textContent
    },
    HTMLElement: Element,
    HTMLIFrameElement: class {},
    document: doc,
    addEventListener() {},
    removeEventListener() {},
    setTimeout: (fn, n) => setTimeout(fn, n).unref(),
    clearTimeout,
    setImmediate,
    console,
    TextDecoder,
    structuredClone,
    confirm: () => true,
    localStorage: { getItem: () => saved, setItem: (k, v) => (saved = v) },
    navigator: { userAgent: 'Node' },
    location: { protocol: 'file:' },
  }
  doc.defaultView = win
  win.window = win
  win.self = win
  vm.runInNewContext(html.match(/<script>([\s\S]*)<\/script>/)[1], win)
  const waitFor = async (predicate) => {
    for (let attempt = 0; attempt < 100; attempt++) {
      if (predicate()) return
      await pause(10)
    }
    assert.fail('等待界面更新超时 ' + root.textContent.slice(-100))
  }
  await waitFor(() => root.textContent.includes('青松杯围棋公开赛'))
  const click = async (name) => {
    const btn = root.find(
      (x) => x.tagName === 'BUTTON' && (x.textContent.trim() === name || x.props.title === name),
    )
    assert.ok(btn?.props.onClick, '找不到按钮 ' + name + ' ' + root.textContent.slice(-160))
    btn.props.onClick()
    await pause(15)
  }
  const form = async () => {
    root.find((x) => x.tagName === 'FORM').props.onSubmit({ preventDefault() {} })
    await pause(15)
  }
  assert.ok(root.textContent.includes('青松杯围棋公开赛'))
  const selectedRound = (label) =>
    root.find(
      (x) => x.tagName === 'BUTTON' && x.props.className === 'chosen' && x.textContent.trim() === label,
    )
  await click('第 1 轮')
  await waitFor(() => selectedRound('第 1 轮'))
  await click('打印本轮对阵')
  assert.match(printed, /第1轮编排对阵表/)
  await click('成绩排名')
  const currentCutoff = () => root.find((x) => x.props['aria-label'] === '排名截止轮次')
  await waitFor(currentCutoff)
  const cutoff = currentCutoff()
  cutoff.props.onChange({ target: { value: '2' } })
  await waitFor(() => currentCutoff().props.value === '2')
  await click('打印')
  assert.match(printed, /名次表/)
  assert.match(printed, /第2轮/)
  await click('对阵编排')
  await waitFor(() => selectedRound('第 1 轮'))
  await click('第 3 轮')
  await waitFor(() => selectedRound('第 3 轮'))
  await click('快速登分')
  await click('确认保存')
  await click('赛事管理')
  await click('新建赛事')
  root
    .find((x) => x.props.placeholder === '输入赛事名称')
    .props.onChange({ target: { value: '回放测试' } })
  await pause(15)
  await form()
  assert.match(root.textContent, /我的赛事/)
  assert.doesNotMatch(root.textContent, /进入组别/)
  const switchEvent = async (value) => {
    root.find((x) => x.props['aria-label'] === '切换赛事').props.onChange({ target: { value } })
    await pause(15)
  }
  await switchEvent('0')
  await click('参赛名单')
  assert.match(root.textContent, /青松杯围棋公开赛/)
  await switchEvent('1')
  assert.match(root.textContent, /回放测试/)
  await click('批量导入')
  root.find((x) => x.tagName === 'TEXTAREA').props.onChange({ target: { value: '甲\n乙\n丙\n丁' } })
  await pause(12)
  await click('确认导入')
  await click('抽签编号')
  await click('电脑抽签')
  await click('对阵编排')
  await click('生成首轮')
  for (let i = 0; i < 2; i++) {
    const pick = root.find(
      (x) => x.props.className === 'picks' && !x.find((y) => y.props.className === 'picked'),
    )
    pick.children[0].props.onClick()
    await pause(15)
  }
  await click('轮次操作')
  await click('结束比赛')
  const g = JSON.parse(saved).events.at(-1).groups[0]
  assert.equal(g.closed, true)
  assert.equal(g.players.length, 4)
  assert.equal(g.rounds[0][1].result, 'A')
  assert.ok(root.textContent.includes('最终排名'))
  const exe = new URL('../../ysbsbpSetup-3.992.exe', import.meta.url)
  if (fs.existsSync(exe) && spawnSync('7z', ['i']).status === 0) {
    await click('本地数据')
    const data = execFileSync('7z', ['x', '-so', decodeURIComponent(exe.pathname), '-ir!*.ysbs'], {
      maxBuffer: 5000000,
    })
    const file = {
      size: data.length,
      name: '回放.ysbs',
      arrayBuffer: async () => Uint8Array.from(data).buffer,
    }
    const input = root.find((x) => x.props.accept === '.ysbs,.mdb')
    await input.props.onChange({ target: { files: [file] } })
    await pause(40)
    const before = saved
    await click('逐轮核对')
    assert.ok(root.textContent.includes('首个差异'))
    const selector = root.find((x) => x.tagName === 'SELECT' && x.textContent.includes('按轮次参数'))
    selector.props.onChange({ target: { value: 'half' } })
    await pause(25)
    assert.ok(root.textContent.includes('16/16'))
    assert.ok(root.textContent.includes('18/18'))
    assert.ok(root.textContent.includes('查看全部差异（86 台）'))
    assert.ok(root.textContent.includes('对手不同'))
    assert.ok(root.textContent.includes('台号不同'))
    await click('对比全部配对方式')
    assert.ok(root.textContent.includes('155/155'))
    assert.ok(root.textContent.includes('55/155'))
    await click('拦腰 · 上下调排序（试验）')
    await pause(40)
    assert.ok(root.textContent.includes('同台同向 155 台'))
    assert.ok(!root.textContent.includes('查看全部差异'))
    assert.ok(root.textContent.includes('303/303 人次一致'))
    await click('关闭核对')
    assert.equal(saved, before)
    await click('导入选中组别')
    assert.deepEqual(
      JSON.parse(saved)
        .events.at(-1)
        .groups.map((g) => g.rounds.length),
      [9, 3, 9, 18, 3, 2],
    )
  }
})
