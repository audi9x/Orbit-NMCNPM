import { test, expect } from '@playwright/test'
test('Bài DEV đã duyệt · thư viện, preview Working, lời mời, trình chiếu Sao Thổ và Review', async ({
  browser,
}) => {
  const ctx = await browser.newContext({
      viewport: { width: 1366, height: 768 },
    }),
    audience = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    })
  const errors = []
  for (const c of [ctx, audience])
    c.on('page', (p) => p.on('pageerror', (e) => errors.push(e.name)))
  try {
    const p = await ctx.newPage()
    await p.goto(process.env.TEACHER_ORIGIN)
    await p.getByLabel('Email').fill(process.env.DEMO_EMAIL)
    await p
      .getByLabel('Mật khẩu', { exact: true })
      .fill(process.env.DEMO_PASSWORD)
    await p.getByRole('button', { name: 'Đăng nhập', exact: true }).click()
    const card = (title) =>
      p
        .locator('.uf-deck')
        .filter({ has: p.getByRole('heading', { name: title, exact: true }) })
    for (const title of [
      'Sóng và sự giao thoa',
      'Hình học trong tự nhiên',
      'Ánh sáng và quang phổ',
    ]) {
      const d = card(title)
      if (title !== 'Ánh sáng và quang phổ')
        await expect(d.getByRole('button', { name: 'Trình chiếu' })).toBeDisabled()
      await d.getByRole('button', { name: 'Xem trước' }).click()
      await expect(
        p.getByRole('dialog').locator('.sheet-slide .sheet-title')
      ).toHaveText(title)
      await p
        .getByRole('dialog')
        .getByRole('button', { name: 'Slide tiếp' })
        .click()
      await expect(
        p.getByRole('dialog').locator('.sheet-slide .sheet-title')
      ).toHaveText('Mục tiêu bài học')
      await p.keyboard.press('Escape')
    }
    await card('Khám phá Hệ Mặt Trời')
      .getByRole('button', { name: 'Trình chiếu' })
      .click()
    await p.getByRole('dialog').getByRole('button',{name:'Trình chiếu'}).click()
    const slide = p.locator('.uf-now .slide-art')
    await expect(slide.getByRole('heading')).toHaveAccessibleName(
      'Khám phá Hệ Mặt Trời'
    )
    expect(
      (await p.locator('.room-header').boundingBox()).height
    ).toBeLessThanOrEqual(51)
    await p.setViewportSize({ width: 1920, height: 1080 })
    await expect
      .poll(async () => (await p.locator('.host-rail').boundingBox()).width)
      .toBe(440)
    await p.getByRole('button', { name: 'Tập trung', exact: true }).click()
    const gridWidth = (await p.locator('.host-grid').boundingBox()).width
    await expect
      .poll(async () =>
        Math.abs(
          (await p.locator('.host-rail').boundingBox()).width - gridWidth * 0.2
        )
      )
      .toBeLessThan(2)
    await p.getByRole('button', { name: 'Tiêu chuẩn', exact: true }).click()
    await p.setViewportSize({ width: 1366, height: 768 })
    const panel=p.getByRole('separator',{name:'Chiều rộng cột phải'})
    for(const key of ['End','Home']) {
      await panel.press(key)
      const numbers=await p.locator('.uf-outline .uf-number').evaluateAll(nodes=>nodes.map(n=>{
        const r=document.createRange()
        r.selectNodeContents(n)
        return [n.textContent.trim(),r.getClientRects().length]
      }))
      expect(numbers).toEqual(Array.from({length:10},(_,i)=>[String(i+1).padStart(2,'0'),1]))
    }
    const session = new URL(p.url()).searchParams.get('s'),
      invite = await p
        .getByRole('link', { name: 'Link tham gia' })
        .getAttribute('href')
    const pop = ctx.waitForEvent('page')
    await p.getByRole('button', { name: 'Mở màn chiếu' }).click()
    const screen = await pop
    await expect(screen.locator('.projector')).toHaveCSS(
      'background-color',
      'rgb(16, 16, 28)'
    )
    await expect(screen.locator('.projector footer')).toHaveCSS(
      'color',
      'rgb(250, 248, 255)'
    )
    const g = await audience.newPage()
    const cover = g.waitForResponse((r) =>
      r.url().endsWith('/api/join/preview')
    )
    await g.goto(invite)
    expect(await (await cover).json()).toEqual({
      title: 'Khám phá Hệ Mặt Trời',
      theme: 'space',
      subject: 'Thiên văn học',
    })
    const privateDeck = await g.request.get(
      process.env.CLASS_ORIGIN + '/api/presentations/dev-051-waves/preview'
    )
    expect([401, 403]).toContain(privateDeck.status())
    await expect(g.locator('.auth-art h2')).toHaveText('Khám phá Hệ Mặt Trời')
    await g.getByRole('button', { name: 'Tham gia phòng' }).click()
    await expect(g.locator('.lesson-surface .planet')).toBeVisible()
    {
      const initialStage = await g.locator('.lesson-surface').boundingBox(),
        initialHeader = await g.locator('.guest-header').boundingBox()
      expect(Math.abs(initialStage.y - initialHeader.y - initialHeader.height - 7)).toBeLessThan(2)
    }
    await expect(g.locator('.lesson-viewer .uf-status')).toHaveCount(0)
    for (const viewport of [
      { width: 390, height: 844 },
      { width: 320, height: 568 },
    ]) {
      await g.setViewportSize(viewport)
      const stage = await g.locator('.lesson-surface').boundingBox(),
        header = await g.locator('.guest-header').boundingBox()
      expect(Math.abs(stage.y - header.y - header.height - 7)).toBeLessThan(2)
    }
    const denied = await g.request.get(
      process.env.CLASS_ORIGIN +
        '/api/sessions/' +
        session +
        '/slides/S8?role=guest'
    )
    expect(denied.status()).toBe(404)
    await p
      .getByRole('navigation', { name: 'Dàn ý' })
      .getByRole('button', { name: /Sao Thổ và những vành đai/ })
      .click()
    for (const a of [
      slide,
      screen.locator('.project-paper'),
      g.locator('.lesson-surface'),
    ]) {
      await expect(a.locator('h2')).toHaveAccessibleName(
        'Sao Thổ và những vành đai'
      )
      await expect(a.locator('p')).toContainText('Hàng tỉ mảnh băng và đá')
      expect(
        await a
          .locator('.planet')
          .evaluate((img) => img.complete && img.naturalWidth > 0)
      ).toBe(true)
    }
    await g.getByRole('button', { name: /^Slide S1 ·/ }).click()
    await expect(g.locator('.lesson-surface h2')).toHaveAccessibleName(
      'Khám phá Hệ Mặt Trời'
    )
    await expect(screen.locator('.project-paper h2')).toHaveAccessibleName(
      'Sao Thổ và những vành đai'
    )
    await g.getByRole('button', { name: 'Về bài giảng' }).click()
    await expect(g.locator('.lesson-surface h2')).toHaveAccessibleName(
      'Sao Thổ và những vành đai'
    )
    await p
      .getByRole('navigation', { name: 'Dàn ý' })
      .getByRole('button', { name: /Theo dấu Cassini/ })
      .click()
    for (const stage of [
      slide,
      g.locator('.lesson-surface'),
      screen.locator('.project-paper'),
    ]) {
      const title = stage.locator('h2')
      await expect(title).toHaveAccessibleName('Theo dấu Cassini')
      const excessEm = await title.evaluate(async (h) => {
        await document.fonts.ready
        const text = h.firstChild
        const index = text.textContent.indexOf('ấ')
        const range = document.createRange()
        range.setStart(text, index)
        range.setEnd(text, index + 1)
        const css = getComputedStyle(h)
        const ctx = document.createElement('canvas').getContext('2d')
        ctx.font = css.fontSize + ' ' + css.fontFamily
        const width =
          range.getBoundingClientRect().width -
          (parseFloat(css.letterSpacing) || 0)
        return (
          Math.abs(width - ctx.measureText('â').width) /
          parseFloat(css.fontSize)
        )
      })
      // A correctly shaped tone does not add the half-em advance of a spacing acute.
      expect(excessEm).toBeLessThan(0.16)
    }
    await p.getByRole('button', { name: 'Kết thúc phiên', exact: true }).click()
    await p.getByRole('button', { name: 'Xác nhận kết thúc' }).click()
    await expect(
      g.getByRole('heading', { name: 'Phiên đã kết thúc.' })
    ).toBeVisible()
    expect(errors).toEqual([])
  } finally {
    await Promise.all([ctx.close(), audience.close()])
  }
})
