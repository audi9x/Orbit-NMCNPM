import { test, expect } from '@playwright/test'
import { createRequire } from 'node:module'
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import pg from 'pg'

const decoder = createRequire(import.meta.url).resolve('jsqr')
async function capture(page, name) {
  if (!process.env.UI_CAPTURE_DIR) return
  await mkdir(process.env.UI_CAPTURE_DIR, { recursive: true })
  await page.screenshot({
    path: join(process.env.UI_CAPTURE_DIR, name + '.png'),
    animations: 'disabled',
  })
}
const slide = (page) =>
  page
    .getByRole('article', { name: 'Nội dung slide' })
    .first()
    .getByRole('heading')
async function fits(page) {
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth <= innerWidth &&
        document.documentElement.scrollHeight <= innerHeight + 1
    )
  ).toBe(true)
}
async function ratio(page) {
  for (const el of await page.locator('.uf-stage .slide').all()) {
    const box = await el.boundingBox()
    expect(box.width).toBeGreaterThan(80)
    expect(Math.abs(box.width - (box.height * 16) / 9)).toBeLessThan(2)
  }
}
async function drag(page, label, dx, dy) {
  const bar = page.getByRole('separator', { name: label }),
    box = await bar.boundingBox()
  const start = await bar.getAttribute('aria-valuenow')
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + dx, y + dy, { steps: 5 })
  await page.mouse.up()
  await expect(bar).not.toHaveAttribute('aria-valuenow', start)
}
test('US1–3 / UF · thư viện, Presenter, Projector và hai Guest trên cùng phiên thật', async ({
  browser,
}) => {
  test.setTimeout(140000)
  const desktop = await browser.newContext({
      viewport: { width: 1366, height: 768 },
    }),
    a = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    }),
    b = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const jsErrors = []
  function observe(page) {
    page.on('pageerror', (e) => jsErrors.push(e.name + ': ' + e.message))
    page.on('console', (m) => {
      if (
        m.type() === 'error' &&
        /hydrat|uncaught|Minified React error|chunkloaderror/i.test(m.text())
      )
        jsErrors.push(m.text())
    })
  }
  for (const ctx of [desktop, a, b]) ctx.on('page', observe)
  try {
    const p = await desktop.newPage()
    await p.goto(process.env.TEACHER_ORIGIN)
    await p.getByLabel('Email').fill(process.env.DEMO_EMAIL)
    await p
      .getByLabel('Mật khẩu', { exact: true })
      .fill(process.env.DEMO_PASSWORD)
    const library = p.waitForResponse(
      (r) => r.url().endsWith('/api/presentations') && r.status() === 200
    )
    await p.getByRole('button', { name: 'Đăng nhập', exact: true }).click()
    const decks = await (await library).json()
    await expect(p.locator('.deck-info h2')).toHaveText(decks.map((d) => d.title.normalize('NFC')))
    const cards = await p.locator('.uf-deck').evaluateAll(nodes => nodes.map(c => {
      const box = el => el.getBoundingClientRect()
      const cover = box(c.firstElementChild)
      return [box(c).y, box(c).height, cover.width, cover.height, box(c.querySelector('footer')).y]
    }))
    for (const [y,height,w,h,footer] of cards) {
      expect(Math.abs(w - h * 16 / 9)).toBeLessThan(1)
      for (const peer of cards.filter(c => Math.abs(c[0]-y)<1)) {
        expect(Math.abs(peer[1]-height)).toBeLessThan(1)
        expect(Math.abs(peer[4]-footer)).toBeLessThan(1)
      }
    }
    await expect(p.getByRole('button',{name:'Chỉnh sửa',exact:true})).toHaveCount(decks.length)
    await capture(p, 'dashboard')
    await p.getByRole('button', { name: 'Dạng bảng' }).click()
    await expect(p.getByRole('rowheader')).toHaveText(decks.map((d) => d.title))
    await expect(p.getByRole('button',{name:'Chỉnh sửa',exact:true})).toHaveCount(decks.length)
    await p.getByRole('searchbox').fill('Không trùng bài nào')
    await expect(p.getByText('Không tìm thấy bài giảng')).toBeVisible()
    await p.getByRole('button', { name: 'Xóa tìm kiếm' }).click()
    await p.getByRole('button', { name: 'Lớp học', exact: true }).click()
    await expect(p.getByRole('button',{name:'Tạo lớp'})).toBeVisible()
    await p.getByRole('button', { name: 'Bài giảng', exact: true }).click()
    await p
      .getByRole('row')
      .filter({
        has: p.getByRole('rowheader', { name: 'TicketBox', exact: true }),
      })
      .getByRole('button', { name: 'Trình chiếu', exact: true })
      .click()
    await p.getByRole('dialog').getByRole('button',{name:'Trình chiếu'}).click()
    await expect(slide(p)).toHaveText('TicketBox')
    await expect(
      p.getByRole('heading', { name: 'Ghi chú giảng viên' })
    ).toBeVisible()
    await expect(p.getByText('Trực tiếp', { exact: true })).toBeVisible()
    await fits(p)
    await ratio(p)
    await capture(p, 'presenter-1366')
    expect((await p.locator('.uf-session').boundingBox()).y).toBeLessThan(
      (await p.locator('.uf-next').boundingBox()).y
    )
    const opened = desktop.waitForEvent('page')
    await p.getByRole('button', { name: 'Mở màn chiếu' }).click()
    const screen = await opened
    await expect(slide(screen)).toHaveText('TicketBox')
    const qr = screen.getByRole('img', { name: 'Mã QR tham gia phiên' })
    await expect(qr).toBeVisible()
    const url = await p
      .getByRole('link', { name: 'Link tham gia' })
      .getAttribute('href')
    await screen.addScriptTag({ path: decoder })
    const scanned = await qr.evaluate(async (img) => {
      await img.decode()
      const canvas = document.createElement('canvas')
      canvas.width = img.naturalWidth
      canvas.height = img.naturalHeight
      const ctx = canvas.getContext('2d')
      ctx.drawImage(img, 0, 0)
      const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height)
      return window.jsQR(pixels.data, pixels.width, pixels.height)?.data
    })
    expect(scanned === url).toBe(true)
    await capture(screen, 'projector')
    const [g1, g2] = await Promise.all([a.newPage(), b.newPage()])
    await Promise.all([g1.goto(url), g2.goto(scanned)])
    await g1.getByRole('button', { name: 'Sinh viên', exact: true }).click()
    const mssv = g1.getByRole('combobox', { name: 'MSSV' }),
      original = await mssv.elementHandle()
    await mssv.fill('2312001')
    await expect(mssv).toBeFocused()
    expect(await original.evaluate((el) => el === document.activeElement)).toBe(
      true
    )
    await expect(g1.getByText('Phiên này không gắn danh sách lớp.')).toBeVisible()
    await expect(g1.getByLabel('Họ và tên')).toHaveValue('')
    await expect(
      g1.getByRole('button', { name: 'Tham gia phòng' })
    ).toBeDisabled()
    await capture(g1, 'join-student-mobile')
    await g1.getByRole('button', { name: 'Guest', exact: true }).click()
    await capture(g1, 'join-guest-mobile')
    for (const g of [g1, g2]) {
      await g.getByRole('button', { name: 'Tham gia phòng' }).click()
      await expect(slide(g)).toHaveText('TicketBox')
    }
    const note=p.getByRole('textbox',{name:'Nội dung ghi chú giảng viên'})
    const privateText='Giảng viên nhắc lại quỹ đạo.\nDừng ở ví dụ thứ hai.'
    await desktop.setOffline(true)
    await note.fill(privateText.split('\n')[0])
    await note.press('Enter')
    await p.keyboard.insertText(privateText.split('\n')[1])
    await expect(p.getByText(/Lưu thất bại/)).toBeVisible()
    await expect(note).toHaveValue(privateText)
    await desktop.setOffline(false)
    await p.locator('.session-note-editor').getByRole('button',{name:'Thử lại'}).click()
    await expect(p.locator('.session-note-editor')).toContainText('Đã lưu')
    await note.fill(privateText+' ✓')
    for (const mode of ['Tập trung', 'Chuẩn bị', 'Tiêu chuẩn']) {
      await p.getByRole('button', { name: mode, exact: true }).click()
      await fits(p)
      await ratio(p)
    }
    const choose = (title) =>
      p
        .getByRole('navigation', { name: 'Dàn ý' })
        .getByRole('button', { name: new RegExp(title) })
        .click()
    await drag(p, 'Chiều rộng cột phải', -80, 0)
    await drag(p, 'Chiều cao preview', 0, 55)
    await drag(p, 'Chiều cao ghi chú', 0, -40)
    await expect(note).toHaveValue(privateText+' ✓')
    await note.fill((privateText+'\n').repeat(70))
    expect(await note.evaluate(el=>el.scrollHeight>el.clientHeight)).toBe(true)
    await fits(p)
    await note.fill(privateText+' ✓')
    await p.getByRole('button',{name:'Thu gọn ghi chú'}).click()
    await p.getByRole('button',{name:'Hiện ghi chú'}).click()
    await p.getByRole('button',{name:'Mở rộng ghi chú'}).click()
    await expect(p.getByRole('dialog').getByRole('textbox')).toHaveValue(privateText+' ✓')
    await p.keyboard.press('Escape')
    await capture(p,'presenter-session-notes')
    const railValue = await p
      .getByRole('separator', { name: 'Chiều rộng cột phải' })
      .getAttribute('aria-valuenow')
    await p.reload()
    await expect(note).toHaveValue(privateText+' ✓')
    await expect(
      p.getByRole('separator', { name: 'Chiều rộng cột phải' })
    ).toHaveAttribute('aria-valuenow', railValue)
    await p.getByRole('separator', { name: 'Chiều cao ghi chú' }).press('Home')
    await p.getByRole('button', { name: 'Ẩn dàn ý' }).click()
    await expect(p.getByRole('navigation', { name: 'Dàn ý' })).toHaveCount(0)
    await p.getByRole('button', { name: 'Hiện dàn ý' }).click()
    const dialog = p.getByRole('dialog')
    for (const [width,height] of [[1280,720],[1440,900],[1920,1080],[1366,768]]) {
      await p.setViewportSize({width,height})
      const lines = await p.locator('.uf-outline .uf-number').evaluateAll(nodes => nodes.map(n => {
        const range=document.createRange(); range.selectNodeContents(n); return range.getClientRects().length
      }))
      expect(lines.length).toBeGreaterThan(1)
      expect(lines.every(n=>n===1)).toBe(true)
      const side=await p.locator('.uf-next article').boundingBox()
      await p.getByRole('button',{name:'Xem lớn slide kế tiếp'}).click()
      await expect(slide(dialog)).toHaveText('Chọn một ghế trống')
      const large=await dialog.locator('article').boundingBox()
      expect(large.width).toBeGreaterThan(side.width*2)
      expect(large.width).toBeGreaterThanOrEqual(Math.min(width,height*16/9)*0.80)
      expect(Math.abs(large.width-large.height*16/9)).toBeLessThan(2)
      if(width===1366) await capture(p,'next-large')
      if(width===1280) await dialog.getByRole('button',{name:'Đóng'}).click()
      else await p.keyboard.press('Escape')
    }
    for (const other of [screen, g1, g2])
      await expect(slide(other)).toHaveText('TicketBox')
    await expect(
      p.getByRole('button', { name: 'Xem lớn slide kế tiếp' })
    ).toBeFocused()
    await p.getByRole('button', { name: 'Xem mã QR' }).click()
    await expect(
      dialog.getByRole('img', { name: 'Mã QR tham gia phiên' })
    ).toBeVisible()
    for (const other of [screen, g1, g2])
      await expect(slide(other)).toHaveText('TicketBox')
    await p.keyboard.press('Escape')
    for (const tab of ['Chat', 'Quiz']) {
      await p.getByRole('button', { name: tab, exact: true }).click()
      if(tab==='Chat')await expect(p.getByRole('button',{name:'Chat phòng',exact:true})).toBeVisible()
      else await expect(p.getByRole('button',{name:'Quản lý Quiz'})).toBeVisible()
    }
    await p.getByRole('button', { name: 'Phiên', exact: true }).click()
    await p.getByRole('button', { name: 'Ẩn QR trên màn chiếu' }).click()
    await expect(qr).toBeHidden()
    await p.getByRole('button', { name: 'Hiện QR trên màn chiếu' }).click()
    await expect(qr).toBeVisible()
    const saveOnSwitch=p.waitForResponse(r=>r.url().endsWith('/notes')&&r.ok())
    await note.fill(privateText+' · chuyển slide')
    await p.getByRole('button', { name: 'Slide tiếp', exact: true }).click()
    await saveOnSwitch
    await expect(note).not.toHaveValue(privateText+' · chuyển slide')
    await choose('TicketBox')
    await expect(note).toHaveValue(privateText+' · chuyển slide')
    await choose('Chọn một ghế trống')
    await expect(slide(g1)).toHaveText('Chọn một ghế trống')
    await g1.getByRole('button', { name: /^Slide S1 ·/ }).click()
    await expect(slide(g1)).toHaveText('TicketBox')
    await choose('Khi nào A5')
    for (const page of [p, screen, g2])
      await expect(slide(page)).toHaveText('Khi nào A5 được giữ?')
    await expect(g2.locator('.uf-page')).toHaveText(['01', '02', '04'])
    await expect(g1.getByRole('button', { name: 'Về bài giảng' })).toHaveText(
      /04/
    )
    await expect(slide(g1)).toHaveText('TicketBox')
    await g1.reload()
    await expect(slide(g1)).toHaveText('TicketBox')
    await g1.getByRole('button', { name: 'Mở Focus toàn màn hình' }).click()
    await expect(g1.locator('.uf-guest.is-focus')).toBeVisible()
    await expect(slide(g1)).toHaveText('TicketBox')
    await g1.getByRole('button', { name: 'Phóng to slide' }).click()
    await expect(
      g1.getByRole('button', { name: 'Thu nhỏ slide' })
    ).toHaveAttribute('aria-pressed', 'true')
    await g1.getByRole('button', { name: 'Thu nhỏ slide' }).click()
    for (const viewport of [{width:320,height:568},{width:390,height:844}]) {
      await g1.setViewportSize(viewport)
      await g1.locator('.uf-focus-paper').tap()
      const arrows=await g1.locator('.uf-focus-arrows').boundingBox()
      const paper=await g1.locator('.uf-focus-paper').boundingBox()
      const follow=await g1.locator('.uf-focus-follow').boundingBox()
      expect(arrows.y).toBeGreaterThanOrEqual(paper.y+paper.height)
      expect(arrows.x+arrows.width).toBeLessThan(follow.x)
    }
    await capture(g1, 'guest-focus-mobile')
    await g1.getByRole('button', { name: 'Thoát Focus' }).click()
    await g1.getByRole('button', { name: 'Cài đặt phòng' }).click()
    await expect(g1.getByRole('dialog').getByRole('img')).toBeVisible()
    expect(
      (await g1.getByRole('dialog').getByRole('link').getAttribute('href')) ===
        url
    ).toBe(true)
    await capture(g1, 'guest-settings-mobile')
    const settings=g1.getByRole('dialog')
    await expect(settings).toContainText('2 người đã tham gia')
    for(const [width,height] of [[320,568],[820,1180],[1366,768],[390,844]]){
      await g1.setViewportSize({width,height})
      const sizes=await settings.locator('.room-settings-actions button').evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect().height))
      expect(sizes).toHaveLength(3)
      expect(Math.max(...sizes)-Math.min(...sizes)).toBeLessThan(1)
      expect(await settings.evaluate(n=>n.scrollWidth<=n.clientWidth+1 && n.scrollHeight<=n.clientHeight+1)).toBe(true)
      const qrBox=await settings.getByRole('img').boundingBox()
      expect(qrBox.x+qrBox.width).toBeLessThanOrEqual(width)
      expect(qrBox.y+qrBox.height).toBeLessThanOrEqual(height+1)
      await capture(g1,'viewer-settings-'+width)
    }
    await g1.keyboard.press('Escape')
    await a.setOffline(true)
    await choose('Chọn một ghế trống')
    await expect(slide(g2)).toHaveText('Chọn một ghế trống')
    await a.setOffline(false)
    await expect(g1.getByRole('button', { name: 'Về bài giảng' })).toHaveText(
      /02/,
      {
        timeout: 15000,
      }
    )
    await expect(slide(g1)).toHaveText('TicketBox')
    await g1.getByRole('button', { name: 'Về bài giảng' }).click()
    await expect(slide(g1)).toHaveText('Chọn một ghế trống')
    await b.setOffline(true)
    await choose('Từ ghế giữ đến vé')
    await expect(slide(g1)).toHaveText('Từ ghế giữ đến vé')
    await b.setOffline(false)
    await expect(slide(g2)).toHaveText('Từ ghế giữ đến vé', { timeout: 15000 })
    await expect(p.getByText('Đã hết bài')).toBeVisible()
    await expect(
      p.getByRole('button', { name: 'Slide tiếp', exact: true })
    ).toBeDisabled()
    await choose('Hai yêu cầu')
    await choose('Thời hạn')
    await expect(g2.locator('.uf-page')).toHaveCount(5)
    await expect(g1.locator('.uf-page')).toHaveCount(3)
    await ratio(g2)
    await fits(g2)
    await capture(g2, 'guest-desktop')
    await g2.getByRole('button', { name: 'Cài đặt phòng' }).click()
    await expect(g2.getByRole('dialog')).toBeVisible()
    await g2.keyboard.press('Escape')
    await g1.getByRole('button', { name: /^Slide S4 ·/ }).click()
    await expect(slide(g1)).toHaveText('Khi nào A5 được giữ?')
    await capture(g1, 'guest-review-mobile')
    for (const viewport of [
      { width: 320, height: 568 },
      { width: 844, height: 390 },
    ]) {
      await g1.setViewportSize(viewport)
      await fits(g1)
      await ratio(g1)
      await expect(g1.locator('.uf-page')).toHaveCount(3)
      if (viewport.width === 320) {
        const font = await g1
          .locator('.uf-stage .slide li')
          .first()
          .evaluate((el) => parseFloat(getComputedStyle(el).fontSize))
        expect(font).toBeGreaterThanOrEqual(13)
      }
    }
    for (const other of [screen, g1, g2])
      await expect(other.getByText('Ghi chú giảng viên')).toHaveCount(0)
    await p.getByRole('button', { name: 'Kết thúc phiên', exact: true }).click()
    await dialog.getByRole('button', { name: 'Xác nhận kết thúc' }).click()
    for (const other of [screen, g1, g2])
      await expect(
        other.getByRole('heading', { name: 'Phiên đã kết thúc.' })
      ).toBeVisible()
    expect(jsErrors).toEqual([])
  } finally {
    await Promise.all([desktop.close(), a.close(), b.close()])
  }
})

test('Dashboard · thư viện trống và bài mới của đúng giảng viên từ PostgreSQL', async ({
  page,
}) => {
  const db = new pg.Client({ connectionString: process.env.DATABASE_URL })
  const owner = randomUUID(),
    email = owner + '@example.invalid',
    deckId = randomUUID(),
    title = 'Bài kiểm tra ' + deckId.slice(0, 8)
  await db.connect()
  try {
    await db.query(
      'INSERT INTO users (user_id,email,password_hash) SELECT $1,$2,password_hash FROM users WHERE email=$3',
      [owner, email, process.env.DEMO_EMAIL]
    )
    await page.goto(process.env.TEACHER_ORIGIN)
    await page.getByLabel('Email').fill(email)
    await page
      .getByLabel('Mật khẩu', { exact: true })
      .fill(process.env.DEMO_PASSWORD)
    await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click()
    await expect(page.getByText('Chưa có bài giảng')).toBeVisible()
    await db.query(
      'INSERT INTO presentations (presentation_id,owner_id,title) VALUES ($1,$2,$3)',
      [deckId, owner, title]
    )
    const response = page.waitForResponse(
      (r) => r.url().endsWith('/api/presentations') && r.ok()
    )
    await page.reload()
    expect(await (await response).json()).toEqual([
      expect.objectContaining({
        id: deckId,
        title,
        slideCount: 0,
        canPresent: false,
      }),
    ])
    await expect(page.locator('.deck-info h2')).toHaveText([title])
    await page.route(
      '**/api/presentations',
      (r) => r.fulfill({ status: 503, json: { code: 'TEST_UNAVAILABLE' } }),
      { times: 1 }
    )
    await page.reload()
    await expect(
      page.getByRole('heading', { name: 'Chưa tải được thư viện' })
    ).toBeVisible()
    await page.getByRole('button', { name: 'Thử lại' }).click()
    await expect(page.locator('.deck-info h2')).toHaveText([title])
    await expect(page.getByRole('main')).not.toContainText('Studio giảng dạy')
    await expect(page.getByRole('main')).not.toContainText('Thư viện giảng dạy')
    const more=page.getByRole('button',{name:'Chi tiết '+title})
    const details=page.getByRole('dialog',{name:title,exact:true})
    const dialog=page.getByRole('dialog',{name:'Xóa bài giảng?',exact:true})
    await more.click()
    await details.getByRole('button',{name:'Xóa',exact:true}).click()
    await dialog.getByRole('button',{name:'Hủy'}).click()
    await expect(more).toBeVisible()
    await more.click()
    await details.getByRole('button',{name:'Xóa',exact:true}).click()
    await capture(page,'library-delete-confirmation')
    await dialog.getByRole('button',{name:'Xóa',exact:true}).click()
    await expect(page.getByText('Chưa có bài giảng')).toBeVisible()
    expect((await db.query('SELECT 1 FROM presentations WHERE presentation_id=$1',[deckId])).rowCount).toBe(0)
    await page.setViewportSize({width:390,height:844})
    await expect(page.getByRole('heading',{name:'Mở trên máy tính'})).toBeVisible()
    await page.getByRole('button', { name: 'Đăng xuất' }).click()
    await expect(page.getByLabel('Email')).toBeVisible()
    expect((await page.request.get(process.env.TEACHER_ORIGIN + '/api/presentations')).status()).toBe(401)
    await page.reload()
    await expect(page.getByLabel('Email')).toBeVisible()
  } finally {
    await db.end()
  }
})
