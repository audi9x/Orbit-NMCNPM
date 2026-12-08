import { chromium } from '@playwright/test'
import { mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { scenarios } from './prototype/scenarios.mjs'
const base = process.env.UX_PREVIEW_URL || 'http://127.0.0.1:4173'
const selected = process.argv[2]
  ? scenarios.filter((s) => s.id === process.argv[2])
  : scenarios.filter((s) => s.id !== '01-login')
if (!selected.length) throw Error('Không tìm thấy mã ảnh trong danh mục.')
const folder = fileURLToPath(new URL('./captures/', import.meta.url))
await mkdir(folder, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', headless: true })
try {
  for (const {
    id,
    route,
    size: [width, height],
    step
  } of selected) {
    const ctx = await browser.newContext({
      viewport: { width, height },
      deviceScaleFactor: 1,
      hasTouch: width < 960
    })
    try {
      const page = await ctx.newPage(),
        errors = []
      page.on('pageerror', (e) => errors.push(e.message))
      await page.goto(base + '/?view=' + route, { waitUntil: 'networkidle' })
      await page.locator('#app > *').first().waitFor()
      await page.evaluate(() =>
        Promise.all([...document.images].map((i) => i.decode()))
      )
      if (step === 'reveal')
        await page
          .locator('.focus-stage')
          .click({ position: { x: 200, y: 210 } })
      if (
        (await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth + 1
        )) ||
        errors.length
      )
        throw Error(id + ' ' + errors.join(','))
      if (id === '01-login') {
        await page
          .locator('svg[data-word="HCMUS"][data-phase="hold"]')
          .waitFor()
        await page.locator('.audi-login-flight').evaluate((el) => {
          const pass = el.getAnimations()[0]
          pass.pause()
          pass.currentTime = 700
        })
      }
      await page.screenshot({
        path: folder + '/' + id + '.png',
        animations: id === '01-login' ? 'allow' : 'disabled'
      })
      console.log(id + ' ' + width + '×' + height)
    } finally {
      await ctx.close()
    }
  }
  console.log(selected.length + ' PNG')
} finally {
  await browser.close()
}
