// Run against a running local DEV with: node --env-file=.env tests/room-viewport.mjs
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import { chromium, webkit, devices, request, expect } from '@playwright/test'

for (const key of Object.keys(process.env)) {
  if (/^(?:HTTP_PROXY|HTTPS_PROXY|ALL_PROXY|NO_PROXY|NODE_USE_ENV_PROXY)$/i.test(key)) {
    delete process.env[key]
  }
}
const origin = process.env.TEACHER_ORIGIN || 'http://localhost:4110'
const host = await request.newContext({baseURL: origin, extraHTTPHeaders: {Origin: origin}})
const browserErrors = []
const contexts = [], browsers = [], rooms = []
let sid
async function api(path, data) {
  const response = data ? await host.post('/api/' + path, {data}) : await host.get('/api/' + path)
  assert.ok(response.ok(), path + ' HTTP ' + response.status())
  return response.json()
}
const snapshot = () => api('sessions/' + sid + '/views/presenter')
const command = async (kind, data) => api('sessions/' + sid + '/commands', {
  requestId: randomUUID(), expectedControlVersion: (await snapshot()).controlVersion, kind, data
})
const button = (p, name) => p.getByRole('button', {name, exact: true})

// Device emulation does not animate browser chrome or open a system keyboard.
// Change the visual rectangle independently of the layout viewport and fire real DOM events.
async function visibleArea(page, height, top, [upper, right, lower, left]) {
  await page.evaluate(({height, top, upper, right, lower, left}) => {
    const v = window.visualViewport
    for (const [name, value] of Object.entries({height, offsetTop: top}))
      Object.defineProperty(v, name, {configurable: true, value})
    const style = document.querySelector('.room-viewport').style
    for (const [side, value] of Object.entries({top:upper, right, bottom:lower, left}))
      style.setProperty('--safe-' + side, value + 'px')
    v.dispatchEvent(new Event('resize'))
    v.dispatchEvent(new Event('scroll'))
  }, {height, top, upper, right, lower, left})
  await expect.poll(() => page.locator('.room-viewport').evaluate(el => el.style.getPropertyValue('--room-height'))).toBe(height+'px')
  return {x:left, y:top+upper, right:page.viewportSize().width-right, bottom:top+height-lower}
}
async function inside(locator, area, label, ratio = false) {
  await expect(locator).toBeVisible()
  const b = await locator.boundingBox()
  if (!(b.width > 1 && b.height > 1 && b.x >= area.x-2 && b.y >= area.y-2 &&
    b.x+b.width <= area.right+2 && b.y+b.height <= area.bottom+2)) {
    const layout=await locator.evaluate(el=>Array.from(el.closest('.live-chat')?.children||[]).map(c=>
      [c.className, Math.round(c.getBoundingClientRect().y), Math.round(c.getBoundingClientRect().height)]))
    assert.fail(label + ' ' + JSON.stringify({element:b, visible:area,layout}))
  }
  if (ratio) assert.ok(Math.abs(b.width-b.height*16/9)<2, label+' ratio '+JSON.stringify(b))
}
const audienceSlide = '.lesson-surface > article'
const projected = '.project-paper > article'
async function checkRoom(room, size, height, inset) {
  const {g, p, name} = room
  for (const page of [g,p]) await page.setViewportSize(size)
  const [area, projection] = await Promise.all([g,p].map(page => visibleArea(page,height,6,inset)))
  await inside(g.locator(audienceSlide),area,name+' viewer slide',true)
  for (const control of await g.locator('.class-controls button:visible').all())
    await inside(control,area,name+' '+await control.getAttribute('aria-label'))
  await inside(p.locator(projected),projection,name+' projector slide',true)
  await inside(p.locator('footer img'),projection,name+' QR')
  return area
}
try {
  await api('auth/login',{email:process.env.DEMO_EMAIL,password:process.env.DEMO_PASSWORD})
  const deck = (await api('presentations')).find(d => d.title === 'Thực hành UI · Trái Đất và Mặt Trời' && d.canPresent)
  assert.ok(deck,'DEV fixture with a sealed revision required')
  const quiz = (await api('quiz/library/'+deck.sealedRid)).definitions.find(q => q.approved)
  assert.ok(quiz,'DEV fixture with approved Quiz required')
  sid = (await api('presentations/'+deck.id+'/sessions',{requestId: randomUUID(),rid:deck.sealedRid})).sid
  const initial = await snapshot()
  const chrome = await chromium.launch(
    process.env.CHROME_PATH
      ? { executablePath: process.env.CHROME_PATH }
      : existsSync(chromium.executablePath())
        ? {}
        : { channel: 'chrome' }
  )
  browsers.push(chrome)
  const safari = existsSync(webkit.executablePath()) ? await webkit.launch() : null
  if (safari) browsers.push(safari)
  const primaryMobile = safari ? 'iPhone WebKit' : 'Android Chrome'
  for (const [name, browser, profile, width, height] of [
    ...(safari ? [['iPhone WebKit', safari, 'iPhone 13', 390, 844]] : []),
    ['Android Chrome', chrome, 'Pixel 7', 412, 915],
    ...(safari ? [['iPad WebKit', safari, 'iPad (gen 7)', 810, 1080]] : []),
    ['Desktop Chrome', chrome, null, 1366, 768],
  ]) {
    const context = await browser.newContext({...devices[profile],viewport:{width,height}})
    contexts.push(context)
    const g = await context.newPage(), p = await context.newPage()
    for (const page of [g,p]) page.on('pageerror', e => browserErrors.push(name+' '+e.message))
    await g.goto(initial.joinUrl)
    await button(g,'Tham gia phòng').click()
    await expect(g.locator(audienceSlide)).toBeVisible()
    await p.goto((await api('sessions/'+sid+'/projector-tickets',{})).url)
    await expect(p.locator(projected)).toBeVisible()
    const room = {g,p,name}
    rooms.push(room)
    const portrait = {width,height}
    let area = await checkRoom(room,portrait,height-92,[18,0,16,0])
    await checkRoom(room,portrait,height-10,[18,0,16,0])
    if (profile) {
      const wide = {width:height,height:width}
      area = await checkRoom(room,wide,width-84,[0,34,12,26])
      await checkRoom(room,wide,width-10,[0,34,12,26])
      area = await checkRoom(room,portrait,height-92,[18,0,16,0])
    }
    if (name===primaryMobile) await g.evaluate(() => {
      for (const name of ['fullscreenEnabled','webkitFullscreenEnabled'])
        Object.defineProperty(document,name,{value:false,configurable:true})
    })
    await g.bringToFront()
    await button(g,'Mở Focus toàn màn hình').click()
    await expect(g.locator('.uf-focus-view')).toBeVisible()
    if (name==='Desktop Chrome') await expect.poll(()=>g.evaluate(()=>!!document.fullscreenElement)).toBe(true)
    if (name===primaryMobile) {
      await inside(button(g,'Thoát Focus'),area,'immersive exit')
      await inside(g.locator('.uf-focus-paper'),area,'immersive slide',true)
      await inside(g.locator('.uf-focus-follow'),area,'immersive follow')
    }
    await button(g,'Thoát Focus').click()
    await expect(g.locator('.uf-focus-view')).toHaveCount(0)
    if (profile) {
      const settings = button(g,'Cài đặt phòng')
      await settings.click()
      await inside(g.getByRole('dialog'),area,name+' settings')
      await g.getByRole('dialog').getByRole('button',{name:/^Chat/}).click()
      const input = g.locator('.live-chat textarea')
      await input.fill('Test viewport '+name)
      const keyboard = await visibleArea(g,Math.floor(height*.45),48,[12,0,10,0])
      await inside(input,keyboard,name+' keyboard input')
      const send=button(g,'Gửi tin nhắn')
      await inside(send,keyboard,name+' keyboard send')
      await g.setViewportSize({width:height,height:width})
      const landscapeKeyboard=await visibleArea(g,Math.floor(width*.55),18,[0,32,8,24])
      await inside(input,landscapeKeyboard,name+' landscape keyboard input')
      await inside(send,landscapeKeyboard,name+' landscape keyboard send')
      await send.click()
      await expect(g.locator('.chat-log')).toContainText('Test viewport '+name)
      await g.setViewportSize(portrait)
      await visibleArea(g,height-92,6,[18,0,16,0])
      await button(g,'Thêm biểu cảm').last().click()
      await inside(button(g,'Vỗ tay'),area,name+' reactions')
      await button(g,'Vỗ tay').click()
      await button(g,'Đóng Chat').click()
    }
    console.log('PASS geometry, rotation/chrome states, Focus and controls:',name)
  }
  const next = initial.outline[1]
  const firstText=await rooms[0].p.locator(projected).innerText()
  await command('slide.select',{slideId:next.slideId})
  for (const {g,p} of rooms) {
    await expect(g.locator('.class-controls [aria-current="step"]')).toHaveAccessibleName(new RegExp(next.title.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'$'))
    await expect.poll(()=>p.locator(projected).innerText()).not.toBe(firstText)
    await expect.poll(()=>g.locator(audienceSlide).innerText()).toBe(await p.locator(projected).innerText())
  }
  console.log('PASS live slide synchronization on all viewers and projectors')
  const phone=rooms[0]
  if (initial.outline[2]) await command('slide.select',{slideId:initial.outline[2].slideId})
  await checkRoom(phone,{width:320,height:568},484,[0,0,12,0])
  await button(phone.g,'Slide đã công bố trước').click()
  await expect(phone.g.locator('#guest-position')).toContainText('Đang xem lại')
  await phone.g.locator('.class-controls .uf-follow').click()
  await expect(phone.g.locator('#guest-position')).toContainText('Theo giảng trực tiếp')
  const quizPath='quiz/sessions/'+sid
  const report=()=>api(quizPath+'/report')
  const controlQuiz=async(kind,extra)=>api(quizPath+'/commands?role=presenter',{
    kind,requestId:randomUUID(),controlVersion:(await report()).controlVersion,...extra
  })
  const run=await controlQuiz('open',{qid:quiz.id,version:quiz.version})
  await controlQuiz('scene',{mode:'prompt',run:run.id})
  for (const {g,p,name} of rooms) {
    const panel=g.locator('.quiz-surface')
    await expect(panel).toBeVisible()
    if (name===primaryMobile) {
      await g.setViewportSize({width:844,height:390})
      await p.setViewportSize({width:844,height:390})
    }
    const height=g.viewportSize().height
    const area=await visibleArea(g,height-92,6,[18,0,16,0])
    await visibleArea(p,height-92,6,[18,0,16,0])
    await inside(p.locator('.project-overlay'),area,name+' projected quiz')
    await inside(panel,area,name+' quiz')
    await inside(button(g,'Đóng Quiz'),area,name+' close quiz')
    if (name===primaryMobile) {
      for (let i=0;i<quiz.questions.length;i++) {
        await panel.locator('.options button').first().click()
        const nextButton=button(panel,i===quiz.questions.length-1?'Nộp bài':'Câu tiếp theo')
        await nextButton.scrollIntoViewIfNeeded()
        await inside(nextButton,area,'landscape quiz action')
        await nextButton.click()
      }
      await expect(panel.locator('.quiz-receipt')).toBeVisible()
    }
    await button(g,'Đóng Quiz').click()
  }
  await controlQuiz('scene',{mode:'qr'})
  for (const {p,name} of rooms) {
    const area=await visibleArea(p,p.viewportSize().height-92,6,[18,0,16,0])
    await inside(p.locator('.projection-invite img'),area,name+' QR scene')
    await inside(p.locator('.projection-invite h1'),area,name+' QR scene heading')
  }
  assert.deepEqual(browserErrors,[])
  console.log('PASS live Quiz, no uncaught browser errors')
} finally {
  try { if (sid) await command('session.end',{}) }
  finally {
    await Promise.allSettled(contexts.map(c=>c.close()))
    await Promise.allSettled(browsers.map(b=>b.close()))
    await host.dispose()
  }
}
