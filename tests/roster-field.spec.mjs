import { test, expect } from '@playwright/test'
import webpack from 'next/dist/compiled/webpack/webpack.js'
import { resolve, join } from 'node:path'
import { mkdir, mkdtemp } from 'node:fs/promises'

test('Combobox MSSV · adapter cách ly, bàn phím, cảm ứng, focus và phản hồi lỗi', async ({
  browser,
}) => {
  const dir = resolve('.local/tests')
  await mkdir(dir, { recursive: true })
  const out = await mkdtemp(join(dir, 'roster-field-'))
  const compiler = webpack.webpack({
    mode: 'production',
    devtool: false,
    entry: resolve('tests/fixtures/student-field.tsx'),
    resolve: { extensions: ['.tsx', '.ts', '.js'] },
    module: {
      rules: [
        {
          test: /\.tsx?$/,
          loader: resolve('tests/fixtures/preview-typescript.cjs'),
        },
      ],
    },
    optimization: { minimize: false },
    output: { path: out, filename: 'fixture.js' },
  })
  try {
    await new Promise((ok, fail) =>
      compiler.run((err, stats) => {
        if (err || stats.hasErrors())
          fail(err || Error(stats.toString({ all: false, errors: true })))
        else ok()
      })
    )
  } finally {
    await new Promise((ok, fail) =>
      compiler.close((err) => (err ? fail(err) : ok()))
    )
  }
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  })
  try {
    const page = await context.newPage()
    await page.route('**/field-fixture', (r) =>
      r.fulfill({
        contentType: 'text/html',
        body: '<meta name="viewport" content="width=device-width, initial-scale=1"><div id="root"></div>',
      })
    )
    const calls = []
    let releaseOld
    const holdOld = new Promise((resolve) => { releaseOld = resolve })
    await page.route('**/test-roster?*', async (route) => {
      const q = new URL(route.request().url()).searchParams.get('q')
      calls.push(q)
      if (q === '12316') await holdOld
      if (q === 'err') return route.fulfill({ status: 503, body: '' })
      const ids = [
        '12310',
        '12311',
        '12312',
        '12313',
        '12314',
        '12315',
        '12316',
      ]
      await route.fulfill({
        json: ids
          .filter((id) => id.includes(q))
          .map((id) => ({ id, name: 'Học viên thử ' + id })),
      })
    })
    await page.goto(process.env.CLASS_ORIGIN + '/field-fixture')
    await page.addScriptTag({ path: join(out, 'fixture.js') })
    const field = page.getByRole('combobox'),
      name = page.getByLabel('Họ và tên')
    const el = await field.elementHandle()
    await field.fill('12')
    await field.dispatchEvent('compositionstart')
    await field.fill('123')
    await expect(page.getByRole('option')).toHaveCount(0)
    await field.dispatchEvent('compositionend')
    await expect(page.getByRole('option')).toHaveCount(6)
    expect(calls).toEqual(['123'])
    await field.press('Escape')
    await expect(page.getByRole('option')).toHaveCount(0)
    await field.press('ArrowDown')
    await field.press('ArrowDown')
    await field.press('Enter')
    await expect(name).toHaveValue('Học viên thử 12311')
    await field.fill('123')
    await expect(name).toHaveValue('')
    await expect(page.getByRole('option')).toHaveCount(6)
    await page.getByRole('option').nth(4).tap()
    await expect(name).toHaveValue('Học viên thử 12314')
    expect(await el.evaluate((node) => node === document.activeElement)).toBe(
      true
    )
    await field.fill('12310')
    await expect(name).toHaveValue('Học viên thử 12310')
    await field.fill('999')
    await expect(page.getByText('Không tìm thấy MSSV.')).toBeVisible()
    await field.fill('err')
    await expect(page.getByText('Chưa tải được danh sách lớp.')).toBeVisible()
    await expect(field).toBeFocused()
    await field.fill('12316')
    await expect.poll(() => calls.includes('12316')).toBe(true)
    await field.fill('12310')
    await expect(name).toHaveValue('Học viên thử 12310')
    releaseOld()
    await page.waitForTimeout(200)
    await expect(name).toHaveValue('Học viên thử 12310')
  } finally {
    await context.close()
  }
})
