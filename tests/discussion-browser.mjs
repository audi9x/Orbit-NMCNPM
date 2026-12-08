import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { expect } from '@playwright/test'
import { captureUX } from './ux-evidence.mjs'

const button = (page, name) => page.getByRole('button', { name, exact: true })
const row = (page, text) =>
  page
    .locator('article.chat-row')
    .filter({ has: page.getByText(text, { exact: true }) })
    .first()
async function send(page, text, priv = false) {
  const composer = page.locator('.live-chat > .chat-compose')
  await composer.locator('textarea').fill(text)
  if(await page.evaluate(()=>matchMedia('(pointer:coarse)').matches))
    await button(composer, priv ? 'Gửi riêng' : 'Gửi tin nhắn').click()
  else await composer.locator('textarea').press('Enter')
  await expect(composer.locator('textarea')).toHaveValue('')
}
export async function discussionBrowser(
  browser,
  { env, label, record = async () => {}, resume = {}, audiences }
) {
  const teacher = await browser.newContext({ viewport: { width: 1366, height: 768 } })
  const student =
    audiences?.[0] || (await browser.newContext({ viewport: { width: 1440, height: 900 } }))
  const guest =
    audiences?.[1] ||
    (await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    }))
  const mark = randomUUID().slice(0, 6),
    info = { ...resume, className: label },
    errors = []
  async function checkpoint(phase) {
    info.phase = phase
    await record({ ...info })
  }
  try {
    const p = await teacher.newPage(),
      s = await student.newPage(),
      g = await guest.newPage()
    for (const page of [p, s, g]) page.on('pageerror', (e) => errors.push(e.name))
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
    const card = p
      .locator('.class-card')
      .filter({ has: p.getByRole('heading', { name: label, exact: true }) })
    if (await card.count()) {
      assert.ok(info.classId, 'Tên lớp đã có trước lần nghiệm thu này')
      await card.getByRole('button', { name: /^Danh sách lớp/ }).click()
    } else {
      await button(p, 'Tạo lớp').click()
      await p.getByRole('dialog').getByLabel('Tên lớp', { exact: true }).fill(label)
      const created = p.waitForResponse(
        (r) => new URL(r.url()).pathname === '/api/classes' && r.request().method() === 'POST'
      )
      await button(p, 'Lưu lớp').click()
      info.classId = (await (await created).json()).id
    }
    await expect(p.getByRole('heading', { name: label, exact: true, level: 1 })).toBeVisible()
    await checkpoint('class')
    const list = (
      await (await p.request.get(env.TEACHER_ORIGIN + '/api/classes/' + info.classId)).json()
    ).members
    if (!list.length) {
      await button(p, 'Import Excel / CSV').click()
      const bytes = Buffer.from(
        'MSSV,Họ tên\r\nC003-A,An Tương Tác\r\nC003-B,Bình Tương Tác\r\nC003-C,Chi Tương Tác\r\n'
      )
      await p
        .locator('input[type=file]')
        .setInputFiles({ name: 'lop-tuong-tac.csv', mimeType: 'text/csv', buffer: bytes })
      await button(p, 'Xem trước danh sách').click()
      await button(p, 'Xác nhận nhập').click()
      await expect(p.getByRole('heading', { name: '3 sinh viên' })).toBeVisible()
    }
    if (!info.sid) {
      await button(p, 'Bài giảng').click()
      const deck = p
        .locator('.deck-card')
        .filter({ has: p.getByRole('heading', { name: 'TicketBox', exact: true }) })
      await button(deck, 'Trình chiếu').click()
      await p.getByLabel('Gắn lớp').selectOption(info.classId)
      await p.getByLabel('Cho phép Guest không có MSSV').check()
      await button(p.getByRole('dialog'), 'Trình chiếu').click()
      await expect(p.getByRole('link', { name: 'Link tham gia' })).toBeVisible()
      info.sid = new URL(p.url()).searchParams.get('s')
    } else await p.goto(env.TEACHER_ORIGIN + '/?s=' + info.sid)
    await expect(p.locator('.uf-host-name')).toContainText(label)
    await checkpoint('session')
    const link = await p.getByRole('link', { name: 'Link tham gia' }).getAttribute('href')
    assert.ok(new URL(link).origin === new URL(env.CLASS_ORIGIN).origin)
    await Promise.all([s.goto(link), g.goto(link)])
    await expect(s.getByRole('combobox')).toBeVisible()
    await button(s, 'Sinh viên').click()
    await s.getByRole('combobox').fill('C003-A')
    await expect(s.getByLabel('Họ và tên')).toHaveValue('An Tương Tác')
    await button(s, 'Tham gia phòng').click()
    await expect(s.locator('.uf-guest-head')).toContainText('An Tương Tác')
    await expect(g.getByRole('combobox')).toBeVisible()
    await button(g, 'Guest').click()
    await button(g, 'Tham gia phòng').click()
    await expect(g.locator('.uf-guest-head')).toBeVisible()
    const guestView = async (page) =>
      await (
        await page.request.get(env.CLASS_ORIGIN + '/api/sessions/' + info.sid + '/views/guest')
      ).json()
    const self = (await guestView(s)).self
    info.studentParticipant = self.participantId
    const pop = p.waitForEvent('popup')
    await button(p, 'Mở màn chiếu').click()
    const screen = await pop
    await screen.waitForURL((url) => url.pathname === '/screen/', {
      waitUntil: 'domcontentloaded',
      timeout: 30000,
    })
    await expect(screen.locator('.project-paper')).toBeVisible({ timeout: 15000 })
    const baseSlide = await s.locator('.lesson-surface').boundingBox()
    await button(s, 'Mở Chat').click()
    const desk = await s.locator('.lesson-surface').boundingBox(),
      panel = await s.locator('.live-chat').boundingBox()
    assert.ok(desk.width < baseSlide.width)
    assert.ok(Math.abs(desk.width / desk.height - 16 / 9) < 0.04)
    assert.ok(
      Math.abs(panel.height - desk.height) < 8,
      'Chiều cao Chat ' + panel.height + ' và slide ' + desk.height
    )
    async function mobileChat() {
      await button(g, 'Cài đặt phòng').click()
      await g.getByRole('dialog').getByRole('button', { name: /^Chat/ }).click()
      await expect(g.locator('.live-chat[role=dialog]')).toBeVisible()
    }
    await mobileChat()
    await button(p, 'Chat').click()
    const notice = 'Thông báo lớp ' + mark,
      hello = 'Xin chào từ sinh viên ' + mark,
      anon = 'Guest đang theo giảng ' + mark
    await send(p, notice)
    for (const page of [s, g]) await expect(row(page, notice)).toBeVisible()
    if(env.NODE_ENV==='test'){
      const endpoint=env.CLASS_ORIGIN+'/api/sessions/'+info.sid+'/discussion?role=guest'
      const field=s.locator('.live-chat > .chat-compose textarea')
      const simultaneous=button(s,'Gửi tin nhắn')
      let release
      const held=new Promise(resolve=>{release=resolve})
      let acknowledge
      const committed=new Promise(resolve=>{acknowledge=resolve})
      let sent=0
      const holdResponse=async route=>{
        if(route.request().method()!=='POST')return route.continue()
        sent++
        const response=await route.fetch()
        acknowledge()
        await held
        await route.fulfill({response})
      }
      await s.route(endpoint,holdResponse)
      try{
        await field.fill('  ')
        await field.press('Enter')
        await field.fill(hello)
        await field.press('Enter')
        await committed
        await field.press('Enter')
        await simultaneous.dispatchEvent('click')
        await field.fill('Nội dung gõ trong lúc chờ')
        const ack=s.waitForResponse(r=>r.url()===endpoint && r.request().method()==='POST')
        release()
        await ack
        await expect(field).toHaveValue('Nội dung gõ trong lúc chờ')
        await expect(field).toBeFocused()
        assert.equal(sent,1)
        await field.fill('')
      }finally{release();await s.unroute(endpoint,holdResponse)}
    }else await send(s, hello)
    await expect(row(p, hello).locator('b').first()).toHaveText('An Tương Tác')
    await send(g, anon)
    await expect(row(p, anon).locator('b').first()).toHaveText('Guest 1')
    await button(row(p, notice), 'Ghim').click()
    await expect(row(s, notice)).toContainText('Đã ghim')
    await expect(s.getByRole('group',{name:'Phản ứng nhanh'})).toHaveCount(0)
    await expect(row(s,notice).getByRole('button',{name:/^Thả /})).toHaveCount(0)
    const trigger=button(row(s,notice),'Thêm biểu cảm')
    await trigger.hover()
    const picker = row(s,notice).getByRole('group',{name:'Chọn biểu cảm'})
    await expect(picker).toBeVisible()
    assert.deepEqual(await picker.getByRole('button').allTextContents(),['👍','❤️','😂','😮','👏'])
    await trigger.press('Escape')
    await expect(picker).toHaveCount(0)
    await trigger.press('Enter')
    await button(picker,'Thích').click()
    await expect(button(row(g, notice), 'Thả 👍')).toContainText('1')
    await expect(button(row(s, notice), 'Thả 👍')).toHaveAttribute('aria-pressed', 'true')
    await button(row(g,hello),'Thêm biểu cảm').tap()
    await captureUX(g,'chat-picker-mobile')
    await button(row(g,hello),'Trái tim').tap()
    await expect(button(row(s,hello),'Thả ❤️')).toHaveText('❤️ 1')
    await expect(row(s,notice).getByRole('button',{name:'Thả ❤️'})).toHaveCount(0)
    await captureUX(s,'chat-desktop')
    await button(row(g,hello),'Thả ❤️').tap()
    await expect(button(row(s,hello),'Thả ❤️')).toHaveCount(0)
    await checkpoint('public')
    if (env.NODE_ENV === 'test') {
      const text = '<b>Ví dụ văn bản</b> ' + mark,
        composer = s.locator('.live-chat > .chat-compose')
      const path = new URL('/api/sessions/' + info.sid + '/discussion?role=guest', env.CLASS_ORIGIN)
        .href
      let dropped = false
      const dropAck = async (route) => {
        if (!dropped && route.request().method() === 'POST') {
          dropped = true
          assert.ok((await route.fetch()).ok())
          await route.abort('failed')
        } else await route.continue()
      }
      await s.route(path, dropAck)
      try {
        await composer.locator('textarea').fill(text)
        await button(composer, 'Gửi tin nhắn').click()
        await expect(button(s, 'Thử lại')).toBeVisible()
        await expect(composer.locator('textarea')).toHaveValue(text)
        await button(s, 'Thử lại').click()
        await expect(composer.locator('textarea')).toHaveValue('')
        await expect(p.getByText(text, { exact: true })).toHaveCount(1)
        await expect(row(p, text).locator('p b')).toHaveCount(0)
      } finally {
        await s.unroute(path, dropAck)
      }
      for (let i = 0; i < 4; i++)
        await send(p, 'Đo cuộn ' + i + ' ' + 'Nội dung thực hành. '.repeat(15))
      await expect
        .poll(() => s.locator('.chat-log').evaluate((n) => n.scrollHeight - n.clientHeight))
        .toBeGreaterThan(30)
      const before = (await composer.boundingBox()).y
      await s.locator('.chat-log').evaluate((n) => {
        n.scrollTop = 0
      })
      assert.ok(Math.abs((await composer.boundingBox()).y - before) < 1)
    }
    const mobileInput = g.locator('.live-chat textarea'),
      draft = 'Đang gõ tiếng Việt\nDòng thứ hai'
    await mobileInput.fill('Đang gõ tiếng Việt')
    await mobileInput.press('End')
    await mobileInput.press('Shift+Enter')
    await g.keyboard.insertText('Dòng thứ hai')
    await expect(mobileInput).toHaveValue(draft)
    const el = await mobileInput.elementHandle()
    await mobileInput.evaluate((n) => n.setSelectionRange(5, 5))
    await mobileInput.dispatchEvent('compositionstart', { data: '' })
    const sendDuringComposition=await mobileInput.evaluate(n=>{
      let sent=false
      const observe=()=>{sent=true}
      n.form.addEventListener('submit',observe)
      n.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,isComposing:true}))
      n.form.removeEventListener('submit',observe)
      return sent
    })
    assert.equal(sendDuringComposition,false)
    await mobileInput.dispatchEvent('compositionupdate', { data: 'ế' })
    await send(p, 'Đang nghe ' + mark)
    await expect(row(g, 'Đang nghe ' + mark)).toBeVisible()
    assert.equal(
      await el.evaluate((n) => document.activeElement === n && n.selectionStart === 5),
      true
    )
    await mobileInput.dispatchEvent('compositionend')
    await expect(mobileInput).toHaveValue(draft)
    await g.setViewportSize({ width: 390, height: 460 })
    const boxes = await g.locator('.chat-compose').evaluate((n) => ({
      bottom: n.getBoundingClientRect().bottom,
      v: (visualViewport?.offsetTop || 0) + (visualViewport?.height || innerHeight),
    }))
    assert.ok(boxes.bottom <= boxes.v + 2)
    await expect(mobileInput).toBeFocused()
    await g.setViewportSize({ width: 390, height: 844 })
    await button(g, 'Gửi tin nhắn').click()
    await expect(mobileInput).toHaveValue('')
    await expect(
      p.locator('.chat-row p').filter({ hasText: 'Đang gõ tiếng Việt' }).last()
    ).toHaveJSProperty('textContent', draft)
    await button(g, 'Đóng Chat').click()
    const hostInput = p.locator('.host-chat textarea')
    await hostInput.fill('Bản nháp còn nguyên')
    await button(p, 'Quiz').click()
    await expect(button(p,'Quản lý Quiz')).toBeVisible()
    await button(p, 'Chat').click()
    await expect(hostInput).toHaveValue('Bản nháp còn nguyên')
    await button(p, 'Chuẩn bị').click()
    await button(p, 'Tiêu chuẩn').click()
    const separator = p.getByRole('separator', { name: 'Chiều rộng cột phải' })
    await separator.focus()
    await separator.press('ArrowLeft')
    await expect(hostInput).toHaveValue('Bản nháp còn nguyên')
    await hostInput.fill('')
    assert.ok(await p.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 2))
    const q = 'Câu riêng của An ' + mark,
      answer = 'Giảng viên trả lời riêng ' + mark
    await button(p, 'Phiên').click()
    await button(s, 'Hỏi riêng').click()
    await send(s, q, true)
    await expect(button(p, 'Chat').locator('.uf-unread-dot.is-urgent')).toHaveText('1')
    await button(p, 'Chat').click()
    await expect(button(p, 'Hỏi riêng').locator('.uf-unread-dot.is-urgent')).toHaveText('1')
    await button(p, 'Hỏi riêng').click()
    await expect(button(p, 'Hỏi riêng').locator('.uf-unread-dot')).toHaveCount(0)
    await expect(row(p, q)).toBeVisible()
    await button(row(p, q), 'Trả lời riêng').click()
    const dialog = p.getByRole('dialog', { name: 'Trả lời người học' })
    await dialog.getByLabel('Phản hồi riêng').fill(answer)
    await dialog.getByLabel('Phản hồi riêng').press('Enter')
    await expect(dialog.getByLabel('Phản hồi riêng')).toHaveValue('')
    await expect(dialog.getByLabel('Phản hồi riêng')).toBeFocused()
    await button(dialog,'Đóng').click()
    await expect(s.getByText(answer, { exact: true })).toBeVisible()
    await mobileChat()
    await button(g, 'Hỏi riêng').click()
    await expect(g.getByText(q, { exact: true })).toHaveCount(0)
    await expect(g.getByText(answer, { exact: true })).toHaveCount(0)
    const conversation = async (page) =>
      await (
        await page.request.get(
          env.CLASS_ORIGIN + '/api/sessions/' + info.sid + '/discussion?role=guest'
        )
      ).json()
    const other = await conversation(g)
    assert.ok(!other.messages.some((m) => m.text === q || m.text === answer))
    await expect(screen.getByText(q, { exact: true })).toHaveCount(0)
    await button(row(p, q), 'Chiếu ẩn danh').click()
    await expect(screen.locator('.project-overlay h2')).toHaveText(q)
    await expect(screen.locator('.project-overlay')).not.toContainText('An Tương Tác')
    if(env.NODE_ENV==='test'){
      const unproject=button(row(p,q),'Ngừng chiếu')
      await expect(unproject).toBeVisible()
      await teacher.setOffline(true)
      await unproject.click()
      const retry=button(p.locator('.live-chat'),'Thử lại')
      await expect(retry).toBeVisible()
      await teacher.setOffline(false)
      await retry.click()
    } else await button(row(p,q),'Ngừng chiếu').click()
    await expect(screen.locator('.project-overlay')).toHaveCount(0)
    await checkpoint('private')
    await button(row(s, q), 'Thêm biểu cảm').first().click()
    await button(row(s, q), 'Vỗ tay').click()
    await expect(button(row(p,q),'Thả 👏')).toContainText('1')
    await expect(g.locator('.chat-row button[aria-label="Thả 👏"]')).toHaveCount(0)
    await expect(screen.locator('.reaction-picker,.chat-row')).toHaveCount(0)
    await button(p, 'Phiên').click()
    const people = p
      .locator('details')
      .filter({ has: p.locator('summary', { hasText: 'Người tham gia' }) })
    await people.locator('summary').click()
    await expect(people.locator('.chat-member').filter({hasText:'Guest 1'})).toBeVisible()
    const person = people.locator('.chat-member').filter({ hasText: 'An Tương Tác' })
    await button(person, 'Tắt tiếng').click()
    await expect(s.locator('.chat-compose textarea')).toBeDisabled()
    await button(person, 'Bỏ tắt tiếng').click()
    await expect(s.locator('.chat-compose textarea')).toBeEnabled()
    await button(p, 'Chat').click()
    await button(p, 'Chat phòng').click()
    await button(p, 'Tạm khóa Chat phòng').click()
    await button(s, 'Chat phòng').click()
    await expect(s.locator('.chat-compose textarea')).toBeDisabled()
    await send(g, 'Hỏi riêng khi Chat đang khóa ' + mark, true)
    await button(g, 'Đóng Chat').click()
    const mobileReactions = g
      .locator('.guest-mobile-dock')
      .getByRole('group', { name: 'Biểu cảm trên slide' })
    await expect(mobileReactions).toBeVisible()
    await button(s.locator('.class-controls'), 'Biểu cảm trên slide').click()
    await button(
      s.locator('.slide-react-popover'),
      'Gửi biểu cảm: Em chưa rõ, cần giải thích thêm (😮)'
    ).click()
    await expect(p.locator('.host-pulse.is-confused')).toContainText('Chưa rõ: 1')
    await button(mobileReactions, 'Gửi biểu cảm: Em hiểu bài (👍)').tap()
    await expect(p.locator('.host-pulse')).toContainText('👍 1')
    await expect(p.locator('.host-pulse')).toContainText('😮 1')
    await expect(p.locator('.host-pulse')).not.toHaveClass(/is-confused/)
    await button(g.locator('.guest-mobile-dock'), 'Hỏi riêng giảng viên').tap()
    await expect(g.locator('.live-chat[role=dialog]')).toBeVisible()
    await button(p, 'Mở lại Chat').click()
    await expect(s.locator('.chat-compose textarea')).toBeEnabled()
    await button(row(g, 'Hỏi riêng khi Chat đang khóa ' + mark), 'Xóa').click()
    await expect(g.getByText('Hỏi riêng khi Chat đang khóa ' + mark)).toHaveCount(0)
    await button(row(p, anon), 'Xóa').click()
    await expect(row(s, anon)).toHaveCount(0)
    await checkpoint('moderation')
    const roomUrl = s.url(),
      missed = 'Tin gửi khi sinh viên ngắt kết nối ' + mark
    await s.goto('about:blank')
    await send(p, missed)
    await s.goto(roomUrl)
    await s.reload()
    await expect(s.locator('.uf-guest-head')).toContainText('An Tương Tác')
    assert.equal((await guestView(s)).self.participantId, self.participantId)
    await button(s, 'Mở Chat').click()
    await expect(s.getByText(missed, { exact: true })).toHaveCount(1)
    await button(s, 'Hỏi riêng').click()
    await expect(s.getByText(answer, { exact: true })).toBeVisible()
    await button(g, 'Đóng Chat').click()
    await button(p, 'Slide tiếp').click()
    await expect(s.locator('.lesson-surface')).toContainText('Chọn một ghế trống')
    await expect(
      button(
        g.locator('.guest-mobile-dock'),
        'Gửi biểu cảm: Em chưa rõ, cần giải thích thêm (😮)'
      )
    ).toBeEnabled()
    await button(
      g.locator('.guest-mobile-dock'),
      'Gửi biểu cảm: Em chưa rõ, cần giải thích thêm (😮)'
    ).tap()
    await expect(p.locator('.host-pulse.is-confused')).toContainText('Chưa rõ: 1')
    await s.getByRole('button', { name: /^Slide S1 ·/ }).click()
    await p.locator('.room-header').click()
    await p.keyboard.press('ArrowRight')
    await expect(p.locator('.uf-now')).toContainText('Hai yêu cầu cùng lúc')
    await expect(s.locator('.lesson-surface')).toContainText('TicketBox')
    await button(s, 'Chat phòng').click()
    await send(p, 'Đang xem lại ' + mark)
    await expect(row(s, 'Đang xem lại ' + mark)).toBeVisible()
    await expect(s.locator('.lesson-surface')).toContainText('TicketBox')
    await button(s, 'Về bài giảng').click()
    await expect(s.locator('.lesson-surface')).not.toContainText('TicketBox')
    await button(s, 'Đóng Chat').click()
    assert.ok((await s.locator('.lesson-surface').boundingBox()).width > desk.width)
    await expect(g.locator('.live-chat')).toHaveCount(0)
    if (env.NODE_ENV === 'test') {
      // Reach the real five-per-minute limit on this learner's private questions.
      const target=env.CLASS_ORIGIN+'/api/sessions/'+info.sid+'/discussion?role=guest'
      let status=200
      for(let i=0;i<6 && status===200;i++){
        const response=await g.request.post(target,{headers:{Origin:env.CLASS_ORIGIN},
          data:{kind:'ask',text:'Câu hỏi thực hành '+(i+1),slideId:'S1',requestId:randomUUID()}})
        status=response.status()
      }
      assert.equal(status,429)
      await mobileChat()
      await button(g,'Hỏi riêng').click()
      const composer=g.locator('.live-chat > .chat-compose'), field=composer.locator('textarea')
      const failed='Giữ đúng câu hỏi khi thử lại '+mark, modified='Nội dung đang soạn tiếp'
      const requests=[]
      g.on('request',r=>{if(r.method()==='POST'&&r.url()===target)requests.push(r.postDataJSON())})
      await field.fill(failed)
      const limited=g.waitForResponse(r=>r.url()===target&&r.status()===429)
      await button(composer,'Gửi riêng').click()
      const seconds=(await (await limited).json()).retryAfterSeconds
      assert.ok(seconds>=1&&seconds<=60)
      const countdown=g.getByText(/Bạn gửi quá nhanh/)
      await expect(countdown).toBeVisible()
      await expect(button(composer,'Gửi riêng')).toBeDisabled()
      await expect(field).toHaveValue(failed)
      await field.fill(modified)
      await button(g,'Chat phòng').click()
      await button(g,'Đóng Chat').click()
      await guest.setOffline(true);await guest.setOffline(false)
      await mobileChat();await button(g,'Hỏi riêng').click()
      await expect(field).toHaveValue(modified)
      await expect(countdown).toHaveCount(0,{timeout:(seconds+3)*1000})
      await expect(button(composer,'Gửi riêng')).toBeEnabled()
      assert.equal(requests.length,1)
      await button(g,'Gửi lại trao đổi riêng').click()
      await expect(row(g,failed)).toBeVisible()
      assert.equal(requests.length,2);assert.deepEqual(requests[1],requests[0])
      await expect(field).toHaveValue(modified)
      assert.equal((await conversation(g)).messages.filter(m=>m.text===failed).length,1)
    }
    assert.deepEqual(errors, [])
    const audience = await conversation(s),
      question = audience.messages.find((m) => m.text === q)
    info.pinnedMessage = audience.messages.find((m) => m.text === notice).id
    info.question = question.id
    info.publicText = notice
    info.status = 'Active'
    info.locked = false
    info.muted = false
    info.projection = null
    await checkpoint('verified')
    return info
  } finally {
    await Promise.all([teacher.close(), student.close(), guest.close()])
  }
}
