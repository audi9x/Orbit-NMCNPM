import assert from 'node:assert/strict'
import { expect } from '@playwright/test'
import ExcelJS from 'exceljs'
import { captureUX } from './ux-evidence.mjs'
const btn = (p, name) => p.getByRole('button', { name, exact: true })
export async function quizBrowser(
  browser,
  { env, label, resume = {}, record = async () => {}, audiences, exportPath, prepareDeck, checkSlides, afterVerification }
) {
  const teacher = await browser.newContext({
    viewport: { width: 1366, height: 768 },
    acceptDownloads: true,
  })
  const contexts =
    audiences ||
    (await Promise.all(
      [
        { width: 1440, height: 900 },
        { width: 390, height: 844 },
        { width: 1280, height: 800 },
      ].map((viewport, i) => browser.newContext({ viewport, isMobile: i === 1, hasTouch: i === 1 }))
    ))
  const info = {
      ...resume,
      className: label,
      deckTitle: resume.deckTitle || 'Bài thực hành · ' + label,
      quizTitle: resume.quizTitle || 'Kiểm tra nhanh · Kiến thức số',
    },
    errors = []
  const checkpoint = async (step) => {
    info.step = step
    await record({ ...info })
  }
  const studentCodes = resume.studentCodes || ['00060301', '00060302', '00060303'],
    names = ['An Thực Hành', 'Bình Thực Hành', 'Chi Thực Hành']
  try {
    const p = await teacher.newPage(),
      [a, b, g] = await Promise.all(contexts.map((c) => c.newPage()))
    for (const page of [p, a, b, g]) {
      page.setDefaultTimeout(12000)
      page.on('pageerror', (e) => errors.push(e.message))
    }
    const host = env.TEACHER_ORIGIN,
      room = env.CLASS_ORIGIN
    await p.goto(host)
    await p.getByLabel('Email').fill(env.DEMO_EMAIL)
    await p.getByLabel('Mật khẩu', { exact: true }).fill(env.DEMO_PASSWORD)
    const login = p.waitForResponse((r) => r.url().endsWith('/api/auth/login'))
    await btn(p, 'Đăng nhập').click()
    assert.equal((await login).status(), 200)
    await expect(p.getByRole('heading', { name: 'Bài giảng của tôi' })).toBeVisible()
    const currentReport = async () => {
      const r = await p.request.get(host + '/api/quiz/sessions/' + info.sid + '/report')
      assert.ok(r.ok())
      return r.json()
    }
    if (!info.classId) {
      await btn(p, 'Lớp học').click()
      await btn(p, 'Tạo lớp').click()
      await p.getByRole('dialog').getByLabel('Tên lớp', { exact: true }).fill(label)
      const created = p.waitForResponse(
        (r) => new URL(r.url()).pathname === '/api/classes' && r.request().method() === 'POST'
      )
      await btn(p, 'Lưu lớp').click()
      info.classId = (await (await created).json()).id
      await checkpoint('class')
    } else {
      await btn(p, 'Lớp học').click()
      await p
        .locator('.class-card')
        .filter({ has: p.getByRole('heading', { name: label, exact: true }) })
        .getByRole('button', { name: /^Danh sách lớp/ })
        .click()
    }
    await expect(p.getByRole('heading', { name: label, exact: true, level: 1 })).toBeVisible()
    const members = (await (await p.request.get(host + '/api/classes/' + info.classId)).json())
      .members
    if (!members.length) {
      await btn(p, 'Import Excel / CSV').click()
      await p
        .locator('input[type=file]')
        .setInputFiles({
          name: 'lop-quiz.csv',
          mimeType: 'text/csv',
          buffer: Buffer.from(
            'MSSV,Họ tên\r\n' + studentCodes.map((s, i) => s + ',' + names[i]).join('\r\n')
          ),
        })
      await btn(p, 'Xem trước danh sách').click()
      await btn(p, 'Xác nhận nhập').click()
      await expect(p.getByRole('heading', { name: '3 sinh viên' })).toBeVisible()
    }
    await btn(p, 'Bài giảng').click()
    if (prepareDeck) {
      await prepareDeck({p,info,checkpoint})
    } else if (!info.deck) {
      await btn(p, 'Tạo bài giảng').click()
      await p.getByRole('dialog').getByLabel('Tên bài giảng').fill(info.deckTitle)
      await btn(p, 'Tạo bài').click()
      await expect(p.locator('.editor-header')).toBeVisible()
      info.deck = new URL(p.url()).searchParams.get('deck')
      await checkpoint('deck')
    } else await p.goto(host + '/editor/?deck=' + info.deck)
    const badge = p.locator('.editor-title [role=status]')
    await expect(badge).toBeVisible()
    if ((await badge.innerText()) === 'Chưa lưu') {
      if ((await p.locator('.thumb-item').count()) === 1)
        await btn(p.locator('.editor-list'), 'Thêm').click()
      await btn(p, 'Lưu').click()
      await expect(badge).toHaveText('Đã lưu bài giảng')
    }
    if (!info.sid) {
      await btn(p, 'Trình chiếu').click()
      await p.getByLabel('Gắn lớp').selectOption(info.classId)
      await p.getByLabel('Cho phép Guest không có MSSV').check()
      await btn(p.getByRole('dialog'), 'Trình chiếu').click()
      await expect(p.getByRole('link', { name: 'Link tham gia' })).toBeVisible()
      info.sid = new URL(p.url()).searchParams.get('s')
      await checkpoint('session')
    } else await p.goto(host + '/?s=' + info.sid)
    let report = await currentReport()
    if (report.session.status === 'Active') {
      const invite = await p.getByRole('link', { name: 'Link tham gia' }).getAttribute('href')
      for (const [i, page] of [a, b, g].entries()) {
        await page.goto(invite)
        await expect(page.getByRole('combobox')).toBeVisible()
        if (i < 2) {
          await btn(page, 'Sinh viên').click()
          await page.getByRole('combobox').fill(studentCodes[i])
          await expect(page.getByLabel('Họ và tên')).toHaveValue(names[i])
        } else {
          await btn(page, 'Guest').click()
        }
        await btn(page, 'Tham gia phòng').click()
        await expect(page.locator('.uf-guest-head')).toBeVisible()
      }
      const popup = p.waitForEvent('popup')
      await btn(p, 'Mở màn chiếu').click()
      const screen = await popup
      await screen.waitForURL(
        url => url.origin === new URL(room).origin && url.pathname === '/screen/',
        { waitUntil: 'domcontentloaded', timeout: 30000 }
      )
      screen.on('pageerror', (e) => errors.push(e.message))
      await expect(screen.locator('.project-paper')).toBeVisible()
      if(checkSlides)await checkSlides({p,a,b,g,screen,sid:info.sid,room,host,info,checkpoint})
      await btn(p, 'Chiếu QR lớn').click()
      await expect(screen.locator('.projection-invite')).toContainText('Tham gia lớp')
      await btn(p, 'Trở lại slide').click()
      await expect(screen.locator('.project-paper')).toBeVisible()
      const next = btn(p, 'Slide tiếp')
      if (await next.isEnabled()) await next.click()
      await expect(b.getByRole('button', { name: /^Slide S2 ·/ })).toBeVisible()
      await b.getByRole('button', { name: /^Slide S1 ·/ }).click()
      await expect(btn(b, 'Về bài giảng')).toBeVisible()
      await btn(g, 'Mở Focus toàn màn hình').click()
      await btn(p, 'Quiz').click()
      await expect(btn(p, 'Quản lý Quiz')).toBeEnabled()
      if (!report.rounds.length) {
        await btn(p,'Xem thống kê riêng').click()
        const empty = p.getByRole('dialog',{name:'Thống kê riêng'})
        await expect(empty).toContainText('Chưa mở Quiz trong phiên này')
        await expect(empty.getByText('Chưa nộp',{exact:true})).toHaveCount(0)
        await captureUX(p,'private-stats-empty')
        await btn(empty,'Đóng').click()
        const existing = (
          await (await p.request.get(host + '/api/quiz/library/' + report.session.rid)).json()
        ).definitions.find((d) => d.title === info.quizTitle)
        if (!existing) {
          await btn(p, 'Quản lý Quiz').click()
          await btn(p, 'Tạo Quiz thủ công').click()
          let dlg = p.getByRole('dialog')
          await dlg.getByLabel('Tên Quiz').fill(info.quizTitle)
          async function question(stem, options, correct, points, explanation) {
            await dlg.getByLabel('Nội dung câu hỏi').fill(stem)
            for (const [i, option] of options.entries())
              await dlg.getByLabel('Phương án ' + 'ABCD'[i]).fill(option)
            await dlg.getByLabel('Đáp án đúng').selectOption(String(correct))
            await dlg.getByLabel('Điểm câu hỏi').fill(String(points))
            await dlg.getByLabel('Giải thích đáp án').fill(explanation)
          }
          await question(
            'Một byte có bao nhiêu bit?',
            ['Bốn', 'Tám', 'Mười', 'Mười sáu'],
            1,
            3,
            'Một byte gồm tám bit.'
          )
          await btn(dlg, 'Thêm câu').click()
          await question(
            'Hệ nhị phân dùng bao nhiêu chữ số?',
            ['Hai', 'Bốn', 'Tám', 'Mười'],
            0,
            1,
            'Hệ nhị phân dùng 0 và 1.'
          )
          await btn(dlg, 'Xem trước Quiz').click()
          await expect(dlg.getByText('Một byte gồm tám bit.')).toBeVisible()
          await btn(dlg, 'Lưu nháp').click()
          await expect(dlg.getByText(/Bản nháp/)).toBeVisible()
          await btn(dlg, 'Sửa Quiz').click()
          await btn(dlg, 'Duyệt Quiz').click()
          await expect(dlg.getByText(/Đã duyệt/)).toBeVisible()
          await btn(dlg, 'Đóng').click()
        }
        await btn(p, 'Mở Quiz').click()
        await expect(p.getByRole('heading', { name: 'Đang nhận bài' })).toBeVisible()
        await checkpoint('open')
      }
      report = await currentReport()
      let round = report.rounds[0]
      info.run = round.id
      if (round.state === 'Open') {
        const [first, second] = info.correctChoices || [1, 0]
        const layer = (x) => x.getByRole('region', { name: 'Quiz trên vùng trình chiếu' })
        await expect(layer(a)).toBeVisible()
        for (const page of [b, g]) {
          await expect(layer(page)).toHaveCount(0)
          await expect(page.locator('.quiz-invite')).toContainText('Quiz đang mở')
          await btn(page.locator('.quiz-invite'), 'Tham gia').click()
          await expect(layer(page)).toBeVisible()
        }
        await btn(p, 'Chiếu thông báo Quiz').click()
        await expect(screen.locator('.project-overlay')).toContainText(info.quizTitle)
        await btn(p, 'Chiếu câu hỏi').click()
        await expect(screen.locator('.project-overlay')).toContainText(info.quizPrompt || 'Một byte có bao nhiêu bit?')
        await btn(p, 'Xem thống kê riêng').click()
        let d = p.getByRole('dialog', { name: 'Thống kê riêng' })
        await expect(screen.locator('.project-overlay')).toContainText(info.quizPrompt || 'Một byte có bao nhiêu bit?')
        assert.ok(await p.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 2))
        for (const [i, page] of [a, b, g].entries()) {
          const box = layer(page)
          if (!(await box.getByRole('heading', { name: 'Đã nộp bài thành công' }).count())) {
            await box
              .locator('.options button')
              .nth(i === 0 ? first : (first + 1) % 4)
              .click()
            if (i === 0) {
              await page.reload()
              await expect(box.locator('.options button').nth(first)).toHaveAttribute(
                'aria-pressed',
                'true'
              )
            }
            await btn(box, 'Câu tiếp theo').click()
            await box
              .locator('.options button')
              .nth(i === 2 ? (second + 1) % 4 : second)
              .click()
            await btn(box, 'Nộp bài').click()
          }
          await expect(box.getByRole('heading', { name: 'Đã nộp bài thành công' })).toBeVisible()
          await expect(box).not.toContainText(/[0-9a-f]{8}-[0-9a-f]{4}-/i)
          if(i===1) {
            const frame=await box.boundingBox()
            const title=await box.getByRole('heading',{name:'Đã nộp bài thành công'}).boundingBox()
            const back=await btn(box,'Trở về slide').boundingBox()
            assert.ok(title.y>=frame.y && back.y+back.height<=frame.y+frame.height+1)
            await captureUX(page,'quiz-submitted-mobile')
          }
          await btn(box,'Trở về slide').click()
          await expect(page.locator('.quiz-invite,.on-slide-quiz')).toHaveCount(0)
          if(i===1) {
            await btn(page,'Về bài giảng').click()
            await expect(btn(page,'Về bài giảng')).toHaveCount(0)
            await expect(page.locator('.quiz-invite,.on-slide-quiz')).toHaveCount(0)
            await page.getByRole('button',{name:/^Slide S1 ·/}).click()
            await expect(btn(page,'Về bài giảng')).toBeVisible()
            await expect(page.locator('.quiz-invite,.on-slide-quiz')).toHaveCount(0)
          }
          if(i===2) await expect(page.locator('.is-focus')).toBeVisible()
          if(i===0){
            await page.context().setOffline(true)
            await page.context().setOffline(false)
            const fresh=page.waitForResponse(r=>r.url().endsWith('/mine')&&r.ok())
            await page.reload();await fresh
            await expect(page.locator('.quiz-invite,.on-slide-quiz')).toHaveCount(0)
            await btn(page,'Cài đặt phòng').click()
            await expect(page.getByRole('dialog').getByRole('button',{name:'Tham gia Quiz'})).toHaveCount(0)
            await btn(page.getByRole('dialog'),'Đóng').click()
          }
        }
        await expect(
          d
            .locator('.measure-grid > div')
            .filter({ has: p.getByText('Đã nộp', { exact: true }) })
            .locator('b')
        ).toHaveText('3')
        for(const [label,value] of [['Sĩ số lớp','3'],['Đủ điều kiện','4'],['Chưa nộp','1'],['Người học trực tuyến','3']])
          await expect(d.locator('.measure-grid > div').filter({has:p.getByText(label,{exact:true})}).locator('b')).toHaveText(value)
        const metrics = await d.evaluate(el=>{
          const box=e=>e.getBoundingClientRect(),filters=[...el.querySelectorAll('.report-filters label')],scroll=el.querySelector('.report-scroll')
          return {width:box(el).width,height:box(el).height,filters:filters.map(e=>e.querySelector('input,select').getBoundingClientRect().bottom),
            heights:[...el.querySelectorAll('.measure-grid > div')].map(e=>box(e).height),outsideScroll:el.scrollHeight-el.clientHeight,
            contentScroll:scroll.scrollHeight-scroll.clientHeight, overflow:el.scrollWidth-el.clientWidth}
        })
        assert.ok(metrics.width>=1000 && metrics.width<=1200 && metrics.height<=768*.91)
        assert.ok(metrics.overflow<=1 && metrics.outsideScroll<=2 && Math.abs(metrics.filters[0]-metrics.filters[1])<=2)
        assert.ok(Math.max(...metrics.heights)-Math.min(...metrics.heights)<=1)
        await captureUX(p,'private-stats',metrics)
        await expect(a.getByText(/Đáp án đúng/)).toHaveCount(0)
        const personal=await (await a.request.get(room+'/api/quiz/sessions/'+info.sid+'/mine')).json()
        assert.ok(personal.rounds.find(r=>r.id===round.id)?.receipt)
        assert.ok(!personal.rounds.find(r=>r.id===round.id)?.result)
        await btn(d, 'Đóng').click()
        await btn(p, 'Đóng Quiz').click()
        await expect(p.getByRole('heading', { name: 'Đã đóng Quiz' })).toBeVisible()
        await expect(screen.locator('.project-overlay')).toHaveCount(0)
        await checkpoint('closed')
      }
      report = await currentReport()
      round = report.rounds[0]
      if (!round.personal) await btn(p, 'Công bố đáp án cho người học').click()
      await expect(btn(p, 'Thu quyền xem cá nhân')).toBeVisible()
      await btn(p, 'Chiếu đáp án').click()
      await expect(screen.locator('.project-overlay')).toContainText(info.quizExplanation || 'Một byte gồm tám bit.')
      await btn(p, 'Chiếu biểu đồ A/B/C/D').click()
      await expect(screen.locator('.answer-row')).toHaveCount(4)
      await btn(p, 'Chiếu Top 5').click()
      await expect(screen.locator('.leader-grid article')).toHaveCount(3)
      await expect(screen.locator('.project-overlay')).not.toContainText(studentCodes[0])
      await btn(p, 'Chiếu Top 3').click()
      await btn(p, 'Xem thống kê riêng').click()
      const d = p.getByRole('dialog', { name: 'Thống kê riêng' })
      await btn(d, 'Tổng hợp cả buổi').click()
      await btn(d, names[1]).click()
      const details = p.getByRole('dialog', { name: 'Kết quả · ' + names[1] })
      if (!report.bonuses.length) {
        await details.getByLabel('Điểm thưởng').fill('5')
        await btn(details, 'Cấp điểm thưởng').click()
        await expect(details.getByText(/Điểm thưởng: 5/)).toBeVisible()
      }
      await btn(details, 'Đóng').click()
      await btn(d, 'Đóng').click()
      await expect(screen.locator('.leader-grid article').first()).toContainText('4 điểm')
      await btn(p, 'Trở lại slide').click()
      await expect(screen.locator('.project-overlay')).toHaveCount(0)
      if (await b.locator('.on-slide-quiz').count())
        await btn(b.locator('.on-slide-quiz'), 'Đóng Quiz').click()
      await expect(btn(b, 'Về bài giảng')).toBeVisible()
      if (await g.locator('.on-slide-quiz').count())
        await btn(g.locator('.on-slide-quiz'), 'Đóng Quiz').click()
      await expect(g.locator('.uf-guest.is-focus')).toBeVisible()
      await a.reload()
      await expect(a.locator('.uf-guest-head')).toContainText(names[0])
      await btn(a, 'Cài đặt phòng').click()
      await btn(a.getByRole('dialog'), 'Kết quả cá nhân').click()
      await btn(a, 'Xem bài của tôi').click()
      await expect(a.getByRole('dialog')).toContainText('4/4')
      await btn(a.getByRole('dialog'), 'Đóng').click()
      if(env.NODE_ENV==='test' && !checkSlides) {
        const aiAvailable = !!(
          (env.GEMINI_API_KEY || env.GOOGLE_API_KEY) &&
          (env.GEMINI_MODEL || env.AI_MODEL)
        )
        const title = 'Câu hỏi tiếp nối'
        const followupBar = p.locator('.quiz-followup-bar')
        await expect(followupBar).toContainText('Kiểm tra lại sau giải thích')
        if (aiAvailable) {
          await btn(followupBar, 'Tạo câu tương tự (AI)').click()
        } else {
          await btn(followupBar, 'Nhân bản sửa nhanh').click()
        }
        const followDlg = p.getByRole('dialog')
        await expect(followDlg.getByLabel('Tên Quiz')).toBeVisible({ timeout: 40000 })
        if (aiAvailable) {
          await expect(followDlg.getByLabel('Nội dung câu hỏi')).toHaveValue(/Tình huống tương tự/)
        }
        await followDlg.getByLabel('Tên Quiz').fill(title)
        await btn(followDlg, 'Duyệt Quiz').click()
        await expect(followDlg.locator('article').filter({ hasText: title })).toContainText('Đã duyệt')
        await btn(followDlg, 'Đóng').click()
        await expect(p.getByRole('heading', { name: 'Quiz sẵn sàng' })).toBeVisible()
        await btn(p, 'Mở Quiz').click()
        await expect(p.getByRole('heading', { name: 'Đang nhận bài' })).toBeVisible()
        await expect(a.locator('.on-slide-quiz')).toContainText(title)
        await btn(a.locator('.on-slide-quiz'), 'Thu gọn xem slide').click()
        await expect(a.locator('.on-slide-quiz')).toHaveCount(0)
        await expect(btn(a, 'Làm tiếp Quiz đang mở')).toBeVisible()
        await btn(a, 'Làm tiếp Quiz đang mở').click()
        await expect(a.locator('.on-slide-quiz')).toContainText(title)
        await expect(b.locator('.quiz-invite')).toBeVisible()
        await btn(b.locator('.quiz-invite'),'Tham gia').click()
        await expect(b.locator('.on-slide-quiz')).toContainText(title)
        await btn(p, 'Đóng Quiz').click()
        await expect(p.getByRole('heading', { name: 'Đã đóng Quiz' })).toBeVisible()
      }
      await btn(p, 'Kết thúc phiên').click()
      await btn(p.getByRole('dialog'), 'Xác nhận kết thúc').click()
      await expect(screen.getByRole('heading', { name: 'Phiên đã kết thúc.' })).toBeVisible()
      await btn(a, 'Lịch sử Quiz của tôi').click()
      await btn(
        a.getByRole('dialog').locator('article').filter({ hasText: info.quizTitle }),
        'Xem bài của tôi'
      ).click()
      await expect(a.getByRole('dialog')).toContainText('4/4')
      await checkpoint('ended')
    }
    await p.goto(host + '/?section=history')
    await expect(p.getByRole('heading', { name: 'Lịch sử', exact: true })).toBeVisible()
    const hist = p.getByRole('row').filter({ hasText: info.deckTitle })
    await expect(hist).toContainText('Đã kết thúc')
    await btn(hist, 'Xem chi tiết').click()
    await expect(p.getByRole('heading', { name: 'Kết quả', exact: true })).toBeVisible()
    await btn(p, 'Tổng hợp cả buổi').click()
    await expect(p.getByRole('row').filter({ hasText: studentCodes[2] })).toContainText('Chưa nộp')
    await btn(p, 'Xuất Excel').click()
    const download = p.waitForEvent('download')
    await p.getByRole('link', { name: 'Tải cả buổi' }).click()
    const file = await download
    assert.equal(await file.failure(), null)
    if (exportPath) await file.saveAs(exportPath)
    const book = new ExcelJS.Workbook()
    await book.xlsx.readFile(exportPath || (await file.path()))
    const ws = book.getWorksheet('Tổng buổi'),
      rows = ws.getRows(2, ws.actualRowCount - 1)
    assert.equal(rows.length, 4)
    assert.equal(rows[0].getCell(4).value, studentCodes[0])
    assert.equal(rows[1].getCell(10).value, 1)
    assert.equal(rows[1].getCell(11).value, 5)
    assert.equal(rows[2].getCell(4).value, null)
    assert.equal(rows[3].getCell(3).value, null)
    assert.equal(rows[0].getCell(4).type, ExcelJS.ValueType.String)
    assert.deepEqual(errors, [])
    info.run = (await currentReport()).rounds[0].id
    Object.assign(info, {
      studentCodes,
      eligible: 4,
      submitted: 3,
      automaticScores: [4, 1, 0],
      bonus: 5,
      excelSheets: book.worksheets.length,
      status: 'Ended',
    })
    await checkpoint('verified')
    if(afterVerification) await afterVerification(p,info,currentReport)
    return info
  } finally {
    await Promise.all([teacher, ...contexts].map((c) => c.close()))
  }
}
