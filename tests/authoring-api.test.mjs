import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID, randomBytes, createHash } from 'node:crypto'
import pg from 'pg'
import { newSlide } from '@classroom/slides'
const t = process.env.TEACHER_ORIGIN,
  c = process.env.CLASS_ORIGIN
assert.equal(process.env.NODE_ENV, 'test', 'Run through the isolated authoring verification')
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=',
  'base64'
)
function call(path, { origin = t, body, cookie, token, bytes } = {}) {
  const headers = { Origin: origin }
  if (cookie) headers.Cookie = cookie
  if (token) headers.Authorization = 'Bearer ' + token
  if (body !== undefined || bytes)
    headers['Content-Type'] = bytes ? 'image/png' : 'application/json'
  return fetch(origin + '/api' + path, {
    method: body === undefined && !bytes ? 'GET' : 'POST',
    headers,
    body: bytes || JSON.stringify(body),
  })
}
async function ok(r) {
  assert.ok(r.ok, 'HTTP ' + r.status + ' at ' + new URL(r.url).pathname)
  return r.json()
}
const cookieOf = (r) => r.headers.getSetCookie()[0].split(';')[0]
const key = (d) => ({ rid: d.rid, editVersion: d.editVersion })

test('One save publishes atomically, preserves sessions and rejects stale edits', async () => {
  const cookie = await owner()
  const { id } = await ok(await call('/presentations', { cookie, body: { title: 'Một lần lưu' } }))
  const base = '/presentations/' + id
  const read = () => call(base + '/editor', { cookie }).then(ok)
  const save = body => call(base + '/save', { cookie, body })
  const input = (d, title) => ({ ...key(d), document: { ...d, title }, publish: true, requestId: randomUUID() })
  const start = () => call(base + '/sessions', { cookie, body: { requestId: randomUUID() } })
  const first = await read()
  assert.equal((await start()).status, 404)
  const initial = input(first, 'Buổi thứ nhất')
  const [one, replay] = await Promise.all([save(initial).then(ok), save(initial).then(ok)])
  assert.deepEqual(one, replay)
  assert.equal(one.status, 'Sealed')
  const before = await ok(await start())
  const bad = input(one, '')
  assert.equal((await save(bad)).status, 400)
  const invalidAsset = input(one, 'Ảnh sai')
  invalidAsset.document.slides = structuredClone(one.slides)
  invalidAsset.document.slides[0].visual.objects.push({id:'absent',type:'image',asset:randomUUID(),alt:'ảnh',frame:{x:1,y:1,w:10,h:10}})
  assert.equal((await save(invalidAsset)).status, 400)
  assert.deepEqual(await read(), one)
  const next = input(one, 'Buổi thứ hai')
  const two = await ok(await save(next))
  assert.equal(two.version, one.version + 1)
  assert.notEqual(two.rid, one.rid)
  assert.deepEqual(await ok(await save(next)), two)
  assert.deepEqual(await ok(await save(input(two, two.title))), two)
  assert.equal((await save(input(one, 'Thay đổi từ tab cũ'))).status, 409)
  const after = await ok(await start())
  const view = sid => call('/sessions/' + sid + '/views/presenter', {cookie}).then(ok)
  assert.equal((await view(before.sid)).presentationTitle, one.title)
  assert.equal((await view(after.sid)).presentationTitle, two.title)
  const db = new pg.Client({connectionString:process.env.DATABASE_URL})
  await db.connect()
  try {
    assert.equal((await db.query('SELECT rid FROM deck_revisions WHERE presentation_id=$1',[id])).rowCount, 2)
    assert.equal((await db.query('SELECT sid FROM presentation_sessions WHERE rid=ANY($1::text[])',[[one.rid,two.rid]])).rowCount, 2)
  } finally { await db.end() }
})
async function owner() {
  return cookieOf(
    await call('/auth/login', {
      body: { email: process.env.DEMO_EMAIL, password: process.env.DEMO_PASSWORD },
    })
  )
}
test('Working, CAS, immutable session metadata and slide-specific media survive new revision', async () => {
  const cookie = await owner(),
    createBody = { title: 'Bài kiểm thử quyền ảnh', requestId: randomUUID() },
    { id } = await ok(await call('/presentations', { cookie, body: createBody })),
    base = '/presentations/' + id
  const read = () => call(base + '/editor', { cookie }).then(ok)
  const write = (op, body) => call(base + '/' + op, { cookie, body })
  const d = await read()
  assert.deepEqual(await ok(await call('/presentations', { cookie, body: createBody })), {
    id,
    rid: d.rid,
  })
  assert.equal(d.status, 'Working')
  assert.equal((await call(base + '/editor', { origin: c })).status, 403)
  const db = new pg.Client({ connectionString: process.env.DATABASE_URL })
  await db.connect()
  try {
    const other = randomUUID(),
      token = randomBytes(32).toString('base64url')
    await db.query('INSERT INTO users VALUES ($1,$2,$3)', [
      other,
      other + '@example.invalid',
      'unused',
    ])
    await db.query("INSERT INTO auth_sessions VALUES($1,$2,now()+interval '1 hour')", [
      createHash('sha256').update(token).digest('hex'),
      other,
    ])
    for (const [route, body] of [
      ['/editor', undefined],
      ['/save', {}],
      ['/seal', key(d)],
      ['/working', { rid: d.rid }],
    ]) {
      assert.equal((await call(base + route, { cookie: 'presenter=' + token, body })).status, 404)
    }
    const upload = () => call(base + '/media?rid=' + d.rid, { cookie, bytes: png }).then(ok)
    const a = await upload(),
      b = await upload()
    assert.notEqual(a.asset, b.asset)
    assert.equal(
      (await call(base + '/media/' + a.asset, { cookie: 'presenter=' + token })).status,
      404
    )
    const s1 = d.slides[0],
      s2 = newSlide(d.title, 'space', 2, 'S2', 'E2'),
      s3 = newSlide(d.title, 'space', 3, 'S3', 'E3')
    const img = (asset) => ({
      id: 'image1',
      type: 'image',
      asset,
      alt: 'Ảnh riêng',
      frame: { x: 10, y: 10, w: 20, h: 20 },
    })
    s1.visual.objects.push(img(a.asset))
    s2.visual.objects.push(img(b.asset))
    s1.notes = 'NOTE-ONLY-OWNER'
    const req = { ...key(d), document: { ...d, slides: [s1, s2, s3] } }
    const results = await Promise.all([write('save', req), write('save', req)])
    assert.deepEqual(results.map((x) => x.status).sort(), [201, 409])
    assert.equal((await write('seal', key(d))).status, 409)
    const saved = await read()
    assert.equal(saved.slides[0].notes, s1.notes)
    assert.equal(
      (
        await write('save', {
          ...key(saved),
          document: {
            ...saved,
            slides: [{ ...s1, visual: { ...s1.visual, objects: [img(randomUUID())] } }],
          },
        })
      ).status,
      400
    )
    assert.equal((await read()).editVersion, saved.editVersion)
    const sealed = await ok(await write('seal', key(saved)))
    assert.equal((await write('save', { ...key(sealed), document: saved })).status, 409)
    const { sid } = await ok(await write('sessions', { rid: sealed.rid, requestId: randomUUID() }))
    const session = '/sessions/' + sid
    const snap = await ok(await call(session + '/views/presenter', { cookie }))
    const { url } = await ok(await call(session + '/projector-tickets', { cookie, body: {} }))
    const grant = await ok(
      await call('/projector/exchange', {
        origin: c,
        body: { ticket: new URLSearchParams(new URL(url).hash.slice(1)).get('ticket') },
      })
    )
    const guest = cookieOf(
      await call('/join', {
        origin: c,
        body: { code: new URL(snap.joinUrl).searchParams.get('j') },
      })
    )
    const forGuest = { origin: c, cookie: guest },
      forScreen = { origin: c, token: grant.token }
    const media = (s, asset, role) => session + '/slides/' + s + '/media/' + asset + '?role=' + role
    const notesPath=session+'/slides/'+s1.slideId+'/notes'
    assert.equal(snap.notes,s1.notes)
    const saveNotes=notes=>call(notesPath,{cookie,body:{notes}}).then(ok)
    await saveNotes('')
    assert.equal((await ok(await call(session+'/views/presenter',{cookie}))).notes,'')
    await saveNotes('Ghi chú riêng · Trái Đất')
    assert.equal((await call(notesPath,{cookie,body:{notes:'x'.repeat(32001)}})).status,400)
    assert.equal((await read()).slides[0].notes,s1.notes)
    assert.equal((await call(notesPath,{cookie:'presenter='+token,body:{notes:'x'}})).status,404)
    assert.equal((await call(session+'/slides/nonexistent/notes',{cookie,body:{notes:'x'}})).status,404)
    for (const [role, creds] of [
      ['guest', forGuest],
      ['projector', forScreen],
    ]) {
      const publicView = await ok(await call(session + '/views/' + role, creds))
      assert.ok(!JSON.stringify(publicView).includes(s1.notes))
      assert.ok(!JSON.stringify(publicView).includes('Ghi chú riêng'))
      assert.equal((await call(notesPath,{...creds,body:{notes:'x'}})).status,403)
      const actual = await call(media(s1.slideId, a.asset, role), creds)
      assert.equal(actual.status, 200)
      assert.deepEqual(Buffer.from(await actual.arrayBuffer()), png)
      assert.equal((await call(media(s1.slideId, b.asset, role), creds)).status, 404)
      assert.equal((await call(media('S2', b.asset, role), creds)).status, 404)
    }
    await ok(
      await call(session + '/commands', {
        cookie,
        body: {
          kind: 'slide.select',
          requestId: randomUUID(),
          data: { slideId: 'S3' },
          expectedControlVersion: snap.controlVersion,
        },
      })
    )
    assert.equal((await call(session + '/slides/S2?role=guest', forGuest)).status, 404)
    assert.equal((await call(media(s1.slideId, a.asset, 'projector'), forScreen)).status, 404)
    assert.equal((await call(media(s1.slideId, a.asset, 'guest'), forGuest)).status, 200)
    const [w, otherW] = await Promise.all([
      write('working', { rid: sealed.rid }).then(ok),
      write('working', { rid: sealed.rid }).then(ok),
    ])
    assert.equal(w.rid, otherW.rid)
    assert.notEqual(w.rid, sealed.rid)
    w.slides[0].visual.objects.find((o) => o.type === 'image').asset = b.asset
    const newer = await ok(
      await write('save', { ...key(w), document: { ...w, title: 'Tên buổi sau' } })
    )
    assert.equal(newer.title, 'Tên buổi sau')
    const later = await ok(await write('seal', key(newer)))
    const newSession = await ok(await write('sessions', { requestId: randomUUID() }))
    assert.equal(
      (await ok(await call('/sessions/' + newSession.sid + '/views/presenter', { cookie })))
        .presentationTitle,
      'Tên buổi sau'
    )
    const old = await ok(await call(session + '/views/guest', forGuest))
    assert.equal(old.presentationTitle, d.title)
    assert.equal(old.currentSlideId, 'S3')
    assert.deepEqual(
      old.published.map((s) => s.slideId),
      [s1.slideId, 'S3']
    )
    assert.equal((await call(media(s1.slideId, a.asset, 'guest'), forGuest)).status, 200)
    assert.equal((await call(media(s1.slideId, b.asset, 'guest'), forGuest)).status, 404)
    assert.equal((await call(base + '/media?rid=' + sealed.rid, { cookie, bytes: png })).status, 409)
    assert.equal((await ok(await call('/sessions/'+newSession.sid+'/views/presenter',{cookie}))).notes,s1.notes)
    const remove=(auth=cookie)=>fetch(t+'/api'+base,{method:'DELETE',headers:{Origin:t,Cookie:auth}})
    assert.equal((await remove('presenter='+token)).status,404)
    assert.equal((await remove()).status,409)
    const otherDeck=await ok(await call('/presentations',{cookie,body:{title:'Bài độc lập giữ nguyên ảnh'}}))
    const otherBase='/presentations/'+otherDeck.id+'/media'
    const otherImage=await ok(await call(otherBase+'?rid='+otherDeck.rid,{cookie,bytes:png}))
    const pending=randomUUID()
    await db.query(`INSERT INTO content_intakes(id,owner_id,source,target_id,target_rid,target_version,draft)
      SELECT $1,owner_id,'pptx',presentation_id,$3,1,'{}'::jsonb FROM presentations WHERE presentation_id=$2`,
      [pending,id,later.rid])
    await db.query("INSERT INTO content_intake_media(intake,asset_id,mime,bytes) VALUES($1,$2,'image/png',$3)",[pending,randomUUID(),png])
    for(const room of [sid,newSession.sid]){
      const view=await ok(await call('/sessions/'+room+'/views/presenter',{cookie}))
      await ok(await call('/sessions/'+room+'/commands',{cookie,body:{kind:'session.end',requestId:randomUUID(),expectedControlVersion:view.controlVersion}}))
    }
    const parallel=await Promise.all([remove(),write('sessions',{rid:later.rid,requestId:randomUUID()})])
    if(parallel[1].ok){
      assert.equal(parallel[0].status,409)
      const room=(await parallel[1].json()).sid
      await ok(await call('/sessions/'+room+'/commands',{cookie,body:{kind:'session.end',requestId:randomUUID(),expectedControlVersion:1}}))
      await ok(await remove())
    }else{assert.equal(parallel[1].status,404);await ok(parallel[0])}
    assert.equal((await call(base+'/editor',{cookie})).status,404)
    assert.equal((await db.query('SELECT 1 FROM content_intakes WHERE id=$1',[pending])).rowCount,0)
    assert.equal((await db.query('SELECT 1 FROM content_intake_media WHERE intake=$1',[pending])).rowCount,0)
    const untouched=await call(otherBase+'/'+otherImage.asset,{cookie})
    assert.equal(untouched.status,200)
    assert.deepEqual(Buffer.from(await untouched.arrayBuffer()),png)
    const historical=await db.query('SELECT bytes FROM historical_slide_media WHERE asset_id=ANY($1::uuid[])',[[a.asset,b.asset]])
    assert.equal(historical.rowCount,2)
    assert.ok(historical.rows.every(r=>r.bytes.equals(png)))
    const retainedImages=await db.query('SELECT rid,asset_id FROM historical_revision_media WHERE rid=ANY($1::text[])',[[sealed.rid,later.rid]])
    assert.ok(retainedImages.rows.some(r=>r.rid===sealed.rid && r.asset_id===a.asset))
    assert.ok(retainedImages.rows.some(r=>r.rid===later.rid && r.asset_id===b.asset))
  } finally {
    await db.end()
  }
})
test('Existing Working decks adapt on first save; original Sealed examples stay playable', async () => {
  const cookie = await owner()
  for (const name of ['waves', 'geometry']) {
    const base = '/presentations/dev-051-' + name,
      d = await ok(await call(base + '/editor', { cookie }))
    assert.equal(d.status, 'Working')
    const old = d.slides[0].visual.objects[0].text
    d.slides[0].visual.objects[0].text = old + ' · đã chỉnh'
    const next = await ok(await call(base + '/save', { cookie, body: { ...key(d), document: d } }))
    assert.equal(next.slides[0].visual.objects[0].text, old + ' · đã chỉnh')
    next.slides[0].visual.objects[0].text = old
    await ok(await call(base + '/save', { cookie, body: { ...key(next), document: next } }))
  }
  for (const [id, version] of [
    ['ticketbox', 1],
    ['dev-051-solar', 2],
  ]) {
    const original = await ok(await call('/presentations/' + id + '/preview', { cookie }))
    assert.equal(original[0].schemaVersion, version)
    const editor = await ok(await call('/presentations/' + id + '/editor', { cookie }))
    assert.equal(editor.status, 'Sealed')
    assert.equal(editor.slides.length, original.length)
    const after = await ok(await call('/presentations/' + id + '/preview', { cookie }))
    assert.deepEqual(after, original)
  }
})
