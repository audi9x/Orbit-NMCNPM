import { test, expect } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { observeSkywriting } from './skywriting-cycle.mjs'

const title = 'ĐỒ ÁN - NHẬP MÔN CÔNG NGHỆ PHẦN MỀM'
const lettering = ['H-left', 'H-right', 'H-bar', 'C', 'M-left', 'M-diagonals', 'M-right', 'U', 'S']
for (const [width, height] of [[1440, 900], [390, 844], [320, 568]]) {
  test.describe(`Login ${width}×${height}`, () => {
    test.use({ viewport: { width, height }, isMobile: width < 600, hasTouch: width < 600, deviceScaleFactor: 1 })
    test('máy bay viết trọn HCMUS dưới form theo đúng vị trí, hướng và mặt nạ', async ({ page }) => {
      test.setTimeout(90000)
      await page.goto(process.env.TEACHER_ORIGIN)
      await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible()
      await expect(page.getByText('HCMUS', { exact: true })).toHaveCount(0)
      const form = page.getByRole('form', { name: 'Đăng nhập' })
      const sky = page.locator('svg[data-word="HCMUS"][data-cycle]')
      await expect(sky).toBeVisible()
      const bounds = await form.evaluate(el => {
        const box = el.getBoundingClientRect()
        const title = document.querySelector('.login-title').getBoundingClientRect()
        const ink = document.querySelector('.audi-skywriting-ink').getBoundingClientRect()
        const kicker = parseFloat(getComputedStyle(document.querySelector('.login-kicker')).fontSize)
        return {
          centered: Math.abs((box.left + box.right) / 2 - innerWidth / 2) < 1,
          inside: box.left >= 0 && box.right <= innerWidth && box.bottom <= innerHeight && title.top >= 0,
          hierarchy: kicker === (innerWidth <= 540 ? 18 : 19) && title.bottom < box.top,
          inkBelow: ink.top >= box.bottom && ink.bottom <= innerHeight && ink.left >= 0 && ink.right <= innerWidth,
          overflow: document.documentElement.scrollWidth > innerWidth || document.documentElement.scrollHeight > innerHeight + 1,
          touches: [...el.querySelectorAll('input,button')].every(control => {
            const b = control.getBoundingClientRect()
            return b.height >= 44 && control.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2))
          }),
        }
      })
      expect(bounds).toEqual({ centered: true, inside: true, hierarchy: true, inkBelow: true, overflow: false, touches: true })
      const large = page.locator('.audi-login-flight')
      const start = await large.evaluate(el => getComputedStyle(el).transform)
      await expect.poll(() => large.evaluate(el => getComputedStyle(el).transform)).not.toBe(start)
      const report = await sky.evaluate(observeSkywriting)
      expect(report.strokeOrder).toEqual(lettering)
      expect(report.phases).toEqual(['draw', 'exit', 'plane-fade', 'hold', 'drawing-fade'])
      expect(report.fullAtHold).toBe(true)
      expect(report.minFadeOpacity).toBeLessThan(.05)
      expect(report.maxPositionPx).toBeLessThan(.2)
      expect(report.maxHeadingDeg).toBeLessThan(.5)
      expect(report.maxReveal).toBeLessThan(.001)
      expect(report.maxLeapPx).toBeLessThan(.5)
      expect(report.backwardSteps).toBe(0)
      expect(report.stoppedFrames).toBeLessThanOrEqual(Math.max(1, Math.floor(report.movingFrames * .01)))
      if (process.env.LOGIN_CAPTURE_DIR) {
        await page.locator('svg[data-word="HCMUS"][data-phase="hold"]').waitFor({ timeout: 35000 })
        await large.evaluate(el => {
          const pass = el.getAnimations()[0]
          pass.pause()
          pass.currentTime = 700
        })
        await mkdir(process.env.LOGIN_CAPTURE_DIR, { recursive: true })
        await page.screenshot({ path: join(process.env.LOGIN_CAPTURE_DIR, `login-${width}x${height}.png`) })
      }
    })
  })
}

test('Login · giảm chuyển động, thứ tự Tab và khung nhìn khi nhập trên điện thoại', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto(process.env.TEACHER_ORIGIN)
  const layer = page.locator('.audi-skywriting-layer')
  const sky = page.locator('svg[data-word="HCMUS"]')
  await expect(sky).toBeAttached()
  await expect(layer).toBeHidden()
  await expect(page.locator('.audi-login-flight')).toBeHidden()
  await page.keyboard.press('Tab')
  await expect(page.getByLabel('Email')).toBeFocused()
  await page.keyboard.press('Tab')
  const password = page.getByLabel('Mật khẩu', { exact: true })
  await expect(password).toBeFocused()
  await page.setViewportSize({ width: 320, height: 300 })
  await password.fill('sample')
  await page.keyboard.press('Tab')
  const eye = page.getByRole('button', { name: 'Hiển thị ký tự' })
  await expect(eye).toBeFocused()
  await eye.press('Space')
  await expect(password).toHaveAttribute('type', 'text')
  await expect(eye).toHaveAttribute('aria-pressed', 'true')
  await eye.press('Space')
  await expect(password).toHaveAttribute('type', 'password')
  await expect(password).toHaveValue('sample')
  await page.keyboard.press('Tab')
  const submit = page.getByRole('button', { name: 'Đăng nhập', exact: true })
  await expect(submit).toBeFocused()
  await expect(submit).toBeInViewport({ ratio: 1 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await expect(sky).toHaveAttribute('data-phase', 'draw')
  const scale = await sky.getAttribute('data-scale')
  await page.setViewportSize({ width: 1440, height: 900 })
  await expect.poll(() => sky.getAttribute('data-scale')).not.toBe(scale)
  await expect(sky.locator('[data-sky-letter]')).toHaveCount(lettering.length)
  await expect(password).toHaveValue('sample')
})

test('Login · xác thực sai, trạng thái chờ và phiên Presenter sau khi tải lại', async ({ page }) => {
  await page.goto(process.env.TEACHER_ORIGIN)
  const form = page.getByRole('form', { name: 'Đăng nhập' })
  const password = page.getByLabel('Mật khẩu', { exact: true })
  await page.getByLabel('Email').fill(process.env.DEMO_EMAIL)
  await password.fill(randomUUID())
  let release
  const gate = new Promise(resolve => { release = resolve })
  // Hold the first request in transit so the loading state is observed deterministically.
  await page.route('**/api/auth/login', async route => { await gate; await route.continue() }, { times: 1 })
  const response = () => page.waitForResponse(r => r.url().endsWith('/api/auth/login') && r.request().method() === 'POST')
  const invalid = response()
  try {
    await form.getByRole('button', { name: 'Đăng nhập', exact: true }).click()
    await expect(form).toHaveAttribute('aria-busy', 'true')
    await expect(form.getByRole('button', { name: 'Đang đăng nhập…' })).toBeDisabled()
  } finally {
    release()
  }
  expect((await invalid).status()).toBe(401)
  await expect(form.getByRole('alert')).toHaveText('Email hoặc mật khẩu chưa đúng.')
  await expect(form).toHaveAttribute('aria-busy', 'false')
  await password.fill(process.env.DEMO_PASSWORD)
  const valid = response()
  await password.press('Enter')
  expect((await valid).status()).toBe(200)
  await expect(page.getByRole('heading', { name: 'Bài giảng của tôi' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('button', { name: 'Trình chiếu' }).first()).toBeVisible()
})
