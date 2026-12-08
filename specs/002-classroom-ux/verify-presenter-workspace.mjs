import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { mkdir } from 'node:fs/promises'
import { chromium, expect } from '@playwright/test'

const base = process.env.UX_PREVIEW_URL || 'http://127.0.0.1:4173'
const output = fileURLToPath(
  new URL('./captures/presenter-workspace/', import.meta.url)
)
const capture = process.argv.includes('--capture')
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const errors = [],
  checks = [],
  measurements = [],
  limits = []
const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } })
ctx.on('page', (page) => {
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
})
const p = await ctx.newPage()
ctx.setDefaultTimeout(6000)
const current = '.host-frame .slide-art',
  next = '.host-next .slide-art'
const layout = (key) => p.locator(`[data-layout="${key}"]:visible`)
const act = (key, page = p) => page.locator(`[data-action="${key}"]`)
const preset = (key) => p.locator(`[data-preset="${key}"]`).click()
const tab = (key) =>
  p.locator(`[data-action=host-tab][data-id="${key}"]`).click()
const split = (key) => p.locator(`[data-split="${key}"]`)
const goto = (page, view) => page.goto(`${base}/?view=${view}`)
const selectSlide = (n) =>
  p.locator(`[data-action=teach-slide][data-id="${n}"]`).click()
const near = (a, b, delta = 1) =>
  assert.ok(Math.abs(a - b) <= delta, `${a} vs ${b}`)
async function check(label, fn) {
  await fn()
  checks.push(label)
  console.log('PASS ' + label)
}
async function shot(name) {
  if (!capture) return
  await p.evaluate(async () => {
    await document.fonts.ready
    await Promise.all([...document.images].map((i) => i.decode()))
  })
  await p.mouse.move(1, 1)
  await p.screenshot({ path: join(output, name + '.png') })
}
async function drag(name, dx, dy) {
  const b = await split(name).boundingBox()
  assert.ok(b, 'Accessible handle ' + name)
  const x = b.x + b.width / 2,
    y = b.y + b.height / 2
  await p.mouse.move(x, y)
  await p.mouse.down()
  await p.mouse.move(x + dx, y + dy, { steps: 8 })
  await p.mouse.up()
}
async function dimensions() {
  return p.evaluate(() => {
    const rect = (selector) => {
      const el = document.querySelector(selector)
      if (!el || !el.getClientRects().length) return null
      const { x, y, width, height, bottom, right } = el.getBoundingClientRect()
      return { x, y, width, height, bottom, right }
    }
    return {
      w: innerWidth,
      h: innerHeight,
      docW: document.documentElement.scrollWidth,
      docH: document.documentElement.scrollHeight,
      scrollX,
      scrollY,
      header: rect('.room-header'),
      title: rect('.lesson-top'),
      outline: rect('.host-outline'),
      center: rect('.host-frame'),
      rail: rect('.host-rail'),
      notes: rect('.host-notes'),
      tools: rect('.host-controls'),
      tabs: rect('.host-tabs'),
      preview: rect('.host-next'),
      current: rect('.host-frame .slide-art'),
      next: rect('.host-next .slide-art'),
      prevButton: rect('[data-action=teach-prev]'),
      nextButton: rect('[data-action=teach-next]'),
      project: rect('.lesson-top a')
    }
  })
}
async function fits() {
  const m = await dimensions()
  assert.equal(m.docW, m.w)
  assert.equal(m.docH, m.h)
  assert.equal(m.scrollY, 0)
  assert.equal(m.scrollX, 0)
  for (const [name, b] of Object.entries(m)) {
    if (!b || typeof b !== 'object') continue
    assert.ok(
      b.x >= -1 &&
        b.y >= -1 &&
        b.right <= m.w + 1 &&
        b.bottom <= m.h + 1 &&
        b.height > 0 &&
        b.width > 0,
      `${name} outside ${m.w}×${m.h}`
    )
  }
  assert.ok(
    m.header.bottom <= m.title.y + 1 && m.title.bottom <= m.center.y + 1
  )
  assert.ok(!m.outline || m.outline.right <= m.center.x)
  assert.ok(
    m.center.right <= m.rail.x &&
      m.center.bottom <= m.notes.y &&
      m.tools.bottom <= m.preview.y &&
      m.tabs.bottom <= m.tools.bottom
  )
  assert.ok(
    m.current.x >= m.center.x &&
      m.current.right <= m.center.right &&
      m.current.y >= m.nextButton.bottom - 1 &&
      m.current.bottom <= m.center.bottom
  )
  near(m.current.width, (m.current.height * 16) / 9, 0.25)
  if (m.next) {
    near(m.next.width, (m.next.height * 16) / 9, 0.25)
    assert.ok(
      m.next.x >= m.preview.x &&
        m.next.right <= m.preview.right &&
        m.next.y >= m.preview.y &&
        m.next.bottom <= m.preview.bottom &&
        m.current.width > m.next.width
    )
  }
  const covered = await p
    .locator(
      '.lesson-top a,.host-presets button,[data-action=teach-prev],[data-action=teach-next],.host-tabs button,[data-layout=preview],[data-layout=notes]'
    )
    .evaluateAll((els) =>
      els
        .filter((el) => {
          const r = el.getBoundingClientRect()
          return !el.contains(
            document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
          )
        })
        .map((el) => el.textContent.trim())
    )
  assert.deepEqual(covered, [])
  return m
}
const snap = (page) =>
  page.evaluate(async () => {
    const { room, review } = await import('./model.js'),
      r = room()
    return {
      live: r.live,
      published: r.published,
      overlay: r.overlay,
      qr: r.qr,
      quiz: r.quiz,
      grant: r.guestResults,
      review: review()
    }
  })
try {
  if (capture) await mkdir(output, { recursive: true })
  await goto(p, 'presenter')
  await check('Header phiên và hàng tên bài', async () => {
    await expect(p.locator('.room-header')).toContainText(
      /Phòng #1024.*37 người.*Đang diễn ra/s
    )
    await expect(act('end')).toBeVisible()
    await expect(p.locator('.lesson-top h1')).toHaveText('Khám phá Hệ Mặt Trời')
    await expect(p.locator('body')).not.toContainText(
      'Presenter · Phiên đang diễn ra'
    )
    await expect(p.locator('.host-invite .join-qr')).toHaveCount(0)
  })
  for (const [w, h] of [
    [1280, 720],
    [1366, 768],
    [1440, 900],
    [1920, 1080]
  ]) {
    await p.setViewportSize({ width: w, height: h })
    for (const mode of ['standard', 'focus', 'prepare']) {
      await check(`${w}×${h} · ${mode}`, async () => {
        await preset(mode)
        const m = await fits()
        assert.equal(!!m.outline, mode !== 'focus')
        await expect(layout('notes')).toHaveAttribute(
          'aria-expanded',
          String(mode !== 'focus')
        )
        await expect(p.locator(`[data-preset=${mode}]`)).toHaveAttribute(
          'aria-pressed',
          'true'
        )
        measurements.push({
          w,
          h,
          mode,
          rail: m.rail.width,
          current: Math.round(m.current.width),
          currentH: Math.round(m.current.height),
          next: Math.round(m.next.width),
          nextH: Math.round(m.next.height),
          notes: m.notes.height
        })
        if (mode === 'standard' || w === 1366) await shot(`${mode}-${w}`)
      })
    }
    const [std, focus, prep] = measurements.slice(-3)
    assert.ok(
      focus.current > std.current &&
        prep.next > std.next &&
        prep.notes > std.notes
    )
  }
  await p.setViewportSize({ width: 1366, height: 768 })
  await preset('standard')
  await check('Kéo cạnh trái trong hai hướng và giữ Dàn ý', async () => {
    const a = await dimensions()
    await drag('rail', -105, 0)
    const b = await fits()
    assert.ok(
      b.rail.width >= a.rail.width + 100 &&
        b.next.width > a.next.width + 55 &&
        b.current.width < a.current.width &&
        b.outline
    )
    await drag('rail', 72, 0)
    assert.ok((await dimensions()).rail.width < b.rail.width - 65)
  })
  await check('Kéo ranh giới preview, giới hạn và nhấp đúp', async () => {
    const original = (await dimensions()).next.height
    await drag('preview', 0, -70)
    const larger = await fits()
    assert.ok(larger.next.height > original + 15)
    await shot('preview-expanded-1366')
    await drag('preview', 0, 230)
    const small = await fits()
    assert.ok(small.next.height < original - 20 && small.tabs.height > 20)
    await split('preview').dblclick()
    near((await dimensions()).next.height, original, 2)
    await split('preview').press('ArrowUp')
    assert.ok((await dimensions()).next.height > original + 6)
  })
  await check('Ẩn Dàn ý cấp chỗ cho slide và khôi phục độ rộng', async () => {
    await preset('standard')
    const a = await dimensions()
    await layout('outline').click()
    const b = await fits()
    assert.equal(b.outline, null)
    assert.ok(b.current.width > a.current.width + 55)
    await shot('outline-hidden-1366')
    await layout('outline').click()
    near((await dimensions()).outline.width, a.outline.width)
    await expect(p.locator('[aria-current=step]')).toHaveAttribute(
      'data-id',
      '4'
    )
  })
  await check('Notes gập, mở, kéo cao, trả diện tích cho slide', async () => {
    const initial = await dimensions(),
      text = await p.locator('#host-note-text').innerText()
    await drag('notes', 0, -160)
    const expanded = await fits()
    assert.ok(expanded.notes.height > initial.notes.height + 140)
    await shot('notes-expanded-1366')
    await layout('notes').click()
    assert.ok((await fits()).current.height > expanded.current.height + 35)
    await layout('notes').click()
    near((await dimensions()).notes.height, expanded.notes.height)
    await expect(p.locator('#host-note-text')).toHaveText(text)
  })
  await check(
    'Ghi nhớ sau tải lại và giới hạn khi thu nhỏ từ Desktop',
    async () => {
      await p.setViewportSize({ width: 1920, height: 1080 })
      await preset('prepare')
      await drag('rail', 90, 0)
      await drag('preview', 0, 70)
      await drag('notes', 0, -50)
      await layout('outline').click()
      const before = await fits()
      await p.reload()
      await p.locator(current).waitFor()
      const restored = await fits()
      for (const k of ['notes', 'preview', 'rail']) {
        near(restored[k].width, before[k].width)
        near(restored[k].height, before[k].height)
      }
      assert.equal(restored.outline, null)
      await expect(p.locator('[data-preset=prepare]')).toHaveAttribute(
        'aria-pressed',
        'true'
      )
      await p.setViewportSize({ width: 1280, height: 720 })
      await expect
        .poll(() => p.locator('.host-rail').evaluate((el) => el.offsetWidth))
        .toBeLessThan(restored.rail.width - 1)
      const laptop = await fits()
      assert.ok(
        laptop.rail.width < restored.rail.width && laptop.current.width > 500,
        `Rail ${restored.rail.width} → ${laptop.rail.width}, slide ${laptop.current.width}`
      )
      await p.reload()
      await p.locator(current).waitFor()
      await fits()
      await p.setViewportSize({ width: 1366, height: 768 })
      await preset('standard')
    }
  )
  await check(
    'Giới hạn cơ học của ba thanh chia trên cả bốn viewport',
    async () => {
      for (const [w, h] of [
        [1280, 720],
        [1366, 768],
        [1440, 900],
        [1920, 1080]
      ]) {
        await p.setViewportSize({ width: w, height: h })
        await preset('standard')
        await tab('chat')
        await split('rail').press('Home')
        const min = (await fits()).rail.width
        await split('rail').press('End')
        await split('preview').press('End')
        await split('notes').press('End')
        const m = await fits(),
          composer = await p.locator('#chat-form').boundingBox()
        assert.ok(
          composer.y >= m.tabs.bottom &&
            composer.y + composer.height <= m.tools.bottom + 1
        )
        assert.ok(
          m.current.height >= 299 && m.next.width > 200 && m.rail.width > min
        )
        limits.push({ w, min, max: m.rail.width })
      }
      await p.setViewportSize({ width: 1366, height: 768 })
      await preset('standard')
      await tab('session')
    }
  )
  const projector = await ctx.newPage(),
    guest = await ctx.newPage()
  await goto(projector, 'projector')
  await goto(guest, 'guest')
  await check('Hiện tại, kế tiếp, Notes, Dàn ý và biên cuối bài', async () => {
    const note = await p.locator('#host-note-text').innerText()
    await act('teach-next').click()
    await expect(p.locator(current)).toHaveAccessibleName(/^Slide 05/)
    await expect(p.locator(next)).toHaveAccessibleName(/^Slide 06/)
    await expect(p.locator('#host-note-text')).not.toHaveText(note)
    await expect(
      projector.locator('.project-paper .slide-art')
    ).toHaveAccessibleName(/^Slide 05/)
    await expect(guest.locator('.number.current')).toHaveText('05')
    await selectSlide(10)
    await expect(act('teach-next')).toBeDisabled()
    await expect(layout('preview')).toBeDisabled()
    await expect(p.locator('.host-next')).toContainText('slide cuối')
    await expect(p.locator(next)).toHaveCount(0)
    await selectSlide(1)
    await expect(act('teach-prev')).toBeDisabled()
    await selectSlide(4)
    await act('teach-prev').click()
    await act('teach-next').click()
    await expect(p.locator(current)).toHaveAccessibleName(/^Slide 04/)
    await expect(p.locator('#host-note-text')).toHaveText(note)
  })
  await check(
    'Xem lớn riêng giữ Review, Projector và tập công bố',
    async () => {
      await act('prev', guest).click()
      await guest.locator('[data-action=pick][data-id="1"]').click()
      await act('teach-next').click()
      await expect(
        projector.locator('.project-paper .slide-art')
      ).toHaveAccessibleName(/^Slide 05/)
      const state = await snap(p),
        guestState = await snap(guest),
        before = await dimensions()
      assert.ok(
        !state.published.includes(6),
        'Previewing a slide the room has never published'
      )
      await layout('preview').click()
      const dlg = p.getByRole('dialog')
      await expect(dlg.locator('.slide-art')).toHaveAccessibleName(/^Slide 06/)
      const lg = await dlg.locator('.slide-art').boundingBox()
      near(lg.width, (lg.height * 16) / 9)
      assert.ok(lg.width > before.next.width * 2)
      await shot('preview-large-1366')
      assert.deepEqual(await snap(p), state)
      assert.deepEqual(await snap(guest), guestState)
      await expect(
        projector.locator('.project-paper .slide-art')
      ).toHaveAccessibleName(/^Slide 05/)
      await expect(guest.locator('.number.current')).toHaveText('01')
      await expect(
        guest.locator('[data-action=pick][data-id="6"]')
      ).toHaveCount(0)
      await p.keyboard.press('Escape')
      await expect(layout('preview')).toBeFocused()
      near((await dimensions()).rail.width, before.rail.width)
      for (const page of [guest, projector])
        await expect(
          page.locator('.host-next,.host-note-text,.host-private-dialog')
        ).toHaveCount(0)
    }
  )
  await check(
    'QR riêng, copy đúng link, công bố QR và bật/tắt chân slide',
    async () => {
      const state = await snap(p),
        link = await p.locator('.host-invite a').getAttribute('href')
      assert.equal(new URL(link).searchParams.get('session'), 'classroom-1024')
      await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], {
        origin: new URL(base).origin
      })
      await p.bringToFront()
      await layout('copy').click()
      assert.equal(await p.evaluate(() => navigator.clipboard.readText()), link)
      await layout('qr').click()
      const dlg = p.getByRole('dialog')
      await expect(dlg.locator('#host-join-url')).toHaveValue(link)
      await p.addScriptTag({
        path: createRequire(import.meta.url).resolve('jsqr')
      })
      assert.equal(
        await dlg.locator('img').evaluate(async (img) => {
          await img.decode()
          const cv = document.createElement('canvas')
          cv.width = img.naturalWidth
          cv.height = img.naturalHeight
          const gc = cv.getContext('2d')
          gc.drawImage(img, 0, 0)
          return window.jsQR(
            gc.getImageData(0, 0, cv.width, cv.height).data,
            cv.width,
            cv.height
          )?.data
        }),
        link
      )
      assert.deepEqual(await snap(p), state)
      await expect(projector.locator('.projection-invite')).toHaveCount(0)
      await shot('qr-private-1366')
      await dlg.locator('[data-private=close]').click()
      await layout('qr').click()
      await dlg.locator('[data-private=project]').click()
      await expect(
        projector.locator('.projection-invite .join-qr')
      ).toBeVisible()
      await act('qr-stage').click()
      await expect(projector.locator('.project-paper .slide-art')).toBeVisible()
      await act('qr-toggle').click()
      await expect(projector.locator('footer .join-qr')).toHaveCount(0)
      await act('qr-toggle').click()
      await expect(projector.locator('footer .join-qr')).toHaveCount(1)
      await p.locator('[data-fold=members] summary').click()
      await expect(p.locator('.host-tools .roster-list')).toBeVisible()
      const roster = p.locator('.host-tools .roster-list')
      assert.ok(
        await roster.evaluate((el) => el.clientHeight >= el.scrollHeight - 1),
        'One scrolling surface for the session'
      )
      await roster.locator('li').last().scrollIntoViewIfNeeded()
      await expect
        .poll(() => p.locator('.host-tools').evaluate((el) => el.scrollTop))
        .toBeGreaterThan(20)
      await p.locator('[data-fold=reactions] summary').click()
      await expect(p.locator('[data-fold=reactions] p')).toContainText(
        'đã hiểu'
      )
      assert.ok(
        await p.locator('.host-tools').evaluate((el) => el.scrollTop > 0)
      )
      await fits()
    }
  )
  await check(
    'Chat hai chiều và bản nháp qua kéo, preset và chuyển thẻ',
    async () => {
      await tab('chat')
      await p.locator('#chat-text').fill('Bản nháp dành cho lớp')
      await drag('rail', -75, 0)
      await drag('preview', 0, -65)
      await preset('prepare')
      await expect(p.locator('#chat-text')).toHaveValue('Bản nháp dành cho lớp')
      await tab('session')
      await tab('chat')
      await expect(p.locator('#chat-text')).toHaveValue('Bản nháp dành cho lớp')
      await guest.locator('.class-controls [data-action=toggle-qa]').click()
      await p.locator('#chat-form button').click()
      await expect(guest.locator('.chat-log')).toContainText(
        'Bản nháp dành cho lớp'
      )
      await guest.locator('#chat-text').fill('Em đã nhận được')
      await guest.locator('#chat-form button').click()
      await expect(p.locator('.chat-log')).toContainText('Em đã nhận được')
      await fits()
    }
  )
  await check(
    'Quiz, thống kê riêng và quyền công bố khi đổi bố cục',
    async () => {
      await tab('quiz')
      await act('quiz-open').click()
      const before = await snap(p)
      await preset('focus')
      await drag('rail', -80, 0)
      await drag('preview', 0, -70)
      await expect(act('quiz-close')).toBeVisible()
      assert.deepEqual(await snap(p), before)
      await act('host-report').click()
      await expect(p.getByRole('dialog').locator('.report-body')).toBeVisible()
      await expect(projector.locator('.projection-layer')).toHaveCount(0)
      await p.keyboard.press('Escape')
      await act('quiz-close').click()
      await act('share-results').click()
      await expect(projector.locator('.answer-row')).toHaveCount(4)
      assert.equal((await snap(guest)).grant, false)
      await act('guest-grant').click()
      assert.equal((await snap(guest)).grant, true)
      await act('hide-overlay').click()
      await fits()
    }
  )
  await check('Kết thúc phiên đúng ba màn hình', async () => {
    await act('end').click()
    await p.locator('#dialog form .primary').click()
    for (const page of [p, projector, guest])
      await expect(page.locator('h1')).toHaveText('Phiên đã kết thúc')
  })
  await check('Bài soạn 48 slide, Notes dài và cuộn nội bộ', async () => {
    const session = await p.evaluate(async () => {
      const { startSession, makeDeck } = await import('./product-data.js')
      const deck = makeDeck('Quan sát Sao Thổ', 48, 'space')
      deck.slides[0].title = 'Đọc bóng đổ trên vành đai'
      const discussion = [
        'Mời lớp quan sát phần vành đai khuất sáng. Cho sinh viên một phút mô tả hình dạng của bóng đổ.',
        'Hỏi từng nhóm nguồn sáng nằm ở phía nào. Yêu cầu chỉ ra một chi tiết trên hình để giải thích lựa chọn.',
        'So sánh dự đoán với hướng của bóng trên đám mây. Ghi lại hai cách giải thích để thảo luận trước khi chuyển slide.'
      ]
      deck.notes[deck.slides[0].slideId] = Array.from(
        { length: 15 },
        (_, i) => discussion[i % discussion.length]
      ).join('\n\n')
      return startSession(deck, null, true)
    })
    await goto(p, 'presenter&session=' + encodeURIComponent(session))
    await preset('standard')
    await expect(p.locator(current)).toHaveClass(/sheet-slide/)
    await expect(p.locator(next)).toHaveClass(/sheet-slide/)
    await drag('notes', 0, -145)
    await shot('notes-authored-1366')
    for (const selector of ['.host-outline nav', '#host-note-text']) {
      const area = p.locator(selector)
      await area.hover()
      await p.mouse.wheel(0, 380)
      await expect
        .poll(() => area.evaluate((el) => el.scrollTop))
        .toBeGreaterThan(40)
    }
    await fits()
    await selectSlide(48)
    await expect(p.locator('.host-next')).toContainText('slide cuối')
    await expect(p.locator('#host-note-text')).toContainText('Chưa có ghi chú')
    await selectSlide(1)
    await expect(p.locator('#host-note-text')).toContainText(
      'vành đai khuất sáng'
    )
  })
  assert.deepEqual(errors, [])
  console.log(
    JSON.stringify({
      chrome: browser.version(),
      groups: checks.length,
      errors: errors.length,
      measurements,
      limits
    })
  )
} finally {
  await browser.close()
}
