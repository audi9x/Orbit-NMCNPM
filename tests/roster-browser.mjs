import { expect } from '@playwright/test'
import assert from 'node:assert/strict'
import Excel from 'exceljs'

const button = (p, name) => p.getByRole('button', { name, exact: true })
const members = [
  ['001A', 'Sinh viên Mẫu Ánh'],
  ['001B', 'Sinh viên Mẫu Bình'],
  ['001C', 'Sinh viên Mẫu Chi'],
  ['001D', 'Sinh viên Mẫu Dũng'],
  ['001E', 'Sinh viên Mẫu Én'],
  ['001F', 'Sinh viên Mẫu Giang'],
  ['001G', 'Sinh viên Mẫu Hà'],
  ['001H', 'Sinh viên Mẫu Khôi'],
]
export async function exerciseRosterFlow(
  browser,
  { env, label, record = async () => {}, resume = {} }
) {
  const info = { className: label, ...resume }
  const teacher = await browser.newContext({ viewport: { width: 1366, height: 768 } }),
    student = await browser.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    }),
    other = await browser.newContext()
  async function checkpoint(step) {
    info.step = step
    await record({ ...info })
  }
  try {
    const p = await teacher.newPage(),
      g = await student.newPage(),
      lost = await other.newPage(),
      errors = []
    for (const page of [p, g, lost]) page.on('pageerror', (e) => errors.push(e.name))
    await p.goto(env.TEACHER_ORIGIN)
    await p.getByLabel('Email').fill(env.DEMO_EMAIL)
    await p.getByLabel('Mật khẩu', { exact: true }).fill(env.DEMO_PASSWORD)
    const login = p.waitForResponse((r) => r.url().endsWith('/api/auth/login'))
    await button(p, 'Đăng nhập').click()
    assert.equal((await login).status(), 200)
    await expect(p.getByRole('heading', { name: 'Bài giảng của tôi' })).toBeVisible()
    await checkpoint('login')
    await button(p, 'Lớp học').click()
    await expect(button(p, 'Tạo lớp')).toBeVisible()
    const existing = p
      .locator('.class-card')
      .filter({ has: p.getByRole('heading', { name: label, exact: true }) })
    if ((await existing.count()) === 0) {
      await button(p, 'Tạo lớp').click()
      await p.getByRole('dialog').getByLabel('Tên lớp', { exact: true }).fill(label)
      const created = p.waitForResponse(
        (r) => new URL(r.url()).pathname === '/api/classes' && r.request().method() === 'POST'
      )
      await button(p, 'Lưu lớp').click()
      info.classId = (await (await created).json()).id
    } else {
      const classes = await (await p.request.get(env.TEACHER_ORIGIN + '/api/classes')).json()
      const matches = classes.filter((x) => x.name === label)
      assert.equal(matches.length, 1)
      if (info.classId) assert.equal(matches[0].id, info.classId)
      info.classId = matches[0].id
      await existing.getByRole('button', { name: /^Danh sách lớp/ }).click()
    }
    await expect(p.getByRole('heading', { name: label, exact: true, level: 1 })).toBeVisible()
    await checkpoint('class')
    const getMembers = async () =>
      (await (await p.request.get(env.TEACHER_ORIGIN + '/api/classes/' + info.classId)).json())
        .members
    async function importFile(name, buffer, previousCount, expected) {
      await button(p, 'Import Excel / CSV').click()
      await p
        .locator('input[type=file]')
        .setInputFiles({ name, mimeType: 'application/octet-stream', buffer })
      await button(p, 'Xem trước danh sách').click()
      await expect(p.getByRole('heading', { name: 'Xem trước danh sách' })).toBeVisible()
      await expect(p.getByText(expected, { exact: false })).toBeVisible()
      assert.equal((await getMembers()).length, previousCount)
      const written = p.waitForResponse((r) => new URL(r.url()).pathname.endsWith('/confirm'))
      await button(p, 'Xác nhận nhập').click()
      const saved = await written
      assert.equal(saved.status(), 201)
      await expect(p.getByRole('heading', { name: label, exact: true, level: 1 })).toBeVisible()
      return new URL(saved.url()).pathname.split('/').at(-2)
    }
    let rows = await getMembers()
    if (rows.length === 0) {
      const book = new Excel.Workbook(),
        sheet = book.addWorksheet('Sinh viên')
      sheet.addRows([
        ['MSSV', 'Họ tên', 'Lớp', 'Ghi chú'],
        ...members.map(([code, name]) => [code, name, 'Nhóm mẫu', 'Dữ liệu tổng hợp']),
      ])
      info.excelImportId = await importFile(
        'roster-tong-hop.xlsx',
        Buffer.from(await book.xlsx.writeBuffer()),
        0,
        'Thêm mới 8'
      )
    }
    rows = await getMembers()
    assert.equal(rows.length, 8)
    assert.equal(rows[0].code, '001A')
    await checkpoint('xlsx')
    if (rows[0].note !== '') {
      const csv =
        '\uFEFFMSSV,Họ tên,Ghi chú\r\n001A,Sinh viên Mẫu Ánh,\r\n001B,Sinh viên Mẫu Bình,Dữ liệu tổng hợp\r\n'
      info.csvImportId = await importFile('roster-cap-nhat.csv', Buffer.from(csv), 8, '(để trống)')
    }
    rows = await getMembers()
    assert.equal(rows[0].note, '')
    assert.equal(rows[0].group, 'Nhóm mẫu')
    info.memberId = rows[0].id
    info.memberCount = rows.length
    await checkpoint('csv')
    if (!info.sessionId) {
      await button(p, 'Bài giảng').click()
      const deck = p
        .locator('.deck-card')
        .filter({ has: p.getByRole('heading', { name: 'Khám phá Hệ Mặt Trời', exact: true }) })
      await deck.getByRole('button', { name: 'Trình chiếu', exact: true }).click()
      await p.getByLabel('Gắn lớp').selectOption(info.classId)
      await p.getByLabel('Cho phép Guest không có MSSV').uncheck()
      await button(p.getByRole('dialog'), 'Trình chiếu').click()
      await expect(p.getByRole('link', { name: 'Link tham gia' })).toBeVisible()
      info.sessionId = new URL(p.url()).searchParams.get('s')
      assert.ok(info.sessionId)
    } else await p.goto(env.TEACHER_ORIGIN + '/?s=' + info.sessionId)
    await expect(p.locator('.uf-host-name')).toContainText(label)
    const invite = await p.getByRole('link', { name: 'Link tham gia' }).getAttribute('href')
    assert.ok(
      new URL(invite).origin === new URL(env.CLASS_ORIGIN).origin,
      'Origin lớp do Presenter cấp'
    )
    await checkpoint('session')
    let joinCount = 0,
      lookupCount = 0
    g.on('request', (r) => {
      if (new URL(r.url()).pathname === '/api/join') joinCount++
      if (new URL(r.url()).pathname === '/api/join/lookup') lookupCount++
    })
    await g.goto(invite)
    const field = g.getByRole('combobox'),
      name = g.getByLabel('Họ và tên'),
      go = button(g, 'Tham gia phòng')
    await expect(field).toBeVisible()
    await expect(button(g, 'Guest')).toBeDisabled()
    await field.fill('00')
    await g.waitForTimeout(260)
    assert.equal(lookupCount, 0)
    await expect(go).toBeDisabled()
    await field.dispatchEvent('compositionstart')
    await field.fill('001')
    await g.waitForTimeout(240)
    assert.equal(lookupCount, 0)
    await field.dispatchEvent('compositionend')
    await expect(g.getByRole('option')).toHaveCount(6)
    await g.getByRole('option').nth(1).tap()
    await expect(name).toHaveValue(members[1][1])
    await expect(field).toBeFocused()
    await field.fill('001A')
    await expect(name).toHaveValue('')
    await expect(name).toHaveValue(members[0][1])
    assert.equal(await name.evaluate((el) => el.readOnly), true)
    await field.press('Enter')
    assert.equal(joinCount, 0)
    assert.equal(
      (await student.cookies()).some((c) => c.name.startsWith('orbit_student_')),
      false
    )
    const admitted = g.waitForResponse((r) => new URL(r.url()).pathname === '/api/join')
    await go.click()
    assert.equal((await admitted).status(), 201)
    const ownHeader = g.locator('.uf-guest-head')
    await expect(ownHeader).toContainText(members[0][1])
    const readSelf = async () =>
      (
        await (
          await g.request.get(env.CLASS_ORIGIN + '/api/sessions/' + info.sessionId + '/views/guest')
        ).json()
      ).self
    const who = await readSelf()
    info.participantId = who.participantId
    assert.equal(who.className, label)
    await checkpoint('student')
    await g.reload()
    await expect(ownHeader).toContainText('001A')
    // The Guest room hides its connection status only after a real Socket.IO subscription.
    await expect(g.locator('.lesson-viewer .uf-status')).toHaveCount(0)
    assert.deepEqual(await readSelf(), who)
    await g.goto(invite)
    await g.getByRole('combobox').fill('001A')
    await expect(g.getByLabel('Họ và tên')).toHaveValue(members[0][1])
    await button(g, 'Tham gia phòng').click()
    await expect(ownHeader).toContainText(members[0][1])
    assert.deepEqual(await readSelf(), who)
    await lost.goto(invite)
    await lost.getByRole('combobox').fill('001A')
    await expect(lost.getByLabel('Họ và tên')).toHaveValue(members[0][1])
    const denied = lost.waitForResponse((r) => new URL(r.url()).pathname === '/api/join')
    await button(lost, 'Tham gia phòng').click()
    assert.equal((await denied).status(), 409)
    await expect(lost.locator('form').getByRole('alert')).toContainText('liên hệ giảng viên')
    const unused = await lost.request.get(
      env.CLASS_ORIGIN + '/api/sessions/' + info.sessionId + '/views/guest'
    )
    assert.equal(unused.status(), 401)
    assert.deepEqual(errors, [])
    info.claimedCode = '001A'
    info.unclaimedExample = '001B'
    info.status = 'Active'
    info.reload = true
    info.rejoin = true
    info.socketLiveAfterReload = true
    info.secondDeviceStatus = 409
    await checkpoint('verified')
    return info
  } finally {
    await Promise.all([teacher.close(), student.close(), other.close()])
  }
}
