import { chromium, expect } from '@playwright/test'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { existsSync } from 'node:fs'
import { fork } from 'node:child_process'
import { createServer } from 'node:net'
import { once } from 'node:events'

const phase = process.argv[2],
  mock = phase === 'mockup'
if (!['mockup', 'before', 'after'].includes(phase))
  throw Error('Use mockup, before or after')
const out = fileURLToPath(
  new URL('./captures/foundation-audit/' + phase + '/', import.meta.url)
)
await mkdir(out, { recursive: true })
const browser = await chromium.launch(
  existsSync(chromium.executablePath()) ? {} : { channel: 'chrome' }
)
const report = {},
  errors = []
let server,
  reference = process.env.UX_PREVIEW_URL
if (mock && !reference) {
  const probe = createServer().listen(0, '127.0.0.1')
  await once(probe, 'listening')
  const port = probe.address().port
  await new Promise((done) => probe.close(done))
  reference = 'http://127.0.0.1:' + port
  server = fork(
    fileURLToPath(new URL('./preview-server.mjs', import.meta.url)),
    [String(port)],
    {
      silent: true,
      env: {
        ...process.env,
        UX_PREVIEW_LAN: '0',
        UX_PUBLIC_ORIGIN: 'http://classroom.localhost:' + port,
      },
    }
  )
  for (let i = 0; i < 100; i++) {
    if (
      await fetch(reference + '/preview-origin.js').then(
        (r) => r.ok,
        () => false
      )
    )
      break
    await new Promise((r) => setTimeout(r, 100))
  }
}
const book = 'Khám phá Hệ Mặt Trời'
const pair = (a, b) => (mock ? a : b)
const size = (width, height) => ({ width, height })
async function pageAt(width, height) {
  const ctx = await browser.newContext({
    viewport: size(width, height),
    deviceScaleFactor: 1,
    hasTouch: width < 800,
    isMobile: width < 800,
  })
  const p = await ctx.newPage()
  p.on('pageerror', (e) => errors.push(e.name))
  p.setDefaultTimeout(9000)
  return p
}
async function shot(p, id, selectors) {
  await p.evaluate(async () => {
    await document.fonts.ready
    await Promise.all(
      Array.from(document.images, (i) => i.decode().catch(() => {}))
    )
  })
  await p.mouse.move(0, 0)
  const data = await p.evaluate((selectors) => {
    const boxes = {}
    for (const [name, sel] of Object.entries(selectors)) {
      const el = document.querySelector(sel)
      if (!el || !el.getClientRects().length) {
        boxes[name] = null
        continue
      }
      const { x, y, width, height } = el.getBoundingClientRect()
      boxes[name] = [x, y, width, height].map(Math.round)
    }
    const art = document.querySelector(
      '.lesson-surface .slide-art,.host-frame .slide-art,.project-paper .slide-art'
    )
    const content = art
      ? {
          heading: art.querySelector('h2')?.innerText,
          body: art.querySelector('p')?.innerText,
          asset: art
            .querySelector('.planet')
            ?.getAttribute('src')
            ?.split('/')
            .pop(),
        }
      : null
    return {
      content,
      viewport: [innerWidth, innerHeight],
      page: [
        document.documentElement.scrollWidth,
        document.documentElement.scrollHeight,
      ],
      boxes,
    }
  }, selectors)
  report[id] = data
  await p.screenshot({ path: join(out, id + '.png'), animations: 'disabled' })
}
const dash = {
  sidebar: pair('.teacher-nav', '.uf-sidebar'),
  heading: pair('.product-heading', '.uf-library-head'),
  tools: pair('.library-tools', '.uf-library-tools'),
  card: pair('.deck-card', '.uf-deck'),
  cover: pair('.deck-cover', '.uf-cover'),
}
const host = {
  header: pair('.room-header', '.uf-top'),
  title: pair('.lesson-top', '.uf-host-title'),
  outline: pair('.host-outline', '.uf-outline'),
  slide: pair('.host-frame .slide-art', '.uf-now .visual-slide'),
  tools: pair('.host-controls', '.uf-session'),
  next: pair('.host-next .slide-art', '.uf-next .visual-slide'),
  notes: pair('.host-notes', '.uf-notes'),
}
const audience = {
  header: pair('.guest-header', '.uf-guest-head'),
  paper: pair('.lesson-surface .slide-art', '.uf-guest-body .visual-slide'),
  toolbar: pair('.class-controls', '.uf-toolbar'),
  numbers: pair('.numbers', '.uf-page-buttons'),
  live: pair('.live-btn', '.uf-guest-body .uf-follow'),
}
const projection = {
  paper: pair('.project-paper .slide-art', '.uf-projector .visual-slide'),
  footer: pair('.projector footer', '.uf-projector footer'),
}
const door = {
  card: pair('.auth-card', '.uf-join .uf-card'),
  form: pair('.auth-form', '.uf-join-main, .uf-join-form'),
  art: pair('.auth-art', '.uf-join-art'),
  input: pair('#join-code', '[role=combobox]'),
}
const go = (p, route) =>
  p.goto(reference + '/?view=' + route, { waitUntil: 'networkidle' })
let hostPage, sid
try {
  const p = (hostPage = await pageAt(1366, 768))
  if (mock) await go(p, 'dashboard')
  else {
    await p.goto(process.env.TEACHER_ORIGIN)
    await p.getByLabel('Email').fill(process.env.DEMO_EMAIL)
    await p
      .getByLabel('Mật khẩu', { exact: true })
      .fill(process.env.DEMO_PASSWORD)
    await p.getByRole('button', { name: 'Đăng nhập', exact: true }).click()
  }
  await p.locator(dash.card).first().waitFor()
  await shot(p, 'dashboard-1366', dash)
  if (mock) {
    await go(p, 'presenter')
    await p.locator('[data-preset=standard]').click()
    await p.locator('[data-action=teach-slide][data-id="1"]').click()
  } else {
    await p
      .locator('.uf-deck')
      .filter({ has: p.getByRole('heading', { name: book, exact: true }) })
      .getByRole('button', { name: 'Mở phiên', exact: true })
      .click()
    await p.locator(host.slide).waitFor()
    sid = new URL(p.url()).searchParams.get('s')
    await p.getByText('Trực tiếp', { exact: true }).first().waitFor()
  }
  await shot(p, 'presenter-standard-1366', host)
  let screen, invite
  if (mock) {
    screen = await p.context().newPage()
    await go(screen, 'projector')
    if (!(await screen.locator('.projector footer').isVisible()))
      await p.locator('[data-action=qr-toggle]').click()
  } else {
    invite = await p
      .getByRole('link', { name: 'Link tham gia' })
      .getAttribute('href')
    const win = p.context().waitForEvent('page')
    await p.getByRole('button', { name: 'Mở màn chiếu' }).click()
    screen = await win
  }
  await screen
    .locator(pair('.projector footer img', '.uf-projector footer img'))
    .waitFor()
  await shot(screen, 'projector-qr-1366', projection)
  if (mock) await p.locator('[data-action=qr-toggle]').click()
  else await p.getByRole('button', { name: 'Ẩn QR trên màn chiếu' }).click()
  await expect(
    screen.locator(pair('.projector footer img', '.uf-projector footer img'))
  ).toHaveCount(0)
  await shot(screen, 'projector-slide-1366', projection)
  const choose = async (n) => {
    if (mock)
      await p.locator('[data-action=teach-slide][data-id="' + n + '"]').click()
    else {
      const button = p
        .getByRole('navigation', { name: 'Dàn ý' })
        .getByRole('button')
        .nth(n - 1)
      await button.click()
      await expect(button).toHaveAttribute('aria-current', 'step')
    }
  }
  for (const n of [2, 3, 5, 6, 4]) await choose(n)
  for (const [width, height] of [
    [1366, 768],
    [390, 844],
    [320, 568],
  ]) {
    const g = await pageAt(width, height)
    if (mock) await go(g, 'join&session=demo-join-k24')
    else {
      await g.goto(invite)
      await g.getByRole('button', { name: 'Sinh viên', exact: true }).click()
    }
    await g.locator(door.input).waitFor()
    await shot(g, 'join-student-' + width, door)
    if (mock) {
      await go(g, 'guest')
      // Align the published set in this disposable reference tab with the real session.
      await g.evaluate(async () => {
        const m = await import('/model.js')
        m.changeRoom({ live: 4, published: [1, 2, 3, 4, 5, 6] })
      })
      await g.reload({ waitUntil: 'networkidle' })
    } else {
      await g.getByRole('button', { name: 'Guest', exact: true }).click()
      await g.getByRole('button', { name: 'Tham gia phòng' }).click()
    }
    await g.locator(audience.paper).waitFor()
    if (mock) {
      await expect(g.locator('.numbers button.current')).toHaveText('04')
    } else {
      await expect(
        g
          .getByRole('article')
          .getByRole('heading', { name: 'Sao Thổ và những vành đai' })
      ).toBeVisible()
      await expect(g.locator('.uf-page[aria-current]')).toHaveText('04')
    }
    await shot(g, 'guest-live-' + width, audience)
    if (mock) await g.locator('[data-action=prev]').click()
    else await g.getByRole('button', { name: 'Slide đã công bố trước' }).click()
    await g.locator(pair('.live-btn.return', '.uf-follow.reviewing')).waitFor()
    await g.locator(audience.paper).waitFor()
    await expect(g.locator(audience.paper + ' h2 em')).toHaveText(
      'hai hành tinh'
    )
    await shot(g, 'guest-review-' + width, audience)
  }
  if (errors.length) throw Error('pageerror: ' + errors.join(', '))
  await writeFile(
    join(out, 'measurements.json'),
    JSON.stringify(report, null, 2) + '\n'
  )
  if (phase === 'after') {
    const approved = JSON.parse(
      await readFile(join(out, '..', 'mockup', 'measurements.json'), 'utf8')
    )
    expect(Object.keys(report).sort()).toEqual(Object.keys(approved).sort())
    for (const [name, observed] of Object.entries(report)) {
      const original = approved[name]
      expect(observed.viewport, name).toEqual(original.viewport)
      expect(observed.content, name).toEqual(original.content)
      expect(observed.page[0], name).toBe(observed.viewport[0])
      if (original.boxes.paper) {
        const rect = observed.boxes.paper
        expect(rect, name).toBeTruthy()
        for (const [i, value] of original.boxes.paper.entries())
          expect(Math.abs(rect[i] - value), name).toBeLessThanOrEqual(2)
      }
    }
  }
  console.log(
    phase + ' · ' + Object.keys(report).length + ' captures with measurements'
  )
} finally {
  try {
    if (sid && hostPage) {
      await hostPage
        .getByRole('button', { name: 'Kết thúc phiên', exact: true })
        .click()
      await hostPage
        .getByRole('dialog')
        .getByRole('button', { name: 'Xác nhận kết thúc' })
        .click()
    }
  } finally {
    await browser.close()
    if (server && server.exitCode === null) {
      const ended = once(server, 'exit')
      server.kill()
      await ended
    }
  }
}
