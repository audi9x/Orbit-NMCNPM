import assert from 'node:assert/strict'
import { expect } from '@playwright/test'
import { quizBrowser } from './quiz-browser.mjs'
import { checkImportedText } from './authoring-interactions.mjs'
const btn = (p, name) => p.getByRole('button', { name, exact: true })
const dialog = (p) => p.getByRole('dialog')
export async function contentBrowser(
  browser,
  { env, file, label, record = async () => {}, resume = {}, audiences, exportPath }
) {
  const info = { ...resume, studentCodes: ['00080501', '00080502', '00080503'] }
  const note = 'Ghi chú đang sửa khi bổ sung slide'
  const teacher = await browser.newContext({ viewport: { width: 1366, height: 768 } })
  let doc
  try {
    const p = await teacher.newPage(),
      errors = []
    p.setDefaultTimeout(14000)
    p.on('pageerror', (e) => errors.push(e.message))
    const host = env.TEACHER_ORIGIN
    await p.goto(host)
    await p.getByLabel('Email').fill(env.DEMO_EMAIL)
    await p.getByLabel('Mật khẩu', { exact: true }).fill(env.DEMO_PASSWORD)
    await btn(p, 'Đăng nhập').click()
    await expect(p.getByRole('heading', { name: 'Bài giảng của tôi' })).toBeVisible()
    const get = async (id) => {
      const r = await p.request.get(host + '/api/presentations/' + id + '/editor')
      assert.ok(r.ok())
      return r.json()
    }
    const aiAvailable = !!(
      (env.GEMINI_API_KEY || env.GOOGLE_API_KEY) &&
      (env.GEMINI_MODEL || env.AI_MODEL)
    )
    async function ai(atEditor) {
      if (atEditor) await btn(p, 'Nhập nội dung').click()
      await btn(p, atEditor ? 'Dùng nội dung slide đang chọn' : 'Tạo bằng AI').click()
      const d = dialog(p)
      await d.getByRole('radio', { name: atEditor ? 'Học thuật' : 'Hiện đại' }).check()
      const instruction = d.getByLabel('Yêu cầu của bạn')
      const source = atEditor ? await instruction.inputValue() : ''
      if (atEditor) assert.ok(source.includes('Tạo thêm slide dựa trên nội dung sau.'))
      await instruction.fill('Tạo 2 slide tiếng Việt về chuyển động của hành tinh.\n'+source)
      const generate = btn(d, atEditor ? 'Tạo thêm slide' : 'Tạo bài giảng')
      await generate.click()
      if (!aiAvailable) {
        await expect(d.getByRole('alert')).toContainText('Gemini chưa được cấu hình')
        await generate.click()
        await expect(d.getByRole('alert')).toContainText('Gemini chưa được cấu hình')
        await btn(d, 'Đóng').click()
        return
      }
      await expect(d.getByLabel('Tiêu đề slide', { exact: true })).toBeVisible({ timeout: 55000 })
      await d.getByLabel('Tiêu đề slide', { exact: true }).fill('Nội dung AI đã duyệt')
      if (!atEditor) {
        const previewNotes = d.getByLabel('Ghi chú giảng viên', { exact: true })
        await expect(previewNotes).toBeVisible()
        await previewNotes.fill('Ghi chú biên tập ngay ở bước xem trước AI')
      }
      await expect(d.locator('.intake-paper')).toContainText('Nội dung AI đã duyệt')
      await btn(d, atEditor ? 'Chấp nhận và thêm slide' : 'Chấp nhận và mở Editor').click()
      await expect(d).toHaveCount(0)
      await expect(p.locator('.editor-header')).toBeVisible()
      info.aiDeck = new URL(p.url()).searchParams.get('deck')
    }
    if (!info.aiChecked) {
      await ai(false)
      if (aiAvailable) {
        await expect(p.locator('.thumb-item')).toHaveCount(2)
        assert.equal(
          (await get(info.aiDeck)).slides[0].notes,
          'Ghi chú biên tập ngay ở bước xem trước AI'
        )
        await ai(true)
        await p.reload()
        await expect(p.locator('.thumb-item')).toHaveCount(4)
        assert.equal((await get(info.aiDeck)).slides[2].title, 'Nội dung AI đã duyệt')
        await p.locator('.thumb-item').nth(2).click()
        await btn(p, 'Văn bản').click()
        await expect(p.getByLabel('Màu chữ')).toHaveValue('#343b47')
        await expect(p.locator('.canvas-wrap .is-selected')).toHaveCSS('color', 'rgb(52, 59, 71)')
        await btn(p, 'Hoàn tác').click()
        if(env.NODE_ENV==='test') {
          await checkImportedText(p,2,'ai')
          await btn(p, 'Nhập nội dung').click()
          await btn(dialog(p), 'Dán nội dung có sẵn').click()
          const d = dialog(p)
          await expect(d.getByRole('radio')).toHaveCount(6)
          await expect(btn(d, 'Dán văn bản / giáo trình')).toHaveAttribute('aria-pressed', 'true')
          await btn(d, 'Rút gọn đoạn dài').click()
          await expect(btn(d, 'Rút gọn đoạn dài')).toHaveAttribute('aria-pressed', 'true')
          await d.getByLabel('Số slide mong muốn (2–20)').fill('2')
          await d
            .getByLabel('Nội dung có sẵn (giáo trình, đề cương, bài đọc)')
            .fill('Giáo trình thiên văn học trình bày chi tiết định luật Kepler về quỹ đạo elip và vận tốc hành tinh.')
          await btn(d, 'Tạo thêm slide').click()
          await expect(d.getByLabel('Tiêu đề slide', { exact: true })).toBeVisible({ timeout: 55000 })
          await btn(d, 'Chấp nhận và thêm slide').click()
          await expect(d).toHaveCount(0)
          await expect(p.locator('.thumb-item')).toHaveCount(6)
        }
        await p.goto(host)
      }
      info.aiChecked = aiAvailable
        ? env.NODE_ENV === 'test'
          ? 'isolated adapter'
          : 'Gemini API'
        : 'AI_NOT_CONFIGURED'
      await record({ ...info })
    }
    async function pptx(atEditor, accept) {
      if (atEditor) await btn(p, 'Nhập nội dung').click()
      await btn(p, 'Import PowerPoint').click()
      const d = dialog(p)
      await d.getByLabel('Tệp PowerPoint', { exact: true }).setInputFiles(file)
      await btn(d, 'Tải lên và phân tích').click()
      await expect(d.locator('.intake-paper')).toContainText('Quỹ đạo và chuyển động')
      await expect(d.getByText(/Slide 3 ·.*Đối tượng phức tạp/)).toBeVisible()
      await expect
        .poll(() =>
          d
            .locator('.intake-paper img')
            .evaluateAll((imgs) => imgs.some((i) => i.complete && i.naturalWidth > 0))
        )
        .toBe(true)
      if (!accept) {
        await btn(d, 'Đóng').click()
        return
      }
      await btn(d, atEditor ? 'Chấp nhận và thêm slide' : 'Chấp nhận và mở Editor').click()
      await expect(d).toHaveCount(0)
      await expect(p.locator('.editor-header')).toBeVisible()
    }
    if (!info.deck) {
      await pptx(false, true)
      info.deck = new URL(p.url()).searchParams.get('deck')
      doc = await get(info.deck)
      info.deckTitle = doc.title
      await record({ ...info })
    } else await p.goto(host + '/editor/?deck=' + info.deck)
    doc = await get(info.deck)
    if (doc.slides.length === 3 && doc.status === 'Working') {
      if (!aiAvailable) await ai(true)
      const ids = doc.slides.map((s) => s.slideId)
      await p.getByLabel('Ghi chú giảng viên', { exact: true }).fill(note)
      await pptx(true, false)
      await expect(p.getByLabel('Ghi chú giảng viên', { exact: true })).toHaveValue(note)
      assert.notEqual((await get(info.deck)).slides[0].notes, note)
      await pptx(true, true)
      await expect(p.locator('.thumb-item')).toHaveCount(6)
      await p.reload()
      await expect(p.locator('.editor-header')).toBeVisible()
      doc = await get(info.deck)
      assert.deepEqual(
        doc.slides.slice(0, 3).map((s) => s.slideId),
        ids
      )
      assert.equal(doc.slides[0].notes, note)
      assert.ok(doc.slides[0].visual.objects.some((o) => o.type === 'shape'))
      await p.getByLabel('Tiêu đề slide', { exact: true }).fill('Quỹ đạo sau chỉnh sửa')
      await btn(p, 'Lưu').click()
      await expect(btn(p, 'Lưu')).toBeDisabled()
      await btn(p, 'Xem trước').click()
      await expect(dialog(p)).toContainText('Quỹ đạo sau chỉnh sửa')
      await btn(dialog(p), 'Đóng').click()
      await p.reload()
      await expect(p.getByLabel('Tiêu đề slide', { exact: true })).toHaveValue(
        'Quỹ đạo sau chỉnh sửa'
      )
      doc = await get(info.deck)
      assert.equal(
        doc.slides[0].visual.objects.find((o) => o.id === doc.slides[0].visual.titleObject).text,
        'Quỹ đạo sau chỉnh sửa'
      )
      await btn(p,'Nhập nội dung').click()
      await btn(p,'Dùng nội dung slide đang chọn').click()
      const sourceText=await dialog(p).getByLabel('Yêu cầu của bạn').inputValue()
      assert.ok(sourceText.includes('Quỹ đạo sau chỉnh sửa') && sourceText.includes('Quan sát bầu trời'))
      assert.ok(!sourceText.includes(note))
      await btn(dialog(p),'Hủy').click()
      if (aiAvailable && env.NODE_ENV === 'test') {
        const shapesBefore = await p.locator('.canvas-wrap .sheet-object.shape').count()
        const imagesBefore = await p.locator('.canvas-wrap .sheet-object.image').count()
        assert.ok(shapesBefore >= 1 && imagesBefore >= 1)
        await btn(p, 'Hỗ trợ AI').click()
        const assist = dialog(p)
        await btn(assist, 'Rút gọn chữ trên slide').click()
        await expect(assist.getByLabel('Lưu chi tiết lược bỏ vào Ghi chú giảng viên')).toBeChecked()
        await btn(assist, 'Tạo đề xuất AI').click()
        await expect(btn(assist, 'Áp dụng vào slide')).toBeVisible({ timeout: 55000 })
        await assist.getByLabel('Tiêu đề đề xuất').fill('Quỹ đạo rút gọn bằng AI')
        await btn(assist, 'Áp dụng vào slide').click()
        await expect(assist).toHaveCount(0)
        await expect(p.getByLabel('Tiêu đề slide', { exact: true })).toHaveValue('Quỹ đạo rút gọn bằng AI')
        await expect(p.locator('.canvas-wrap .sheet-object.shape')).toHaveCount(shapesBefore)
        await expect(p.locator('.canvas-wrap .sheet-object.image')).toHaveCount(imagesBefore)
        await expect(p.getByLabel('Ghi chú giảng viên', { exact: true })).toHaveValue(new RegExp(note))
        await btn(p, 'Hoàn tác').click()
        await expect(p.getByLabel('Tiêu đề slide', { exact: true })).toHaveValue('Quỹ đạo sau chỉnh sửa')
        await expect(p.getByLabel('Ghi chú giảng viên', { exact: true })).toHaveValue(note)
      }
      if(env.NODE_ENV==='test') await checkImportedText(p,4,'pptx')
      info.slideCount = doc.slides.length
      info.rid = doc.rid
      await record({ ...info })
    }
    assert.equal(doc.slides.length, 6)
    assert.deepEqual(errors, [])
  } finally {
    await teacher.close()
  }
  const first = doc.slides[0],
    future = doc.slides[2]
  async function checkSlides({ p, a, screen, sid, room }) {
    await expect(p.locator('.uf-stage').first()).toContainText(first.title)
    await expect(screen.locator('.project-paper')).toContainText(first.title)
    await expect(a.locator('.uf-stage').first()).toContainText(first.title)
    for (const page of [a, screen])
      await expect
        .poll(() =>
          page
            .locator('.uf-stage .sheet-object.image img')
            .evaluateAll((imgs) => imgs.some((im) => im.naturalWidth > 0))
        )
        .toBe(true)
    const allowed = await a.request.get(
      room + '/api/sessions/' + sid + '/slides/' + first.slideId + '?role=guest'
    )
    assert.equal(allowed.status(), 200)
    assert.ok(!JSON.stringify(await allowed.json()).includes(note))
    const privateSlide = await a.request.get(
      room + '/api/sessions/' + sid + '/slides/' + future.slideId + '?role=guest'
    )
    assert.ok([403, 404].includes(privateSlide.status()))
    await expect(screen.locator('body')).not.toContainText(note)
  }
  return quizBrowser(browser, {
    env,
    label,
    resume: info,
    record,
    audiences,
    exportPath,
    checkSlides,
  })
}
