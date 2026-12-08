import { expect, test } from '@playwright/test'
import { contentBrowser } from './content-browser.mjs'
test('AI và PPTX qua Dashboard / Editor đến phiên, Quiz và kết quả', async ({ browser }) => {
  test.setTimeout(240000)
  await contentBrowser(browser, {
    env: process.env,
    file: process.env.ORBIT_TEST_PPTX,
    label: 'TEST nhập nội dung ' + Date.now(),
  })
})

test('FR-02 · Dashboard và Editor hiển thị số slide, giữ bài cho đến khi xác nhận', async ({ page }) => {
  test.skip(!process.env.ORBIT_TEST_SLIDE_COUNTS, 'Dùng chuỗi phản hồi riêng của suite gemini-count')
  const host = process.env.TEACHER_ORIGIN
  const button = (root, name) => root.getByRole('button', {name, exact:true})
  const dialog = page.getByRole('dialog')
  await page.goto(host)
  await page.getByLabel('Email').fill(process.env.DEMO_EMAIL)
  await page.getByLabel('Mật khẩu', {exact:true}).fill(process.env.DEMO_PASSWORD)
  await button(page, 'Đăng nhập').click()
  let deck
  const saved = async () => {
    const response = await page.request.get(host + '/api/presentations/' + deck + '/editor')
    expect(response.ok()).toBe(true)
    return response.json()
  }
  async function generate(instruction, status = 200) {
    if (deck) await button(page,'Nhập nội dung').click()
    await button(page,'Tạo bằng AI').click()
    await expect(dialog.getByRole('radio')).toHaveCount(6)
    await expect(button(dialog, 'Từ chủ đề / yêu cầu')).toHaveAttribute('aria-pressed', 'true')
    await expect(button(dialog, 'Dán văn bản / giáo trình')).toHaveAttribute('aria-pressed', 'false')
    await dialog.getByLabel('Yêu cầu của bạn').fill(instruction)
    const pending = page.waitForResponse(r => r.url().endsWith('/api/intake/ai') && r.request().method() === 'POST')
    await button(dialog, deck ? 'Tạo thêm slide' : 'Tạo bài giảng').click()
    expect((await pending).status()).toBe(status)
  }
  const exact = 'Tạo năm slide về quỹ đạo'
  await generate(exact)
  await expect(dialog.getByLabel('Slide xem trước').locator('option')).toHaveCount(5)
  await expect(dialog.getByRole('alert')).toHaveCount(0)
  // Return to the Dashboard without creating a deck from the exact preview.
  await button(dialog,'Đóng').click()
  await generate(exact)
  await expect(dialog.getByRole('alert')).toContainText('Số slide yêu cầu là 5. Gemini đã trả về 4 slide.')
  await expect(dialog.getByLabel('Ghi chú giảng viên', { exact: true })).toBeVisible()
  await dialog.getByLabel('Tiêu đề slide', {exact:true}).fill('Bản nháp đã đọc')
  await button(dialog,'Chấp nhận và mở Editor').click()
  await expect(page.locator('.thumb-item')).toHaveCount(4)
  deck = new URL(page.url()).searchParams.get('deck')
  const before = await saved()
  expect(before.slides[0].title).toBe('Bản nháp đã đọc')

  await generate(exact)
  await expect(dialog.getByRole('alert')).toContainText('Số slide yêu cầu là 5. Gemini đã trả về 6 slide.')
  await button(dialog,'Sửa yêu cầu').click()
  await expect(dialog.getByLabel('Yêu cầu của bạn')).toHaveValue(exact)
  await button(dialog,'Hủy').click()
  expect((await saved()).slides).toEqual(before.slides)

  await generate('Giải thích quỹ đạo cho lớp 4')
  await expect(dialog.getByRole('alert')).toContainText('Số slide mặc định là 5. Gemini đã trả về 4 slide.')
  await button(dialog,'Chấp nhận và thêm slide').click()
  await expect(page.locator('.thumb-item')).toHaveCount(8)
  await page.reload()
  await expect(page.locator('.thumb-item')).toHaveCount(8)
  const accepted = await saved()
  expect(accepted.slides.slice(0,4)).toEqual(before.slides)
  for (const count of [1,21]) {
    await test.step('Từ chối phản hồi ' + count + ' slide', async () => {
      await generate(exact,422)
      await expect(dialog.getByRole('alert')).toContainText('Gemini đã trả về ' + count + ' slide, ngoài giới hạn 2–20. Số cần tạo là 5.')
      await expect(button(dialog,'Chấp nhận và thêm slide')).toHaveCount(0)
      await button(dialog,'Hủy').click()
      expect((await saved()).slides).toEqual(accepted.slides)
    })
  }
})
