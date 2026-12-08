import assert from 'node:assert/strict'
import { expect } from '@playwright/test'
import { scenarios } from './prototype/scenarios.mjs'
async function checksBeyond({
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
  measurements,
  browser,
  monitor
}) {
  await tested(
    'Thư viện · loading, empty, lỗi, retry, tìm kiếm và sắp xếp',
    async () => {
      for (const [state, text] of [
        ['loading', 'Đang tải bài giảng'],
        ['empty', 'Chưa có bài giảng'],
        ['error', 'Chưa tải được thư viện']
      ]) {
        await go(p, 'dashboard&state=' + state)
        if (state === 'loading')
          await expect(p.getByRole('status', { name: text })).toBeVisible()
        else await expect(p.locator('.p-state')).toContainText(text)
      }
      await cmd(p, 'restore').click()
      await p.locator('#deck-search').fill('khong-co-bai-nay')
      await expect(p.locator('.p-state')).toContainText('Không tìm thấy')
      await cmd(p, 'clear').click()
      await p.locator('#deck-order').selectOption('name')
      await expect(p.locator('.deck-card').first()).toBeVisible()
    }
  )
  await tested(
    'AI từ đề cương và PPTX qua đủ bước, chỉ thêm bài sau xác nhận',
    async () => {
      const deckCount = await p.locator('.deck-card').count()
      await go(p, 'ai')
      await cmd(p, 'source-text').click()
      await p
        .locator('[name=sourceText]')
        .fill('Từ trường\nĐường sức từ\nThí nghiệm')
      await btn(p, 'Tạo bản nháp').click()
      await expect(p.locator('.ai-outline')).toContainText('Tiêu đề slide 1')
      const second = await ctx.newPage()
      await go(second, 'dashboard')
      await expect(second.locator('.deck-card')).toHaveCount(deckCount)
      await second.close()
      await go(p, 'pptx')
      await p
        .locator('input[type=file]')
        .setInputFiles({
          name: 'sai.csv',
          mimeType: 'text/csv',
          buffer: Buffer.from('mau')
        })
      await expect(p.locator('[role=alert]')).toContainText('Định dạng')
      await cmd(p, 'sample-file').click()
      await cmd(p, 'analyze-file').click()
      await expect(p.locator('.import-previews>div')).toHaveCount(3)
      await expect(p.locator('.warning-note')).toContainText('SmartArt')
      await cmd(p, 'convert').click()
      await cmd(p, 'accept-draft').click()
      await expect(p.locator('.editor-shell')).toBeVisible()
      await expect(p.locator('.thumb-item')).toHaveCount(3)
    }
  )
  await tested(
    'Excel · thiếu cột, trùng trong tệp/lớp, dòng lỗi, bảo toàn lịch sử',
    async () => {
      for (const [scenario, error] of [
        ['columns', 'Thiếu cột'],
        ['duplicate', 'Trùng MSSV trong tệp'],
        ['invalid', 'Thiếu MSSV hoặc họ tên'],
        ['existing', 'Đã có trong lớp']
      ]) {
        await go(p, 'excel&class=' + groupId)
        await p.locator('#sample-scenario').selectOption(scenario)
        await cmd(p, 'sample-file').click()
        await cmd(p, 'analyze-file').click()
        if (scenario !== 'columns') await cmd(p, 'validate').click()
        await expect(p.locator('.flow-card')).toContainText(error)
        if (scenario === 'columns')
          await expect(cmd(p, 'confirm-import')).toHaveCount(0)
        else await expect(cmd(p, 'confirm-import')).toBeDisabled()
      }
      await go(p, 'roster&class=' + groupId)
      await expect(p.locator('.p-table tbody tr')).toHaveCount(50)
      await go(p, 'sessions')
      await expect(p.locator('tbody')).toContainText('Các hành tinh')
    }
  )
  await tested(
    'Working/Sealed · bản kế tiếp, cảnh báo chưa lưu, thao tác thumbnail và ảnh',
    async () => {
      await go(p, 'editor&deck=' + deckId)
      await cmd(p, 'working-copy').click()
      await expect(p.locator('.p-badge')).toHaveText('Working')
      const source = await p.locator('[data-field=slide-title]').inputValue()
      await p.locator('[data-field=slide-title]').fill('Bản khác')
      await p.locator('[data-field=slide-title]').press('Tab')
      await cmd(p, 'library').click()
      await expect(p.locator('dialog')).toContainText('chưa lưu')
      await p.locator('dialog [data-dismiss-extra]').click()
      const before = await p.locator('.thumb-item').count()
      await cmd(p, 'duplicate').click()
      await expect(p.locator('.thumb-item')).toHaveCount(before + 1)
      const thumbs = p.locator('.thumb-item')
      const start = await thumbs.nth(1).boundingBox(),
        end = await thumbs.nth(2).boundingBox()
      await p.mouse.move(start.x + 20, start.y + start.height / 2)
      await p.mouse.down()
      await p.mouse.move(end.x + 20, end.y + end.height / 2, { steps: 10 })
      await p.mouse.up()
      await expect(p.locator('.thumb-item.current')).toHaveAttribute(
        'data-id',
        '2'
      )
      await cmd(p, 'remove').click()
      await cmd(p, 'add-slide').click()
      await cmd(p, 'add-image').click()
      await p.locator('[data-prop=asset]').selectOption('stars')
      await expect(
        p.locator('.canvas-wrap .sheet-object.image img')
      ).toHaveAttribute('src', /stars.svg/)
      await cmd(p, 'save').click()
      await go(p, 'editor&deck=' + deckId)
      await expect(p.locator('[data-field=slide-title]')).toHaveValue(source)
    }
  )
  await tested(
    'Danh tính · Guest, từ chối trùng và tiếp tục đúng trình duyệt',
    async () => {
      const url = 'join'
      await go(p, url)
      await act(p, 'join-guest').click()
      await p.locator('[name=name]').fill('Khánh Linh')
      await btn(p, 'Tham gia phòng').click()
      await expect(p.locator('#join-error')).toContainText('đã dùng')
      await p.locator('[name=name]').fill('Bạn học thử')
      await btn(p, 'Tham gia phòng').click()
      await expect(p.locator('.guest-header')).toBeVisible()
      await go(p, url)
      await expect(act(p, 'resume')).toBeVisible()
    }
  )
  await tested(
    'Công thức xếp hạng, điểm từng Quiz và điểm thưởng riêng',
    async () => {
      const x = await p.evaluate(async () => {
        const { byRank, aggregate } = await import('./reports.js')
        const rows = [
          ['D', 20, 42, 20],
          ['C', 20, 35, 12],
          ['B', 20, 35, 10],
          ['A', 20, 35, 10],
          ['E', 10, 3, 2]
        ].map(([id, points, seconds, received]) => ({
          id,
          code: id,
          name: id,
          points,
          seconds,
          received,
          correct: points / 10
        }))
        return {
          rank: rows.toSorted(byRank).map((x) => x.id),
          all: aggregate([{ rows }, { rows: [rows[4]] }], rows).map((x) => [
            x.id,
            x.points,
            x.per,
            x.bonus
          ])
        }
      })
      assert.deepEqual(x.rank, ['A', 'B', 'C', 'D', 'E'])
      assert.deepEqual(x.all.find((r) => r[0] === 'E').slice(1), [
        20,
        [10, 10],
        0
      ])
      await go(p, 'results&mode=all&session=past-solar')
      await expect(p.locator('thead')).toContainText('Quiz 2')
      const sample = p.locator('tbody tr').filter({hasText:'SV003'}).locator('td')
      await expect(sample.nth(6)).toHaveText('40')
      await expect(sample.nth(7)).toHaveText('5')
    }
  )
  const sizes = [
    [1920, 1080],
    [1440, 900],
    [1366, 768],
    [390, 844],
    [320, 568],
    [844, 390],
    [820, 1180]
  ]
  for (const [width, height] of sizes) {
    await tested('Responsive ' + width + '×' + height, async () => {
      const c = await browser.newContext({
        viewport: { width, height },
        hasTouch: width < 960
      })
      monitor(c)
      const page = await c.newPage()
      try {
        const mobile = width <= 790 || (width <= 950 && height <= 540),
          teacher = width > 900
        const routes = teacher
          ? [
              'dashboard',
              'editor',
              'presenter',
              'results',
              'guest',
              'guest-qa',
              'settings',
              'quiz',
              'room-info',
              'projector'
            ]
          : [
              'guest',
              'guest-qa',
              'settings',
              'mobile-review',
              'quiz',
              'room-info',
              'presenter',
              'editor',
              'dashboard',
              'login'
            ]
        let chatHeight = 0,
          slideHeight = 0
        for (const route of routes) {
          await go(page, route)
          assert.ok(
            await page.evaluate(
              () => document.documentElement.scrollWidth <= innerWidth + 1
            ),
            'overflow ' + route
          )
          if (
            ['presenter', 'dashboard', 'editor', 'login'].includes(route) &&
            !teacher
          ) {
            await expect(page.locator('.desktop-notice')).toBeVisible()
            continue
          }
          if (route === 'editor') {
            const canvas = await contained(page, '.canvas-wrap>.sheet-slide'),
              prop = await contained(page, '.editor-properties'),
              list = await contained(page, '.editor-list')
            assert.ok(
              list.x + list.width < canvas.x && canvas.x + canvas.width < prop.x
            )
            assert.ok(Math.abs(canvas.width / canvas.height - 16 / 9) < 0.02)
          }
          if (route === 'guest' || route === 'guest-qa') {
            await expect(page.locator('.number')).toHaveCount(mobile ? 3 : 5)
            await expect(act(page, 'live')).toHaveCount(1)
            await expect(act(page, 'toggle-qa')).toHaveCount(mobile ? 0 : 1)
            if (!mobile) {
              assert.deepEqual(
                await page
                  .locator('.class-actions button')
                  .evaluateAll((es) => es.map((e) => e.dataset.action)),
                ['live', 'toggle-qa', 'settings', 'focus']
              )
            }
            const slide = await contained(page, '.lesson-surface'),
              bar = await contained(page, '.class-controls')
            assert.ok(
              Math.abs(slide.width / slide.height - 16 / 9) < 0.02 &&
                bar.y >= slide.y + slide.height - 1
            )
            const buttons = await page
              .locator('.class-controls button')
              .evaluateAll((els) =>
                els.map((el) => {
                  const box = el.getBoundingClientRect()
                  return {
                    x: box.x,
                    right: box.right,
                    mid: box.y + box.height / 2
                  }
                })
              )
            assert.ok(
              buttons.every(
                (b) => b.x >= bar.x - 1 && b.right <= bar.x + bar.width + 1
              ),
              'controls crossing toolbar ' + width + ' ' + route
            )
            assert.ok(
              Math.max(...buttons.map((b) => b.mid)) -
                Math.min(...buttons.map((b) => b.mid)) <
                3,
              'control row'
            )
            if (route === 'guest' && height < 500)
              assert.ok(bar.y + bar.height <= height + 1)
            if (route === 'guest-qa' && !mobile) {
              const chat = await contained(page, '.live-chat')
              slideHeight = Math.round(slide.height)
              chatHeight = Math.round(chat.height)
              assert.ok(
                Math.abs(chat.height - slide.height) < 2 &&
                  chat.x >= slide.x + slide.width - 1,
                'chat geometry ' + JSON.stringify([slide, chat])
              )
              const composer = await page.locator('.chat-compose').boundingBox()
              assert.ok(
                Math.abs(composer.y + composer.height - chat.y - chat.height) <
                  3
              )
            }
          }
          if (route === 'settings')
            await expect(page.locator('.utility-content')).not.toContainText(
              'Tổng hợp kết quả'
            )
          if (route === 'quiz') {
            const m = await contained(page, '.quiz-surface'),
              sl = await contained(page, '.lesson-surface')
            assert.ok(m.y >= sl.y - 1 && m.y + m.height <= sl.y + sl.height + 1)
          }
          if (route === 'projector')
            await expect(
              page.locator('button,input,.host-tools,.chat-log')
            ).toHaveCount(0)
        }
        measurements.push({
          viewport: `${width}×${height}`,
          routes: routes.length,
          guestNumbers: mobile ? 3 : 5,
          chatHeight,
          slideHeight
        })
      } finally {
        await c.close()
      }
    })
  }
  await tested(
    'Focus · 1,8 giây, reset khi thao tác, bàn phím, Review và tập không liên tiếp',
    async () => {
      await go(p, 'guest')
      await act(p, 'pick', 2).click()
      await act(p, 'focus').click()
      await expect(p.locator('.focus-arrows')).toBeHidden()
      await p.locator('.focus-stage').click({ position: { x: 150, y: 140 } })
      await expect(p.locator('.focus-arrows')).toBeVisible()
      await p.waitForTimeout(1050)
      await p.keyboard.press('ArrowRight')
      await p.waitForTimeout(900)
      await expect(p.locator('.focus-arrows')).toBeVisible()
      await expect(p.locator('.focus-arrows')).toBeHidden({ timeout: 1350 })
      await expect(p.locator('.focus-paper .slide-art')).toHaveAccessibleName(
        /^Slide 04/
      )
      await act(p, 'unfocus').click()
      await expect(act(p, 'pick', 3)).toHaveCount(0)
    }
  )
  await tested(
    'Liên kết danh mục, ảnh, bảng điểm cá nhân và thiết bị mô phỏng',
    async () => {
      await p.goto(base + '/review.html')
      await expect(p.locator('#catalog article')).toHaveCount(scenarios.length)
      for (const s of scenarios)
        assert.ok(
          (await ctx.request.head(base + '/captures/' + s.id + '.png')).ok(),
          s.id
        )
      await p.goto(base + '/device.html?view=mobile-live&size=390x844')
      await expect(p.frameLocator('iframe').locator('.number')).toHaveCount(3)
      await go(p, 'quiz-results')
      await expect(p.locator('.quiz-content')).toContainText('Điểm cá nhân')
      await expect(p.locator('.stat,.leader-grid,.report-chart')).toHaveCount(0)
    }
  )
}
export { checksBeyond }
