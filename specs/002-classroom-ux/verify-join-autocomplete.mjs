import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { mkdir } from 'node:fs/promises'
import { chromium, expect } from '@playwright/test'

const base = process.env.UX_PREVIEW_URL || 'http://127.0.0.1:4173'
const demo = 'join&session=demo-join-k24'
const capture = process.argv.includes('--capture'),
  out = fileURLToPath(new URL('./captures/join-autocomplete/', import.meta.url))
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const groups = [],
  metrics = [],
  errors = []
async function check(label, fn) {
  await fn()
  groups.push(label)
  console.log('PASS ' + label)
}
async function context(w = 1366, h = 768, mobile = false) {
  const ctx = await browser.newContext({
    viewport: { width: w, height: h },
    isMobile: mobile,
    hasTouch: mobile,
    deviceScaleFactor: 1
  })
  ctx.setDefaultTimeout(6000)
  ctx.on('page', (p) => {
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
  })
  return ctx
}
const go = (p, view = demo) => p.goto(`${base}/?view=${view}`)
const input = (p) => p.locator('#join-code'),
  full = (p) => p.locator('#join-fullname'),
  opts = (p) => p.getByRole('option'),
  pop = (p) => p.locator('.join-popover')
const enter = (p) =>
  p.getByRole('button', { name: 'Tham gia phòng', exact: true })
const hint = (p) => p.locator('#join-code-hint')
async function shot(p, file) {
  if (!capture) return
  await p.evaluate(async () => {
    await document.fonts.ready
    await Promise.all([...document.images].map((i) => i.decode()))
  })
  await p.mouse.move(1, 1)
  await p.screenshot({ path: join(out, file + '.png') })
}
async function watch(p) {
  await input(p).focus()
  await input(p).evaluate((el) => {
    const audit = {
      input: el,
      form: el.form,
      blur: 0,
      focus: 0,
      composition: []
    }
    window.joinAudit = audit
    el.addEventListener('blur', () => audit.blur++)
    el.addEventListener('focus', () => audit.focus++)
    for (const type of ['compositionstart', 'compositionend'])
      el.addEventListener(type, () => audit.composition.push(type))
  })
}
async function geom(p) {
  return p.evaluate(() => {
    const rect = (selector) => {
      const e = document.querySelector(selector)
      if (!e?.getClientRects().length) return null
      const r = e.getBoundingClientRect()
      return {
        x: r.x,
        y: r.y,
        w: r.width,
        h: r.height,
        b: r.bottom,
        r: r.right
      }
    }
    const el = document.querySelector('#join-code'),
      audit = window.joinAudit
    return {
      code: rect('#join-code'),
      form: rect('#join-form'),
      popup: rect('.join-popover'),
      button: rect('#join-form [type=submit]'),
      art: rect('.auth-art'),
      viewTop: visualViewport.offsetTop,
      viewBottom: visualViewport.offsetTop + visualViewport.height,
      width: innerWidth,
      docW: document.documentElement.scrollWidth,
      scroll: scrollY,
      from: el.selectionStart,
      to: el.selectionEnd,
      focused: document.activeElement === el,
      same: el === audit.input && el.form === audit.form,
      blur: audit.blur,
      extraFocus: audit.focus
    }
  })
}
function assertEditing(m, from, to = from) {
  assert.ok(
    m.same && m.focused,
    'The same connected input and form must keep focus'
  )
  assert.deepEqual([m.from, m.to, m.blur, m.extraFocus], [from, to, 0, 0])
}
function assertPopup(m) {
  const d = m.popup
  assert.ok(
    d && d.h >= 44 && d.y >= m.viewTop - 1 && d.b <= m.viewBottom + 1,
    'Visible option height and viewport bounds'
  )
  assert.ok(Math.abs(d.x - m.code.x) < 1 && Math.abs(d.w - m.code.w) < 1)
  assert.ok(d.b <= m.code.y + 1 || d.y >= m.code.b - 1)
  assert.ok(
    d.b <= m.button.y + 1 || d.y >= m.button.b - 1,
    'Submit is unobstructed'
  )
  if (m.art)
    assert.ok(d.r <= m.art.x + 1, 'Desktop slide preview is unobstructed')
  assert.equal(m.docW, m.width)
}
const optionCodes = (p) => opts(p).locator('b').allTextContents()
async function seedClass(p, students, allowGuests = true) {
  return p.evaluate(
    async ({ students, allowGuests }) => {
      const { makeDeck, startSession } = await import('./product-data.js')
      return startSession(
        makeDeck('Buổi học kiểm thử'),
        { id: 'riêng-' + students.length, name: 'Lớp kiểm thử', students },
        allowGuests
      )
    },
    { students, allowGuests }
  )
}
try {
  if (capture) await mkdir(out, { recursive: true })
  for (const [w, h, mobile] of [
    [1366, 768, false],
    [1440, 900, false],
    [390, 844, true],
    [320, 568, true],
    [844, 390, true]
  ]) {
    const ctx = await context(w, h, mobile),
      p = await ctx.newPage()
    try {
      await go(p)
      const q = input(p)
      await check(
        `${w}×${h} · lọc, quyền riêng tư, focus, caret và overlay`,
        async () => {
          await expect(full(p)).toHaveValue('')
          assert.equal(await full(p).evaluate((el) => el.readOnly), true)
          await expect(enter(p)).toBeDisabled()
          await watch(p)
          const initial = await geom(p)
          await q.pressSequentially('SV')
          await expect(opts(p)).toHaveCount(0)
          await expect(p.locator('#join-options')).toBeEmpty()
          assertEditing(await geom(p), 2)
          await q.pressSequentially('00')
          await expect(opts(p)).toHaveCount(6)
          assert.deepEqual(await optionCodes(p), [
            'SV001',
            'SV002',
            'SV003',
            'SV004',
            'SV005',
            'SV006'
          ])
          await expect(q).not.toHaveAttribute('aria-activedescendant', /.+/)
          await expect(
            p.locator('#join-options [aria-selected=true]')
          ).toHaveCount(0)
          await expect(full(p)).toHaveValue('')
          const showing = await geom(p)
          assertEditing(showing, 4)
          assertPopup(showing)
          assert.equal(showing.form.h, initial.form.h)
          assert.equal(showing.code.y, initial.code.y)
          assert.equal(showing.scroll, initial.scroll)
          const minRow = await opts(p).evaluateAll((els) =>
            Math.min(...els.map((el) => el.getBoundingClientRect().height))
          )
          assert.ok(minRow >= 44)
          await q.evaluate((el) => el.setSelectionRange(2, 3))
          await q.press('ArrowRight')
          await q.press('ArrowLeft')
          const before = await geom(p)
          assertEditing(before, 2)
          await q.press('Escape')
          await expect(pop(p)).toBeHidden()
          await q.press('ArrowDown')
          await expect(opts(p).first()).toHaveAttribute('aria-selected', 'true')
          await q.press('Escape')
          await q.press('End')
          await q.press('Backspace')
          await q.press('0')
          await expect(pop(p)).toBeVisible()
          await shot(p, w + '-suggest')
          metrics.push({
            viewport: `${w}×${h}`,
            inputShift: showing.code.y - initial.code.y,
            formShift: showing.form.h - initial.form.h,
            minRow,
            candidates: 6,
            focusLosses: showing.blur
          })
        }
      )
      await check(
        `${w}×${h} · chọn một lần, tên chỉ đọc, gõ lại và khớp chính xác`,
        async () => {
          const choice = opts(p).filter({ hasText: 'SV002' })
          if (mobile) await choice.tap()
          else await choice.click()
          await expect(q).toHaveValue('SV002')
          await expect(full(p)).toHaveValue('Trần Khánh Linh')
          await expect(pop(p)).toBeHidden()
          await expect(hint(p)).toHaveText('MSSV hợp lệ.')
          await expect(p.locator('.join-check')).toBeVisible()
          await expect(enter(p)).toBeEnabled()
          await expect(p.locator('#join-form')).toBeVisible()
          const picked = await geom(p)
          assert.ok(
            picked.same && picked.extraFocus === 0,
            'Selection did not refocus or replace the control'
          )
          await expect(p.getByText(/Thông tin từ danh sách lớp/)).toContainText(
            'K24'
          )
          await shot(p, w + '-selected')
          await q.press('End')
          await q.press('Backspace')
          await expect(full(p)).toHaveValue('')
          await expect(enter(p)).toBeDisabled()
          await expect(pop(p)).toBeVisible()
          await q.fill('sv001')
          await expect(full(p)).toHaveValue('Nguyễn Minh Anh')
          await expect(enter(p)).toBeEnabled()
          await expect(q).toHaveValue('sv001')
          await q.press('Enter')
          await expect(p.locator('#join-form')).toBeVisible()
          await q.fill('SV999')
          await expect(p.locator('.join-message')).toHaveText(/Không tìm thấy/)
          await expect(enter(p)).toBeDisabled()
          await expect(full(p)).toHaveValue('')
        }
      )
    } finally {
      await ctx.close()
    }
  }
  const ctx = await context(390, 844, true),
    p = await ctx.newPage()
  try {
    await go(p)
    await check(
      'Sự kiện phòng từ tab khác giữ con trỏ và vùng chọn',
      async () => {
        const peer = await ctx.newPage()
        await go(peer)
        await p.bringToFront()
        await watch(p)
        const q = input(p)
        await q.fill('SV00')
        await q.evaluate((el) => el.setSelectionRange(1, 3))
        const before = await geom(p)
        await peer.evaluate(async () => {
          const { changeRoom, room } = await import('./model.js')
          changeRoom({ code: '2042', qr: !room().qr })
        })
        await expect(p.locator('[data-join-room]')).toHaveText('Phòng #2042')
        const now = await geom(p)
        assertEditing(now, 1, 3)
        assert.equal(now.form.h, before.form.h)
        assert.equal(now.code.y, before.code.y)
        await expect(q).toHaveValue('SV00')
        await expect(opts(p)).toHaveCount(6)
        await peer.close()
      }
    )
    await check(
      'IME qua Chrome giữ ký tự ghép và không chọn Enter trong composition',
      async () => {
        const q = input(p)
        await q.fill('')
        const cdp = await ctx.newCDPSession(p)
        await cdp.send('Input.imeSetComposition', {
          text: 'VĂ',
          selectionStart: 2,
          selectionEnd: 2
        })
        await expect(q).toHaveValue('VĂ')
        await expect(pop(p)).toBeHidden()
        await q.evaluate((el) =>
          el.dispatchEvent(
            new KeyboardEvent('keydown', {
              key: 'Enter',
              isComposing: true,
              bubbles: true
            })
          )
        )
        await expect(p.locator('#join-form')).toBeVisible()
        await cdp.send('Input.insertText', { text: 'VĂN' })
        await expect(q).toHaveValue('VĂN')
        assertEditing(await geom(p), 3)
        assert.deepEqual(await p.evaluate(() => window.joinAudit.composition), [
          'compositionstart',
          'compositionend'
        ])
        await cdp.detach()
      }
    )
    await check(
      'Viewport thu nhỏ khi nhập và vùng nhìn bị che chỉ ở phía dưới',
      async () => {
        const q = input(p)
        await q.fill('SV00')
        await p.setViewportSize({ width: 390, height: 345 })
        await expect
          .poll(() => p.evaluate(() => visualViewport.height))
          .toBe(345)
        await p.evaluate(
          () =>
            new Promise((r) =>
              requestAnimationFrame(() => requestAnimationFrame(r))
            )
        )
        assertPopup(await geom(p))
        assertEditing(await geom(p), 4)
        await p.setViewportSize({ width: 390, height: 844 })
        await expect
          .poll(() => p.evaluate(() => visualViewport.height))
          .toBe(844)
        // Model a keyboard overlay without changing the layout viewport or the input coordinates.
        await p.evaluate(() => {
          Object.defineProperty(visualViewport, 'height', {
            configurable: true,
            value: 315
          })
          visualViewport.dispatchEvent(new Event('resize'))
        })
        await expect
          .poll(() =>
            p
              .locator('.join-popover')
              .evaluate((el) => el.getBoundingClientRect().bottom)
          )
          .toBeLessThanOrEqual(315)
        const before = await geom(p)
        assertPopup(before)
        assertEditing(before, 4)
        await q.press('Backspace')
        await q.press('0')
        const after = await geom(p)
        assert.equal(after.code.y, before.code.y)
        assert.equal(after.scroll, before.scroll)
        assertEditing(after, 4)
        await p.evaluate(() => {
          delete visualViewport.height
          visualViewport.dispatchEvent(new Event('resize'))
        })
      }
    )
    await check(
      'Mất mạng giữ mã và focus, kết nối lại lọc giá trị mới nhất',
      async () => {
        const q = input(p)
        await q.fill('SV00')
        await ctx.setOffline(true)
        await expect(hint(p)).toContainText('Mất kết nối')
        await expect(enter(p)).toBeDisabled()
        await expect(opts(p)).toHaveCount(0)
        await q.press('2')
        await expect(q).toHaveValue('SV002')
        assertEditing(await geom(p), 5)
        await ctx.setOffline(false)
        await expect(full(p)).toHaveValue('Trần Khánh Linh')
        assertEditing(await geom(p), 5)
      }
    )
    await check('Bàn phím và danh sách cuộn riêng', async () => {
      const q = input(p)
      await q.fill('SV00')
      await q.press('Enter')
      await expect(full(p)).toHaveValue('')
      const before = await geom(p)
      await q.press('ArrowUp')
      await expect(opts(p).last()).toHaveAttribute('aria-selected', 'true')
      assert.ok(await pop(p).evaluate((el) => el.scrollTop > 0))
      assert.equal((await geom(p)).scroll, before.scroll)
      await q.press('ArrowUp')
      await expect(q).toHaveAttribute('aria-activedescendant', 'join-option-4')
      await q.press('Enter')
      await expect(full(p)).toHaveValue('Võ Quỳnh Chi')
      await q.press('Tab')
      await expect(enter(p)).toBeFocused()
      await expect(p.locator('#join-form')).toBeVisible()
    })
  } finally {
    await ctx.close()
  }
  const policy = await context(),
    page = await policy.newPage()
  try {
    const q = input(page)
    await check('Loading, lỗi danh sách và lớp trống', async () => {
      await go(page, demo + '&list=loading')
      await watch(page)
      await q.fill('SV00')
      await expect(page.locator('.join-message')).toContainText('Đang tải')
      await q.fill('SV01')
      await expect(opts(page)).toHaveCount(6)
      assert.deepEqual(await optionCodes(page), [
        'SV010',
        'SV011',
        'SV012',
        'SV013',
        'SV014',
        'SV015'
      ])
      assertEditing(await geom(page), 4)
      await go(page, demo + '&list=error')
      await q.fill('SV002')
      await expect(page.locator('.join-message')).toContainText('Chưa đọc được')
      await expect(enter(page)).toBeDisabled()
      await expect(full(page)).toHaveValue('')
      const empty = await seedClass(page, [], false)
      await go(page, 'join&session=' + empty)
      await q.fill('SV002')
      await expect(page.locator('.join-message')).toContainText(
        'chưa có sinh viên'
      )
      await expect(opts(page)).toHaveCount(0)
    })
    await check(
      'Chỉ dùng roster của phiên, xếp tiền tố trước kết quả chứa chuỗi, chặn chế độ Guest bị tắt',
      async () => {
        const id = await seedClass(
          page,
          [
            { code: 'XABC75', name: 'Sinh viên chứa chuỗi' },
            { code: 'ABC11', name: 'Sinh viên đầu mã' },
            { code: 'VĂN01', name: 'Nguyễn Văn An' }
          ],
          false
        )
        await go(page, 'join&as=guest&session=' + id)
        await expect(page.locator('[data-action=join-guest]')).toHaveCount(0)
        await q.fill('abc')
        assert.deepEqual(await optionCodes(page), ['ABC11', 'XABC75'])
        await q.fill('SV002')
        await expect(opts(page)).toHaveCount(0)
        await expect(full(page)).toHaveValue('')
        await q.fill('văn01')
        await expect(full(page)).toHaveValue('Nguyễn Văn An')
        await go(page)
        await q.fill('ABC11')
        await expect(full(page)).toHaveValue('')
        await expect(opts(page)).toHaveCount(0)
      }
    )
    await check(
      'Link mở ở hồ sơ độc lập dùng đúng roster mẫu hoặc báo thiếu danh sách tùy chỉnh',
      async () => {
        const visitor = await context(390, 844, true),
          phone = await visitor.newPage()
        try {
          const invite = () =>
            page.evaluate(
              async () => (await import('./invitation.js')).invitation()?.href
            )
          await go(page)
          const known = await invite()
          assert.equal(new URL(known).searchParams.get('size'), '50')
          await phone.goto(known)
          await input(phone).fill('SV002')
          await expect(full(phone)).toHaveValue('Trần Khánh Linh')
          const id = await seedClass(
            page,
            [
              { code: 'SV002', name: 'Tên tùy chỉnh của lớp' },
              { code: 'SV003', name: 'Sinh viên cùng lớp' }
            ],
            false
          )
          await go(page, 'join&session=' + id)
          await input(page).fill('SV002')
          await expect(full(page)).toHaveValue('Tên tùy chỉnh của lớp')
          const custom = await invite()
          assert.equal(new URL(custom).searchParams.get('session'), id)
          assert.equal(new URL(custom).searchParams.has('size'), false)
          assert.ok(!decodeURIComponent(custom).includes('Tên tùy chỉnh'))
          await phone.goto(custom)
          await input(phone).fill('SV002')
          await expect(phone.locator('.join-message')).toContainText(
            'chưa có danh sách lớp của phiên'
          )
          await expect(opts(phone)).toHaveCount(0)
          await expect(full(phone)).toHaveValue('')
          await expect(enter(phone)).toBeDisabled()
          await expect(phone.locator('[data-action=join-guest]')).toHaveCount(0)
        } finally {
          await visitor.close()
        }
      }
    )
    await check(
      'Tách chế độ Sinh viên và Guest, cho phòng mở nhập tên thủ công',
      async () => {
        await go(page)
        await q.fill('SV002')
        await page.locator('[data-action=join-guest]').click()
        await expect(q).toHaveCount(0)
        const name = page.locator('[name=name]')
        await expect(name).toHaveValue('')
        await name.fill('Khách thử nghiệm')
        await expect(page.locator('#join-options')).toHaveCount(0)
        await page.locator('[data-action=join-student]').click()
        await expect(q).toHaveValue('')
        await expect(full(page)).toHaveValue('')
        await go(page, 'join')
        await expect(q).toHaveCount(0)
        await expect(page.locator('#join-options')).toHaveCount(0)
        assert.equal(await name.evaluate((el) => el.readOnly), false)
        await page.locator('[name=code]').fill('OPEN01')
        await name.fill('Sinh viên phòng mở')
        await enter(page).click()
        await expect(page.locator('.guest-header')).toBeVisible()
      }
    )
    await check(
      'MSSV trùng, tham gia hợp lệ và tiếp tục đúng danh tính',
      async () => {
        await go(page)
        await q.fill('SV003')
        await enter(page).click()
        await expect(page.locator('#join-error')).toContainText(
          'MSSV đã đăng ký'
        )
        const members = () =>
          page.evaluate(async () => {
            const { roster } = await import('./model.js')
            return roster().length
          })
        const initial = await members()
        await q.fill('SV002')
        await expect(full(page)).toHaveValue('Trần Khánh Linh')
        await expect(page.locator('#join-error')).toBeEmpty()
        await enter(page).click()
        await expect(page.locator('.guest-header')).toBeVisible()
        await expect(page.locator('.lesson-surface .slide-art')).toBeVisible()
        assert.equal(await members(), initial + 1)
        const identity = () =>
          page.evaluate(async () => {
            const { myIdentity } = await import('./model.js')
            const { id, code, name } = myIdentity()
            return { id, code, name }
          })
        const who = await identity()
        assert.equal(who.code, 'sv002')
        assert.equal(who.name, 'Trần Khánh Linh')
        await go(page)
        await expect(page.locator('.resume')).toContainText('Trần Khánh Linh')
        await expect(q).toHaveCount(0)
        await page.locator('[data-action=resume]').click()
        await expect(page.locator('.guest-header')).toBeVisible()
        assert.deepEqual(await identity(), who)
        assert.equal(await members(), initial + 1)
      }
    )
  } finally {
    await policy.close()
  }
  assert.deepEqual(errors, [])
  console.log(
    JSON.stringify({
      chrome: browser.version(),
      groups: groups.length,
      errors: errors.length,
      metrics
    })
  )
} finally {
  await browser.close()
}
