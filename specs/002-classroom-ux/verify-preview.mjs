import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { chromium, expect } from '@playwright/test'
import { checksBeyond } from './verify-studio.mjs'
const entry = process.env.UX_PREVIEW_URL || 'http://127.0.0.1:4173'
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const errors = [],
  urls = new Set(),
  checks = [],
  measurements = []
function passed(s) {
  checks.push(s)
  console.log('PASS ' + s)
}
const tested = async (label, fn) => {
  await fn()
  passed(label)
}
const cmd = (p, k, id) =>
  p.locator(`[data-cmd="${k}"]${id == null ? '' : `[data-id="${id}"]`}`)
const act = (p, k, id) =>
  p.locator(
    `button[data-action="${k}"]${id == null ? '' : `[data-id="${id}"]`}`
  )
const btn = (p, name) => p.getByRole('button', { name, exact: true })
const link = (p, name) => p.getByRole('link', { name, exact: true })
const contained = async (p, sel) => {
  const box = await p.locator(sel).boundingBox()
  assert.ok(
    box && box.x >= -1 && box.x + box.width <= p.viewportSize().width + 1,
    sel
  )
  return box
}
function monitor(ctx) {
  ctx.on('page', (p) => p.on('pageerror', (e) => errors.push(e.message)))
  ctx.on('request', (r) => urls.add(new URL(r.url()).origin))
}
async function decoded(p) {
  await p.addScriptTag({ path: createRequire(import.meta.url).resolve('jsqr') })
  const qr = p.locator('.join-qr')
  await qr.evaluate((img) => img.decode())
  const pixels = await qr.screenshot()
  return p.evaluate(async (png) => {
    const img = new Image()
    img.src = 'data:image/png;base64,' + png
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
  }, pixels.toString('base64'))
}
try {
  const ctx = await browser.newContext({
    viewport: { width: 1366, height: 768 }
  })
  monitor(ctx)
  const p = await ctx.newPage()
  p.setDefaultTimeout(5500)
  const config = await ctx.request.get(entry + '/preview-origin.js')
  const publicOrigin = JSON.parse((await config.text()).split(' = ')[1])
  assert.ok(
    publicOrigin &&
      !['127.0.0.1', 'localhost', '[::1]'].includes(
        new URL(publicOrigin).hostname
      )
  )
  const base = publicOrigin,
    go = async (page, view) => {
      await page.goto(`${base}/?view=${view}`)
      await page.locator('#app > *').first().waitFor()
    }
  let groupId, manualId, deckId, roomId, guest, project, joinURL
  await tested('01 · Login mẫu → Dashboard', async () => {
    await go(p, 'login')
    await p.locator('.login-submit').click()
    await expect(p.locator('.deck-card')).toHaveCount(4)
    await expect(p.locator('.teacher-nav nav a')).toHaveCount(4)
  })
  await tested(
    '02 · Tạo lớp, xem trước, kiểm tra và xác nhận đúng 50 từ Excel',
    async () => {
      await link(p, 'Lớp học').click()
      await cmd(p, 'new-class').click()
      await p.locator('dialog input').fill('Vật lý · 50 sinh viên')
      await btn(p, 'Lưu lớp').click()
      await p.waitForURL(/view=roster/)
      groupId = new URL(p.url()).searchParams.get('class')
      await link(p, 'Import Excel').click()
      await cmd(p, 'sample-file').click()
      await cmd(p, 'analyze-file').click()
      await cmd(p, 'validate').click()
      await expect(p.locator('.import-rows tbody tr')).toHaveCount(50)
      await cmd(p, 'confirm-import').click()
      await link(p, 'Xem danh sách lớp').click()
      await expect(p.locator('.p-table tbody tr')).toHaveCount(50)
    }
  )
  await tested('03 · Tạo bài Working trước khi mở phiên', async () => {
    await link(p, 'Bài giảng').click()
    await cmd(p, 'create').click()
    await p.locator('dialog input').fill('Các hành tinh')
    await btn(p, 'Tạo bản Working').click()
    await p.waitForURL(/view=editor/)
    manualId = new URL(p.url()).searchParams.get('deck')
    await cmd(p, 'sources').click()
  })
  await tested(
    '04 · AI lỗi → thử lại → chỉnh đề cương → chấp nhận vào Editor chung',
    async () => {
      await p.locator('dialog [data-source=ai]').click()
      await p.locator('[name=title]').fill('Các hành tinh')
      await p
        .locator('[name=objective]')
        .fill('Đọc quỹ đạo và nhận biết các vành đai.')
      await p.locator('[name=failure]').check()
      await btn(p, 'Tạo bản nháp').click()
      await cmd(p, 'retry-ai').click()
      await p.locator('[data-outline="0"]').fill('Các vành đai')
      await cmd(p, 'accept-draft').click()
      await p.waitForURL(/view=editor/)
      deckId = new URL(p.url()).searchParams.get('deck')
      assert.equal(deckId, manualId)
      await expect(p.locator('.canvas-wrap')).toContainText('Các vành đai')
    }
  )
  await tested(
    '05 · Editor sửa nội dung, kéo và resize, undo/redo, ghi chú và lưu',
    async () => {
      const body = p.locator('[data-prop=text]')
      await body.fill('Quan sát những vành đai sáng.')
      await body.press('Tab')
      await expect(p.locator('.canvas-wrap')).toContainText(
        'Quan sát những vành đai sáng.'
      )
      await cmd(p, 'add-shape').click()
      const obj = p.locator('.canvas-wrap .is-selected')
      const box = await obj.boundingBox()
      await p.mouse.move(box.x + 10, box.y + 12)
      await p.mouse.down()
      await p.mouse.move(box.x + 40, box.y - 12, { steps: 5 })
      await p.mouse.up()
      const moved = await obj.boundingBox()
      assert.ok(moved.x > box.x + 15)
      const handle = await p
        .locator('.canvas-wrap .resize-handle')
        .boundingBox()
      await p.mouse.move(handle.x + 4, handle.y + 4)
      await p.mouse.down()
      await p.mouse.move(handle.x + 27, handle.y + 18, { steps: 4 })
      await p.mouse.up()
      assert.ok((await obj.boundingBox()).width > moved.width + 10)
      await cmd(p, 'undo').click()
      await cmd(p, 'redo').click()
      await p
        .locator('[data-field=notes]')
        .fill('Chỉ giảng viên nhìn thấy dòng kiểm thử này.')
      await p.locator('[data-field=notes]').press('Tab')
      await cmd(p, 'save').click()
      await expect(p.locator('.editor-title')).not.toContainText('chưa lưu')
    }
  )
  await tested('06 · Preview, niêm phong và giữ snapshot', async () => {
    await cmd(p, 'preview').click()
    await p.locator('[data-preview-next]').click()
    await p.locator('dialog [data-dismiss]').click()
    await cmd(p, 'seal').click()
    await btn(p, 'Xác nhận niêm phong').click()
    await expect(p.locator('.editor-header .p-badge')).toHaveText('Sealed')
    await expect(p.locator('[data-field=slide-title]')).toBeDisabled()
  })
  await tested('07 · Mở phiên từ bản Sealed gắn đúng lớp', async () => {
    await cmd(p, 'present').click()
    await p.locator('dialog select').selectOption(groupId)
    await btn(p, 'Mở Presenter').click()
    await p.waitForURL(/view=presenter/)
    roomId = new URL(p.url()).searchParams.get('session')
    assert.ok(roomId)
    await expect(p.locator('.host-invite')).toContainText('50 sinh viên')
  })
  await tested('08 · Projector giải mã QR đúng link LAN và phiên', async () => {
    const popup = ctx.waitForEvent('page')
    await link(p, 'Mở Projector').click()
    project = await popup
    await project.waitForLoadState()
    joinURL = await decoded(project)
    assert.equal(new URL(joinURL).origin, base)
    assert.equal(new URL(joinURL).searchParams.get('session'), roomId)
    assert.equal(
      await p.locator('.host-invite a').getAttribute('href'),
      joinURL
    )
    await expect(project.locator('button,textarea')).toHaveCount(0)
  })
  await tested(
    'QR trên hồ sơ độc lập chỉ chuyển slide đã chia sẻ',
    async () => {
      const separate = await browser.newContext({
        viewport: { width: 390, height: 844 }
      })
      monitor(separate)
      try {
        const phone = await separate.newPage()
        await phone.goto(joinURL)
        await expect(phone.locator('.fixture-note')).toContainText(
          'slide được chia sẻ'
        )
        await phone.locator('[name=code]').fill('SV001')
        await expect(phone.locator('#join-fullname')).toHaveValue(
          'Nguyễn Minh Anh'
        )
        await btn(phone, 'Tham gia phòng').click()
        await expect(phone.locator('.lesson-surface')).toContainText(
          'Các hành tinh'
        )
        await expect(phone.locator('.number')).toHaveCount(1)
        assert.ok(!joinURL.includes('Chỉ giảng viên'))
        await expect(phone.locator('body')).not.toContainText('Chỉ giảng viên')
      } finally {
        await separate.close()
      }
    }
  )
  await tested(
    '09 · Guest Mobile đối chiếu MSSV và xác nhận danh tính',
    async () => {
      guest = await ctx.newPage()
      await guest.setViewportSize({ width: 390, height: 844 })
      await guest.goto(joinURL)
      const code = guest.locator('[name=code]')
      await code.fill('KHONG-CO')
      await expect(guest.locator('.join-message')).toHaveText(
        'Không tìm thấy MSSV trong danh sách lớp.'
      )
      await expect(btn(guest, 'Tham gia phòng')).toBeDisabled()
      await code.fill('SV001')
      await expect(guest.locator('#join-fullname')).toHaveValue(
        'Nguyễn Minh Anh'
      )
      await btn(guest, 'Tham gia phòng').click()
      await expect(guest.locator('.guest-header')).toContainText(
        'Các hành tinh'
      )
    }
  )
  await tested('10 · Guest mở lại QR và link cùng phiên', async () => {
    await act(guest, 'settings').click()
    await act(guest, 'room-info').click()
    assert.equal(await decoded(guest), joinURL)
    assert.equal(await guest.locator('#room-link').inputValue(), joinURL)
    await act(guest, 'close-utility').click()
  })
  await tested(
    '11–12 · Follow, Review và Về LIVE cho cả ba vai trò',
    async () => {
      await act(p, 'teach-next').click()
      await expect(guest.locator('.number.current')).toHaveText('02')
      await act(guest, 'pick', 1).click()
      await act(p, 'teach-next').click()
      await expect(guest.locator('.number.current')).toHaveText('01')
      await expect(
        project.locator('.project-paper>.slide-art')
      ).toHaveAccessibleName(/^Slide 3/)
      await act(guest, 'live').click()
      await expect(guest.locator('.number.current')).toHaveText('03')
    }
  )
  await tested('13 · Chat, emoji, ghim, khóa, xóa và Hỏi riêng', async () => {
    await act(guest, 'settings').click()
    await act(guest, 'toggle-qa').click()
    await guest.locator('#chat-text').fill('Tin nhắn từ SV001')
    await guest.locator('#chat-form button').click()
    const row = guest
      .locator('.chat-row')
      .filter({ hasText: 'Tin nhắn từ SV001' })
    await row.locator('[data-emoji="0"]').click()
    await expect(row.locator('[data-emoji="0"]')).toHaveText('👍 1')
    await act(p, 'host-tab', 'chat').click()
    const hostRow = p
      .locator('.chat-row')
      .filter({ hasText: 'Tin nhắn từ SV001' })
    await hostRow.locator('[data-action=msg-pin]').click()
    await expect(row).toContainText('Đã ghim')
    await act(p, 'msg-lock').click()
    await expect(guest.locator('#chat-text')).toBeDisabled()
    await act(guest, 'chat-private').click()
    await guest.locator('#chat-text').fill('Câu hỏi riêng về chuyển động')
    await guest.locator('#chat-form button').click()
    await act(p, 'chat-private').click()
    const q = p
      .locator('.chat-row')
      .filter({ hasText: 'Câu hỏi riêng về chuyển động' })
    await q.locator('[data-action=reply]').click()
    await p
      .locator('dialog textarea')
      .fill('Chúng ta sẽ xem lại ở slide tiếp theo.')
    await p.locator('dialog form .primary').click()
    await expect(guest.locator('.private-reply')).toContainText(
      'slide tiếp theo'
    )
    await expect(project.locator('body')).not.toContainText('Câu hỏi riêng')
    await act(p, 'chat-public').click()
    await hostRow.locator('[data-action=msg-delete]').click()
    await act(guest, 'close-panel').click()
  })
  await tested('14–15 · Mời khi đang Review, trả lời và nộp Quiz', async () => {
    await act(guest, 'pick', 1).click()
    await act(p, 'host-tab', 'quiz').click()
    await act(p, 'quiz-open').click()
    await expect(guest.locator('.quiz-invite')).toBeVisible()
    await expect(guest.locator('.quiz-surface')).toHaveCount(0)
    await act(guest, 'join-quiz').click()
    await act(guest, 'choose', 1).click()
    await act(guest, 'question-next').click()
    await act(guest, 'choose', 2).click()
    await act(guest, 'submit-quiz').click()
    await expect(guest.locator('.quiz-content')).toContainText('Đã nhận bài')
    await expect(guest.locator('[data-action=choose]')).toHaveCount(0)
  })
  await tested('16 · Đóng Quiz và giữ kín đáp án trước công bố', async () => {
    await act(p, 'quiz-close').click()
    await expect(guest.locator('.quiz-content')).not.toContainText(
      'Đáp án đúng'
    )
    await act(guest, 'close-quiz').click()
    await act(guest, 'settings').click()
    await act(guest, 'history').click()
    await act(guest, 'round-detail', 'current').click()
    await expect(guest.locator('.utility-content')).toContainText(
      'Chờ giảng viên'
    )
    await expect(guest.locator('.utility-content')).not.toContainText(
      'Đáp án đúng'
    )
  })
  await tested(
    '17–18 · Biểu đồ, mẫu số và thứ hạng xác định; mở báo cáo riêng',
    async () => {
      await act(p, 'host-report').click()
      await expect(p.locator('dialog .measure-grid>div')).toHaveCount(8)
      await expect(p.locator('dialog .answer-row')).toHaveCount(4)
      const values = await p.locator('dialog .measure-grid b').allTextContents()
      assert.equal(Number(values[0]), 50)
      assert.equal(Number(values[3]) + Number(values[4]), 50)
      assert.ok(Number(values[2]) >= Number(values[3]))
      const rows = await p.locator('dialog tbody tr').allTextContents()
      assert.equal(rows.length, Number(values[3]))
      await expect(project.locator('.projection-layer')).toHaveCount(0)
      await p.locator('[data-report-close]').click()
      await act(p, 'share-results').click()
      await expect(project.locator('.answer-row')).toHaveCount(4)
      await expect(guest.locator('body')).not.toContainText('Đáp án đúng')
      await act(p, 'guest-grant').click()
      await expect(guest.locator('.utility-content')).toContainText(
        'Điểm cá nhân · 20/20'
      )
      await expect(guest.locator('.answer-row,.stat,.leader-grid')).toHaveCount(
        0
      )
      await expect(project.locator('.answer-row')).toHaveCount(4)
    }
  )
  await tested(
    '19 · Công bố Top 3/5 độc lập, Projector ẩn MSSV và dữ liệu riêng',
    async () => {
      await act(p, 'share-top3').click()
      await expect(project.locator('.leader-grid article')).toHaveCount(3)
      await expect(project.locator('body')).not.toContainText(
        /SV0\d\d|Câu hỏi riêng|Chỉ giảng viên/
      )
      await act(p, 'share-top5').click()
      await expect(project.locator('.leader-grid article')).toHaveCount(5)
      await act(p, 'share-answer').click()
      await expect(project.locator('.project-overlay')).toContainText(
        'Các mảnh băng và đá'
      )
    }
  )
  await tested(
    '20–21 · Kết thúc phiên, xem lịch sử, điểm cả buổi và bản xem trước Excel',
    async () => {
      await act(p, 'end').click()
      await p.locator('dialog form .primary').click()
      await expect(project.locator('h1')).toHaveText('Phiên đã kết thúc')
      await expect(guest.locator('h1')).toHaveText('Phiên đã kết thúc')
      await link(p, 'Xem lịch sử phiên').click()
      const row = p.locator('tbody tr').filter({ hasText: 'Các hành tinh' })
      await expect(row).toContainText('Đã kết thúc')
      await row.getByText('Xem chi tiết').click()
      await cmd(p, 'report-all').click()
      await expect(p.locator('.p-table')).toContainText('Điểm thưởng')
      await expect(p.locator('.p-table tbody tr')).toHaveCount(50)
      await cmd(p, 'export').click()
      await expect(p.locator('dialog')).toContainText('Export Excel')
      await p.locator('dialog [data-dismiss]').click()
    }
  )
  await checksBeyond({
    ctx,
    p,
    go,
    base,
    cmd,
    act,
    btn,
    link,
    tested,
    contained,
    groupId,
    manualId,
    deckId,
    errors,
    measurements,
    browser,
    monitor
  })
  assert.deepEqual(errors, [])
  assert.ok(
    [...urls].every(
      (x) => x === base || x === new URL(entry).origin || x === 'null'
    ),
    'Requests outside preview'
  )
  console.log(
    JSON.stringify(
      { groups: checks.length, measurements, errors: errors.length },
      null,
      2
    )
  )
} finally {
  await browser.close()
}
