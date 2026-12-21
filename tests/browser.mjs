// Runs on a local HTTP origin in an isolated CI directory. No real users
// or network services are used in this browser interaction check.
const click = (label) => {
  const button = Array.from(document.querySelectorAll('button')).find(
    (b) => b.textContent.trim() === label,
  )
  if (!button) throw Error('Missing button: ' + label)
  button.click()
}
async function waitFor(predicate) {
  for (let i = 0; i < 120; i++) {
    if (predicate()) return
    await new Promise((resolve) => setTimeout(resolve, 30))
  }
  throw Error('Timed out at ' + document.body.dataset.stage)
}
function fill(input, text) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, text)
  input.dispatchEvent(new Event('input', { bubbles: true }))
}
const has = (text) => document.body.textContent.includes(text)
async function create(name) {
  document.body.dataset.stage = 'open ' + name
  await waitFor(() => has('创建第一场比赛'))
  click('新建赛事')
  await waitFor(() => document.querySelector('input[placeholder="输入赛事名称"]'))
  fill(document.querySelector('input[placeholder="输入赛事名称"]'), name)
  await waitFor(() => document.querySelector('input[placeholder="输入赛事名称"]').value === name)
  document.body.dataset.stage = 'create ' + name
  click('创建赛事')
  await waitFor(
    () =>
      document.querySelector('.event-switch')?.selectedOptions[0]?.textContent === name &&
      has('我的赛事'),
  )
  if (has('进入组别')) throw Error('Unexpected group action')
}
async function run() {
  await waitFor(() => has('登录赛事工作台'))
  click('仅在本机使用')
  await create('本机测试')
  const local = localStorage.getItem('sinan.weiqi.guest.v2')
  if (JSON.parse(local).events[0].name !== '本机测试') throw Error('Guest save failed')
  document.body.dataset.stage = 'add group in event management'
  click('添加组别')
  const groupField = 'input[aria-label="组别名称"]'
  await waitFor(() => document.querySelector(groupField))
  fill(document.querySelector(groupField), '新组别测试')
  await new Promise((resolve) => setTimeout(resolve, 30))
  click('创建组别')
  await waitFor(() => has('新组别测试') && !document.querySelector(groupField))
  const savedLocal = localStorage.getItem('sinan.weiqi.guest.v2')
  if (JSON.parse(savedLocal).events[0].groups.length !== 2) throw Error('Missing second group')
  document.body.dataset.stage = 'reports'
  click('报表中心')
  await waitFor(() => document.querySelector('.form-paper')?.textContent.includes('第1轮编排对阵表'))
  const switchGroup = document.querySelector('[aria-label="切换组别"]')
  if (switchGroup?.options.length !== 2 || has('添加组别') || has('新建组别'))
    throw Error('Group controls outside management')
  if (has('赛事标志')) throw Error('Logo upload present')
  const select = document.querySelector('.form-select')
  if (select.options.length !== 85) throw Error('Catalog missing')
  for (const option of select.options) {
    document.body.dataset.stage = 'template ' + option.value
    select.value = option.value
    select.dispatchEvent(new Event('change', { bubbles: true }))
    await new Promise((resolve) => setTimeout(resolve, 10))
    const paper = document.querySelector('.form-paper')
    const signoff = paper?.querySelector('.report-signoff')
    if (paper?.querySelector('[aria-label="司南"]') || paper?.textContent.includes('司南比赛编排'))
      throw Error('Report branding ' + option.value)
    if (['台数编排表', '名次表', '荣誉证书'].includes(option.value) && !signoff)
      throw Error('Missing signature ' + option.value)
    if (signoff) {
      const sheet = paper.getBoundingClientRect(),
        rect = signoff.getBoundingClientRect()
      if (
        rect.right > sheet.right ||
        rect.bottom > sheet.bottom ||
        rect.right < sheet.left + sheet.width * 0.7 ||
        rect.top < sheet.top + sheet.height * 0.62
      )
        throw Error('Signature position ' + option.value)
    }
    if (
      !document.querySelector('.form-paper')?.offsetWidth ||
      document.querySelector('.report-canvas')?.textContent.includes('NaN')
    )
      throw Error('Layout ' + option.value)
  }
  document.body.dataset.stage = 'exit'
  document.querySelector('.account-exit').click()
  await waitFor(() => has('登录赛事工作台'))
  const owner = '11111111-1111-4111-8111-111111111111'
  let write
  window.fetch = async (input, init) => {
    const url = new URL(input)
    if (url.pathname === '/auth/v1/token')
      return Response.json({
        access_token: 'test',
        token_type: 'bearer',
        expires_in: 3600,
        refresh_token: 'test-refresh',
        user: { id: owner, email: 'ci@example.invalid' },
      })
    if (url.pathname.endsWith('/weiqi_access_v1')) return Response.json([{ owner, secured: true }])
    if (url.pathname.endsWith('/weiqi_tournaments_v1')) {
      if (init.method === 'POST') {
        write = JSON.parse(init.body)
        return Response.json([{ revision: 1 }])
      }
      return Response.json([])
    }
    throw Error('Unexpected request in test')
  }
  fill(document.querySelector('[name=email]'), 'ci@example.invalid')
  fill(document.querySelector('[name=password]'), 'local-browser-test')
  document.querySelector('.gate-form form').requestSubmit()
  await create('云端测试')
  document.body.dataset.stage = 'save'
  await waitFor(() => write && has('已保存到云端'))
  if (
    write.owner !== owner ||
    write.data.workspace.events[0].name !== '云端测试' ||
    localStorage.getItem('sinan.weiqi.guest.v2') !== savedLocal
  )
    throw Error('Workspace isolation failed')
  document.body.dataset.verified = 'true'
}
run().catch((error) => {
  document.body.dataset.failure = error.message
})
