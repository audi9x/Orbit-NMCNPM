import { test, expect } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import { rosterClient } from './roster-client.mjs'

const VIEWPORTS = [
  [690, 700],
  [768, 800],
  [840, 720],
  [960, 800],
  [1093, 614],
  [1366, 768],
]

async function loginPage(page) {
  await page.goto(process.env.TEACHER_ORIGIN)
  await page.getByLabel('Email').fill(process.env.DEMO_EMAIL)
  await page.getByLabel('Mật khẩu', { exact: true }).fill(process.env.DEMO_PASSWORD)
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Bài giảng của tôi' })).toBeVisible()
}

async function assertNoHorizontalOverflow(page, contextLabel) {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }))
  expect(
    metrics.scrollWidth,
    `${contextLabel}: document scrollWidth (${metrics.scrollWidth}) > innerWidth (${metrics.innerWidth})`
  ).toBeLessThanOrEqual(metrics.innerWidth + 1)
}

test('Responsive Desktop 690–1366 & 125% zoom · Lớp học, Thư viện, Lịch sử, AI Preview, Editor và Presenter không tràn khung', async ({
  browser,
}) => {
  test.setTimeout(150000)
  const { login, teacherCall, json } = rosterClient(process.env)
  const owner = await login()
  const ok = (url, body) => teacherCall(url, body, owner).then(json)

  // Seed realistic long Vietnamese class names so `.class-grid` tests >= 3 multi-line cards.
  for (const className of [
    'Nhập môn Công nghệ Phần mềm · K22CLC — Học kỳ 1',
    'Kiến trúc Máy tính & Hệ điều hành · Nhóm Thực hành 02',
  ]) {
    await ok('/classes', { name: className })
  }

  // Create a disposable presentation with a long Vietnamese title, an Approved Quiz, 1 ended session (for History), and 1 live session (for Presenter).
  const createdDeck = await ok('/presentations', {
    requestId: randomUUID(),
    title: 'Chuyên đề · Giới hạn Roche & Vành đai hành tinh trong Hệ Mặt Trời',
  })
  const deckBase = '/presentations/' + createdDeck.id
  let liveSid = null
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } })
  const errors = []
  ctx.on('page', (p) => p.on('pageerror', (e) => errors.push(e.message)))

  try {
    let doc = await ok(deckBase + '/editor')
    doc.slides[0].notes = 'Ghi chú giảng viên kiểm tra hiển thị trên màn hình 125% zoom.'
    doc = await ok(deckBase + '/save', {
      publish: true,
      requestId: randomUUID(),
      rid: doc.rid,
      editVersion: doc.editVersion,
      document: doc,
    })
    const qid = randomUUID()
    await ok('/quiz/library/' + doc.rid, {
      id: qid,
      requestId: randomUUID(),
      expectedVersion: 0,
      sourceVersion: doc.editVersion,
      approve: true,
      title: 'Kiểm tra nhanh Giới hạn Roche',
      seconds: 60,
      questions: [
        {
          id: randomUUID(),
          stem: 'Khi vệ tinh tiến vào trong giới hạn Roche, lực nào gây phá vỡ cấu trúc?',
          options: ['Lực thủy triều', 'Áp suất bức xạ', 'Từ trường hành tinh', 'Gió Mặt Trời'],
          correct: 0,
          explanation: 'Lực thủy triều vượt lực hấp dẫn tự thân của vệ tinh.',
          points: 1,
          sources: [doc.slides[0].slideId],
        },
      ],
    })

    // Session 1: ended session to populate `Lịch sử` (`History`) with a long lecture + class title.
    const endedSession = await ok(deckBase + '/sessions', {
      requestId: randomUUID(),
      classId: null,
      allowGuests: true,
    })
    const endedSnap = await ok('/sessions/' + endedSession.sid + '/views/presenter')
    await ok('/sessions/' + endedSession.sid + '/commands', {
      kind: 'session.end',
      expectedControlVersion: endedSnap.controlVersion,
      requestId: randomUUID(),
      data: {},
    })

    // Session 2: active session with a closed Quiz round so Presenter `.quiz-tools` renders full post-Quiz controls.
    const activeSession = await ok(deckBase + '/sessions', {
      requestId: randomUUID(),
      classId: null,
      allowGuests: true,
    })
    liveSid = activeSession.sid
    const beforeReport = await ok('/quiz/sessions/' + liveSid + '/report')
    const opened = await ok('/quiz/sessions/' + liveSid + '/commands?role=presenter', {
      kind: 'open',
      qid,
      version: 1,
      controlVersion: beforeReport.controlVersion,
      requestId: randomUUID(),
    })
    const openReport = await ok('/quiz/sessions/' + liveSid + '/report')
    await ok('/quiz/sessions/' + liveSid + '/commands?role=presenter', {
      kind: 'close',
      run: opened.id,
      controlVersion: openReport.controlVersion,
      requestId: randomUUID(),
    })

    const page = await ctx.newPage()
    page.setDefaultTimeout(20000)
    await loginPage(page)

    // 1. Dashboard (`Bài giảng của tôi`), `Lớp học` (`.class-card`), and `Lịch sử` (`History`) across 690–1366px.
    for (const [width, height] of VIEWPORTS) {
      await page.setViewportSize({ width, height })
      await page.getByRole('button', { name: 'Bài giảng', exact: true }).click()
      await expect(page.locator('.uf-deck').first()).toBeVisible()
      await assertNoHorizontalOverflow(page, `Dashboard ${width}x${height}`)

      const deckEscape = await page.evaluate(() => {
        let maxEscape = 0
        for (const card of document.querySelectorAll('.uf-deck')) {
          const cr = card.getBoundingClientRect()
          for (const btn of card.querySelectorAll('.card-foot button')) {
            const br = btn.getBoundingClientRect()
            maxEscape = Math.max(maxEscape, br.right - cr.right, cr.left - br.left)
          }
        }
        return maxEscape
      })
      expect(deckEscape, `Deck footer escape at ${width}x${height}`).toBeLessThanOrEqual(1.5)

      await page.getByRole('button', { name: 'Lớp học', exact: true }).click()
      await expect(page.locator('.class-card').nth(1)).toBeVisible()
      await assertNoHorizontalOverflow(page, `Classes ${width}x${height}`)

      const classMetrics = await page.evaluate(() => {
        const cards = [...document.querySelectorAll('.class-card')]
        let maxBtnEscape = 0
        let cardOverlap = 0
        const rects = cards.map((c) => c.getBoundingClientRect())
        for (let i = 0; i < cards.length; i++) {
          const cr = rects[i]
          for (const btn of cards[i].querySelectorAll('footer button')) {
            const br = btn.getBoundingClientRect()
            maxBtnEscape = Math.max(
              maxBtnEscape,
              br.right - cr.right,
              cr.left - br.left,
              br.bottom - cr.bottom
            )
          }
          for (let j = i + 1; j < rects.length; j++) {
            const other = rects[j]
            const ix = Math.min(cr.right, other.right) - Math.max(cr.left, other.left)
            const iy = Math.min(cr.bottom, other.bottom) - Math.max(cr.top, other.top)
            if (ix > 1 && iy > 1) cardOverlap = Math.max(cardOverlap, ix)
          }
        }
        return { count: cards.length, maxBtnEscape, cardOverlap }
      })
      expect(classMetrics.count).toBeGreaterThanOrEqual(2)
      expect(
        classMetrics.maxBtnEscape,
        `.class-card button escape at ${width}x${height}`
      ).toBeLessThanOrEqual(1.5)
      expect(
        classMetrics.cardOverlap,
        `.class-card overlap at ${width}x${height}`
      ).toBeLessThanOrEqual(1)

      await page.getByRole('button', { name: 'Lịch sử', exact: true }).click()
      await expect(page.getByRole('button', { name: 'Xem chi tiết' }).first()).toBeVisible()
      await assertNoHorizontalOverflow(page, `History ${width}x${height}`)

      const historyMetrics = await page.evaluate(() => {
        const block = document.querySelector('.report-block')
        const scroll = block?.querySelector('.table-scroll') || block
        const firstCell = block?.querySelector('tbody tr td:first-child')
        const actionBtn = [...(block?.querySelectorAll('tbody button') || [])].find((b) =>
          b.textContent?.includes('Xem chi tiết')
        )
        const blockRect = block.getBoundingClientRect()
        const cellRect = firstCell.getBoundingClientRect()
        const btnStyle = getComputedStyle(actionBtn)
        return {
          blockRightOverViewport: blockRect.right - window.innerWidth,
          hasDedicatedScroll: scroll !== block,
          firstColWidth: cellRect.width,
          btnWhiteSpace: btnStyle.whiteSpace,
        }
      })
      expect(
        historyMetrics.blockRightOverViewport,
        `History block overflow at ${width}x${height}`
      ).toBeLessThanOrEqual(1.5)
      expect(historyMetrics.hasDedicatedScroll).toBe(true)
      expect(
        historyMetrics.firstColWidth,
        `History first column width at ${width}x${height}`
      ).toBeGreaterThanOrEqual(180)
      expect(historyMetrics.btnWhiteSpace).toBe('nowrap')
    }

    // 2. AI Preview `.ai-outline` `Ghi chú giảng viên` uncrushed across narrow & zoomed desktop viewports.
    const aiConfigured = !!(
      (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY) &&
      (process.env.GEMINI_MODEL || process.env.AI_MODEL)
    )
    if (!aiConfigured) {
      await page.route('**/api/intake/ai', (route) =>
        route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            id: randomUUID(),
            source: 'ai',
            title: 'Bản xem trước kiểm thử',
            warnings: [],
            slides: [
              {
                schemaVersion: 3,
                slideId: 'preview-s1',
                title: 'Giới hạn Roche',
                layout: 'content',
                elements: [],
                notes: 'Ghi chú mẫu không bị ép cột 26px',
                visual: {
                  template: 'sheet',
                  theme: 'space',
                  designId: 'minimal',
                  subject: '',
                  deckTitle: 'Bản xem trước kiểm thử',
                  number: 1,
                  titleObject: 't1',
                  objects: [
                    {
                      id: 't1',
                      type: 'text',
                      text: 'Giới hạn Roche',
                      font: 'sans-serif',
                      bold: true,
                      size: 4.2,
                      color: '#ffffff',
                      align: 'left',
                      frame: { x: 8, y: 12, w: 84, h: 16 },
                    },
                    {
                      id: 'b1',
                      type: 'text',
                      text: 'Lực thủy triều phá vỡ vệ tinh.',
                      font: 'sans-serif',
                      size: 3.1,
                      color: '#ffffff',
                      align: 'left',
                      frame: { x: 8, y: 34, w: 84, h: 40 },
                    },
                  ],
                },
              },
            ],
          }),
        })
      )
      await page.route('**/api/intake/*/cancel', (route) =>
        route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' })
      )
    }
    await page.setViewportSize({ width: 1366, height: 768 })
    await page.getByRole('button', { name: 'Bài giảng', exact: true }).click()
    await page.getByRole('button', { name: 'Tạo bằng AI', exact: true }).click()
    const intakeDlg = page.getByRole('dialog')
    await intakeDlg.getByRole('textbox').first().fill('Tạo 2 slide giải thích giới hạn Roche.')
    await intakeDlg.getByRole('button', { name: /Tạo bài giảng|Tạo bản xem trước/ }).click()
    const previewNotes = intakeDlg.getByLabel('Ghi chú giảng viên')
    await expect(previewNotes).toBeVisible({ timeout: 30000 })
    for (const [width, height] of [
      [690, 700],
      [840, 720],
      [1093, 614],
      [1366, 768],
    ]) {
      await page.setViewportSize({ width, height })
      const notesBox = await previewNotes.boundingBox()
      expect(
        notesBox.width,
        `AI preview Ghi chú giảng viên width at ${width}x${height}`
      ).toBeGreaterThanOrEqual(220)
      await assertNoHorizontalOverflow(page, `AI Preview ${width}x${height}`)
    }
    await page.keyboard.press('Escape')
    await expect(intakeDlg).toHaveCount(0)

    // 3. Slide Editor (`/editor/`) across 690–1366px and 1093x614 (125% zoom).
    for (const [width, height] of VIEWPORTS) {
      await page.setViewportSize({ width, height })
      await page.goto(process.env.TEACHER_ORIGIN + '/editor/?deck=' + createdDeck.id)
      await expect(page.locator('.editor-header')).toBeVisible()
      await expect(page.locator('.canvas-wrap')).toBeVisible()
      await assertNoHorizontalOverflow(page, `Editor ${width}x${height}`)

      const editorMetrics = await page.evaluate(() => {
        const tools = document.querySelector('.editor-tools')
        const title = document.querySelector('.editor-title')
        const canvas = document.querySelector('.canvas-wrap')
        const notes = document.querySelector('[aria-label="Ghi chú giảng viên"]')
        const tr = tools.getBoundingClientRect()
        const titleRect = title.getBoundingClientRect()
        const cr = canvas.getBoundingClientRect()
        const nr = notes ? notes.getBoundingClientRect() : null
        return {
          toolsScrollOverflow: tools.scrollWidth - tools.clientWidth,
          toolsRightOverflow: tr.right - window.innerWidth,
          titleWidth: titleRect.width,
          canvasWidth: cr.width,
          notesTop: nr?.top ?? null,
          notesBottom: nr?.bottom ?? null,
        }
      })
      expect(
        editorMetrics.toolsScrollOverflow,
        `Editor toolbar scroll overflow at ${width}x${height}`
      ).toBeLessThanOrEqual(1.5)
      expect(
        editorMetrics.toolsRightOverflow,
        `Editor toolbar viewport overflow at ${width}x${height}`
      ).toBeLessThanOrEqual(1.5)
      expect(
        editorMetrics.titleWidth,
        `Editor title crushed at ${width}x${height}`
      ).toBeGreaterThanOrEqual(120)
      expect(
        editorMetrics.canvasWidth,
        `Editor canvas width at ${width}x${height}`
      ).toBeGreaterThanOrEqual(360)
      if (width === 1093 && height === 614) {
        expect(editorMetrics.notesTop).not.toBeNull()
        expect(editorMetrics.notesTop).toBeLessThan(590)
        expect(editorMetrics.notesBottom).toBeLessThanOrEqual(height + 4)
      }
    }

    // 4. Live Presenter Cockpit (`/?s=...`) across 690–1366px + 785x720 + 390x844 mobile guard check.
    for (const [width, height] of [
      [690, 700],
      [768, 800],
      [785, 720],
      [840, 720],
      [960, 800],
      [1093, 614],
      [1366, 768],
    ]) {
      await page.setViewportSize({ width, height })
      await page.goto(process.env.TEACHER_ORIGIN + '/?s=' + liveSid)
      await expect(page.locator('.host-studio')).toBeVisible()
      await expect(page.locator('.uf-host-small')).toBeHidden()
      await assertNoHorizontalOverflow(page, `Presenter ${width}x${height}`)

      await page.getByRole('button', { name: 'Quiz', exact: true }).click()
      await expect(page.locator('.quiz-tools')).toBeVisible()

      const presenterMetrics = await page.evaluate(() => {
        const sessionPanel = document.querySelector('.uf-session')
        const sr = sessionPanel.getBoundingClientRect()
        let maxTextSlice = 0
        for (const el of sessionPanel.querySelectorAll('.uf-tabs button, .quiz-tools h3, .quiz-tools button')) {
          const r = el.getBoundingClientRect()
          if (r.width === 0 && r.height === 0) continue
          maxTextSlice = Math.max(maxTextSlice, sr.left - r.left, r.right - sr.right)
        }
        const nowHeading = document.querySelector('.uf-now .uf-panel-head h2')
        const nhStyle = getComputedStyle(nowHeading)
        const nhRect = nowHeading.getBoundingClientRect()
        const lineHeight = parseFloat(nhStyle.lineHeight) || 18
        return {
          maxTextSlice,
          nowHeadingLines: nhRect.height / lineHeight,
        }
      })
      expect(
        presenterMetrics.maxTextSlice,
        `Presenter .uf-session / .quiz-tools slicing at ${width}x${height}`
      ).toBeLessThanOrEqual(1.5)
      expect(
        presenterMetrics.nowHeadingLines,
        `Presenter 'Slide hiện tại' heading wrapped at ${width}x${height}`
      ).toBeLessThanOrEqual(1.65)
    }

    // Verify phone (< 680px) shows ONLY `.uf-host-small` and hides `.host-studio` & `.room-header` (0 dual-render).
    await page.setViewportSize({ width: 390, height: 844 })
    await expect(page.locator('.uf-host-small')).toBeVisible()
    await expect(page.locator('.host-studio')).toBeHidden()
    await expect(page.locator('.room-header')).toBeHidden()

    expect(errors).toEqual([])
  } finally {
    await ctx.close()
    if (liveSid) {
      try {
        const snap = await ok('/sessions/' + liveSid + '/views/presenter')
        await ok('/sessions/' + liveSid + '/commands', {
          kind: 'session.end',
          expectedControlVersion: snap.controlVersion,
          requestId: randomUUID(),
          data: {},
        })
      } catch {}
    }
    try {
      await fetch(process.env.TEACHER_ORIGIN + '/api/presentations/' + createdDeck.id, {
        method: 'DELETE',
        headers: { Origin: process.env.TEACHER_ORIGIN, Cookie: owner },
      })
    } catch {}
  }
})
