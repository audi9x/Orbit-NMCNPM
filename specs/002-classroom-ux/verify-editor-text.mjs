import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { chromium, expect } from '@playwright/test'

const base = process.env.UX_PREVIEW_URL || 'http://127.0.0.1:4173'
const url = new URL('/?view=editor&deck=waves', base).href
const evidence = fileURLToPath(new URL('./captures/', import.meta.url))
const capture = process.argv.includes('--capture')
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const widths = [
  [1366, 768],
  [1920, 1080]
]
const errors = []
const look = [
  'fontFamily',
  'fontSize',
  'fontWeight',
  'lineHeight',
  'letterSpacing',
  'color',
  'textAlign'
]
async function styleOf(locator) {
  return locator.evaluate(
    (el, keys) =>
      Object.fromEntries(keys.map((k) => [k, getComputedStyle(el)[k]])),
    look
  )
}
async function glyphPoint(label, index) {
  return label.evaluate((el, i) => {
    const range = document.createRange()
    range.setStart(el.firstChild, i)
    range.setEnd(el.firstChild, i + 1)
    const box = range.getBoundingClientRect()
    return { x: box.left + box.width * 0.2, y: box.top + box.height * 0.5 }
  }, index)
}
function maxDelta(a, b) {
  return Math.max(
    ...['x', 'y', 'width', 'height'].map((k) => Math.abs(a[k] - b[k]))
  )
}
async function drag(page, from, dx, dy) {
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(from.x + dx, from.y + dy, { steps: 8 })
  await page.mouse.up()
}
try {
  for (const [width, height] of widths) {
    const ctx = await browser.newContext({
      viewport: { width, height },
      deviceScaleFactor: 1
    })
    try {
      const page = await ctx.newPage()
      page.setDefaultTimeout(5000)
      page.on('pageerror', (error) => errors.push(error.message))
      page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text())
      })
      const step = async (name, work) => {
        await work()
        console.log(`PASS ${width}×${height} · ${name}`)
      }
      const cmd = (name) => page.locator(`[data-cmd="${name}"]`)
      const panel = page.locator('.editor-properties textarea[data-prop=text]')
      const canvas = page.locator('.canvas-wrap .sheet-slide')
      const field = canvas.getByRole('textbox', {
        name: 'Nội dung văn bản trên slide'
      })
      const fieldOnly = () => expect(field).toHaveCount(0)
      await page.goto(url)
      await canvas.waitFor()
      await page.evaluate(() => document.fonts.ready)
      const id = await canvas
        .locator('.paragraph')
        .first()
        .getAttribute('data-object')
      const object = canvas.locator(`[data-object="${id}"]`),
        label = object.locator('.canvas-text')
      const original = await panel.inputValue()
      const expected = 'Giải thích quỹ đạo.\nVì sao sóng giao thoa?'
      const open = async (index = 2) => {
        const point = await glyphPoint(label, index)
        await page.mouse.dblclick(point.x, point.y)
        await expect(field).toBeFocused()
        assert.deepEqual(
          await field.evaluate((t) => [t.selectionStart, t.selectionEnd]),
          [index, index]
        )
      }
      let geometryDelta = 0
      await step(
        'Nhấp một lần chọn đúng đối tượng và hiện tay nắm',
        async () => {
          await cmd('add-shape').click()
          await expect(object).not.toHaveClass(/is-selected/)
          await label.click({ position: { x: 6, y: 10 } })
          await expect(object).toHaveClass(/is-selected/)
          await expect(object.locator('.resize-handle')).toBeVisible()
          await expect(object).toBeFocused()
          await expect(panel).toHaveValue(original)
          await fieldOnly()
          await cmd('undo').click()
        }
      )
      await step(
        'Nhấp đúp, con trỏ tại chữ, định dạng và khung 16:9',
        async () => {
          await label.click({ position: { x: 12, y: 12 } })
          const start = await label.boundingBox(),
            sheet = await canvas.boundingBox(),
            font = await styleOf(label)
          if (capture)
            await page.screenshot({
              path: `${evidence}/canvas-text-${width}x${height}-before.png`
            })
          await open(5)
          geometryDelta = maxDelta(start, await field.boundingBox())
          assert.ok(
            geometryDelta <= 0.25,
            'Vùng nhập lệch ' + geometryDelta + ' px'
          )
          assert.ok(maxDelta(sheet, await canvas.boundingBox()) <= 0.25)
          assert.ok(Math.abs(sheet.width / sheet.height - 16 / 9) < 0.005)
          assert.deepEqual(await styleOf(field), font)
          await expect(field).toHaveValue(original)
        }
      )
      await step(
        'Bôi đen bằng chuột và gõ đè ngay tại vị trí đang sửa',
        async () => {
          const initial = await object.boundingBox(),
            start = await glyphPoint(label, 0),
            end = await glyphPoint(label, 4)
          await drag(page, start, end.x - start.x, end.y - start.y)
          assert.equal(
            await field.evaluate((t) =>
              t.value.slice(t.selectionStart, t.selectionEnd)
            ),
            'Quan'
          )
          await page.keyboard.insertText('Khảo')
          await expect(panel).toHaveValue(original.replace('Quan', 'Khảo'))
          await expect(field).toBeFocused()
          assert.ok(maxDelta(initial, await object.boundingBox()) <= 0.25)
        }
      )
      await step(
        'Tiếng Việt, IME, Enter, chọn chữ và đồng bộ ngay với panel',
        async () => {
          await field.press('Control+a')
          const ime = await ctx.newCDPSession(page)
          try {
            await ime.send('Input.imeSetComposition', {
              text: 'Giả',
              selectionStart: 3,
              selectionEnd: 3
            })
            await ime.send('Input.imeSetComposition', {
              text: 'Giải',
              selectionStart: 4,
              selectionEnd: 4
            })
            await ime.send('Input.insertText', { text: 'Giải' })
          } finally {
            await ime.detach()
          }
          await page.keyboard.insertText(' thích quỹ đạo.')
          await field.press('Enter')
          await page.keyboard.insertText('Dòng thử.')
          await field.press('Home')
          await field.press('Shift+End')
          await page.keyboard.insertText('Vì sao sóng giao thoa?')
          await expect(field).toHaveValue(expected)
          await expect(panel).toHaveValue(expected)
          await field.press('Home')
          await field.press('Control+Shift+ArrowRight')
          assert.ok(
            await field.evaluate((t) => t.selectionEnd > t.selectionStart)
          )
          if (capture)
            await page.screenshot({
              path: `${evidence}/canvas-text-${width}x${height}-editing.png`,
              caret: 'initial'
            })
        }
      )
      await step(
        'Delete và Backspace trong chữ, Escape giữ nội dung',
        async () => {
          await field.press('Control+End')
          await page.keyboard.insertText('XY')
          await field.press('Backspace')
          await field.press('ArrowLeft')
          await field.press('Delete')
          await expect(field).toHaveValue(expected)
          await expect(object).toHaveCount(1)
          await field.press('Escape')
          await fieldOnly()
          await expect(object).toBeFocused()
          assert.equal(await label.textContent(), expected)
          await expect(panel).toHaveValue(expected)
        }
      )
      await step(
        'Cả lượt nhập là một Undo, Redo khôi phục đầy đủ',
        async () => {
          await page.keyboard.press('Control+z')
          await expect(panel).toHaveValue(original)
          assert.equal(await label.textContent(), original)
          await expect(cmd('undo')).toBeDisabled()
          await page.keyboard.press('Control+Shift+z')
          await expect(panel).toHaveValue(expected)
          await page.keyboard.press('Control+z')
          await open()
          await field.press('Control+End')
          await page.keyboard.insertText('!')
          await field.press('Backspace')
          await field.press('Escape')
          await expect(cmd('redo')).toBeEnabled()
          await cmd('redo').click()
          await expect(panel).toHaveValue(expected)
        }
      )
      await step(
        'Panel → canvas, chuyển ngay sang nhập và kết thúc bằng nhấp ra ngoài',
        async () => {
          const value = 'Dữ liệu từ bảng Thuộc tính.'
          await panel.fill(value)
          assert.equal(await label.textContent(), value)
          await open()
          await expect(field).toHaveValue(value)
          await field.press('Control+End')
          await page.keyboard.insertText(' Đồng bộ hai chiều.')
          await page.locator('.editor-title b').click()
          await fieldOnly()
          assert.equal(await label.textContent(), value + ' Đồng bộ hai chiều.')
          await expect(panel).toHaveValue(await label.textContent())
          await cmd('undo').click()
          await expect(panel).toHaveValue(value)
          await cmd('right').click()
          await expect(panel).toHaveCount(0)
          await open()
          await field.press('Control+End')
          await page.keyboard.insertText(' Khi thu panel.')
          await cmd('right').click()
          await expect(panel).toHaveValue(value + ' Khi thu panel.')
          await cmd('undo').click()
          await expect(panel).toHaveValue(value)
        }
      )
      await step(
        'Di chuyển và resize có lịch sử riêng, kéo không bật nhập',
        async () => {
          const initial = await object.boundingBox()
          const origin = { x: initial.x + 9, y: initial.y + 10 }
          await drag(page, origin, 32, -22)
          await fieldOnly()
          const moved = await object.boundingBox()
          assert.ok(moved.x > initial.x + 24 && moved.y < initial.y - 15)
          const grip = await object.locator('.resize-handle').boundingBox()
          await drag(
            page,
            { x: grip.x + grip.width / 2, y: grip.y + grip.height / 2 },
            35,
            19
          )
          await fieldOnly()
          const resized = await object.boundingBox()
          assert.ok(
            resized.width > moved.width + 25 &&
              resized.height > moved.height + 10
          )
          await open()
          await field.press('Control+End')
          await page.keyboard.insertText(' Sau khi kéo.')
          await field.press('Control+z')
          await fieldOnly()
          assert.ok(maxDelta(resized, await object.boundingBox()) < 0.5)
          await cmd('undo').click()
          assert.ok(maxDelta(moved, await object.boundingBox()) < 0.5)
          await cmd('undo').click()
          assert.ok(maxDelta(initial, await object.boundingBox()) < 0.5)
          await cmd('redo').click()
          await cmd('redo').click()
          await cmd('redo').click()
          await expect(panel).toHaveValue(/Sau khi kéo\.$/)
          assert.ok(maxDelta(resized, await object.boundingBox()) < 0.5)
        }
      )
      await step('Delete chỉ xóa đối tượng đang chọn trên canvas', async () => {
        const value = await panel.inputValue()
        await label.click({ position: { x: 8, y: 8 } })
        await page.keyboard.press('Backspace')
        await expect(object).toHaveCount(1)
        await page.keyboard.press('Delete')
        await expect(object).toHaveCount(0)
        await cmd('undo').click()
        await expect(object).toHaveCount(1)
        await expect(panel).toHaveValue(value)
        await cmd('add-text').click()
        const other = canvas.locator('.paragraph.is-selected')
        const otherId = await other.getAttribute('data-object')
        await expect(other).toBeFocused()
        await page.keyboard.press('Delete')
        await expect(canvas.locator('.paragraph')).toHaveCount(1)
        await cmd('undo').click()
        await expect(other).toHaveAttribute('data-object', otherId)
        await open(0)
        await expect(panel).toHaveValue(value)
        await field.press('Escape')
        assert.notEqual(id, otherId)
        await expect(canvas.locator('.paragraph')).toHaveCount(2)
        await cmd('undo').click()
        await expect(canvas.locator('.paragraph')).toHaveCount(1)
      })
      await step(
        'Phông, màu, căn lề và điểm đặt con trỏ khi canvas thu nhỏ 75%',
        async () => {
          await page.locator('[data-prop=font]').selectOption('serif')
          await page.locator('[data-prop=align]').selectOption('right')
          await page.locator('[data-prop=size]').fill('4.2')
          await page.locator('[data-prop=size]').press('Tab')
          await page.locator('[data-prop=color]').fill('#dfc6ff')
          await canvas.evaluate((el) => {
            el.style.transform = 'scale(.75)'
            el.style.transformOrigin = 'top left'
          })
          const old = await label.boundingBox(),
            font = await styleOf(label)
          await open(3)
          assert.deepEqual(await styleOf(field), font)
          assert.ok(maxDelta(old, await field.boundingBox()) <= 0.25)
          await field.press('Escape')
          await canvas.evaluate((el) => el.style.removeProperty('transform'))
        }
      )
      await step(
        'Nhiều dòng, dòng trống và ký tự đặc biệt được giới hạn trong khung',
        async () => {
          await open()
          const longText =
            'Học <b>và</b> thử & sửa.\n\n' +
            ('TríTuệ'.repeat(32) + '\n').repeat(10)
          await field.fill(longText)
          await field.press('Control+End')
          assert.ok(
            await field.evaluate(
              (el) =>
                el.scrollHeight > el.clientHeight &&
                el.scrollTop > 0 &&
                el.scrollWidth <= el.clientWidth + 1
            )
          )
          await expect(panel).toHaveValue(longText)
          await field.press('Escape')
          assert.equal(await label.textContent(), longText)
          assert.equal(await label.locator('b').count(), 0)
          assert.ok(
            await label.evaluate(
              (el) => getComputedStyle(el).overflow === 'hidden'
            )
          )
          assert.ok(
            await page.evaluate(
              () => document.documentElement.scrollWidth <= innerWidth
            )
          )
          await open()
          await field.fill('')
          await field.press('Escape')
          await expect(object).toHaveCount(1)
          await object.dblclick({ position: { x: 12, y: 12 } })
          await expect(field).toBeFocused()
          await field.press('Enter')
          await page.keyboard.insertText('Dòng thứ hai')
          await field.press('Escape')
          await cmd('right').click()
          await cmd('right').click()
          await expect(panel).toHaveValue('\nDòng thứ hai')
          assert.equal(await label.textContent(), '\nDòng thứ hai')
        }
      )
      await step(
        'Lưu khi đang nhập, mở lại giữ nội dung, Sealed và Preview chỉ đọc',
        async () => {
          await open(1)
          await field.fill(expected)
          await cmd('save').click()
          await fieldOnly()
          await page.reload()
          await expect(panel).toHaveValue(expected)
          assert.equal(await label.textContent(), expected)
          await cmd('preview').click()
          await expect(page.locator('dialog .preview-slide')).toContainText(
            'Giải thích quỹ đạo.'
          )
          await expect(
            page.locator('dialog [data-object],dialog .canvas-text-input')
          ).toHaveCount(0)
          await page.locator('dialog [data-dismiss]').click()
          await page.goto(new URL('/?view=editor&deck=solar', base).href)
          await canvas.locator('.paragraph').first().dblclick()
          await fieldOnly()
          await expect(panel).toBeDisabled()
        }
      )
      assert.deepEqual(errors, [])
      console.log(
        `Độ lệch khung ${width}×${height}: ${geometryDelta} px; 0 lỗi JavaScript.`
      )
    } finally {
      await ctx.close()
    }
  }
} finally {
  await browser.close()
}
