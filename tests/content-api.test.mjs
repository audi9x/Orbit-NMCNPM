import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { randomUUID, randomBytes, createHash } from 'node:crypto'
import pg from 'pg'
import { rosterClient } from './roster-client.mjs'
import {
  generateSlides,
  generateSlideAssist,
  generateQuiz,
  aiInput,
  slideAiInput,
} from '../apps/api/dist/gemini.js'
const { login, teacherCall, publicCall, json, proof } = rosterClient(process.env)
const prompt = {
  mode: 'topic',
  topic: 'Quỹ đạo',
  objective: 'Quan sát',
  audience: 'Sinh viên',
  style: 'giải thích',
  language: 'vi',
  count: 2,
}
test('Quiz Gemini từ chối bản nháp rỗng, đáp án và căn cứ không hợp lệ', async () => {
  const original = global.fetch
  const source = [{id:'S2',title:'Quỹ đạo',text:'Trái Đất quay quanh Mặt Trời.'}]
  const item = {stem:'Trái Đất quay quanh thiên thể nào?',options:['Mặt Trăng','Mặt Trời','Sao Hỏa','Sao Kim'],correct:1,explanation:'Nguồn nêu quỹ đạo quanh Mặt Trời.',sources:[1]}
  try {
    for(const questions of [[],[{...item,sources:[2]}],[{...item,correct:4}],[{...item,options:['A','a','B','C']}],[{...item,explanation:''}]]){
      global.fetch=async()=>Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify({title:'Kiểm tra',questions})}]}}]})
      await assert.rejects(generateQuiz(source,1),/AI_INVALID_OUTPUT/)
    }
    let capturedPrompt
    global.fetch = async (_, opt) => {
      capturedPrompt = JSON.parse(JSON.parse(opt.body).contents[0].parts[0].text)
      return Response.json({
        candidates: [
          {
            finishReason: 'STOP',
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    title: 'Kiểm tra Có/Không',
                    questions: [
                      {
                        stem: 'Trái Đất có quay quanh Mặt Trời không?',
                        options: ['Có', 'Không'],
                        correct: 0,
                        explanation: 'Slide nêu rõ quỹ đạo quanh Mặt Trời.',
                        sources: [1],
                      },
                    ],
                  }),
                },
              ],
            },
          },
        ],
      })
    }
    const twoOpt = await generateQuiz(source, 1, undefined, {
      avoidStems: ['Trái Đất quay quanh thiên thể nào?'],
      baseTitle: 'Quỹ đạo',
    })
    assert.equal(twoOpt.questions[0].options.length, 2)
    assert.deepEqual(Object.keys(capturedPrompt.slides[0]).sort(), ['number', 'text', 'title'])
    assert.deepEqual(capturedPrompt.avoidStems, ['Trái Đất quay quanh thiên thể nào?'])
    const assistInput = slideAiInput({ action: 'notes', title: 'Quỹ đạo', body: 'Trái Đất quay quanh Mặt Trời.' })
    for (const invalidAssist of [
      {},
      { slideEdit: { title: 'Quỹ đạo', points: [], notes: 'Ghi chú' } },
      { slideEdit: { title: 'Quỹ đạo', points: ['Ý 1'], notes: '' } },
    ]) {
      global.fetch = async () =>
        Response.json({
          candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify(invalidAssist) }] } }],
        })
      await assert.rejects(generateSlideAssist(assistInput), /AI_INVALID_OUTPUT/)
    }
  } finally {global.fetch=original}
})
test('Gemini phân loại cấu hình, timeout, model, từ chối và quota, không đưa nội dung provider vào lỗi', async () => {
  const real = global.fetch,
    model = process.env.GEMINI_MODEL,
    key = process.env.GEMINI_API_KEY,
    fallbackKey = process.env.GOOGLE_API_KEY
  try {
    delete process.env.GOOGLE_API_KEY
    delete process.env.GEMINI_API_KEY
    await assert.rejects(generateSlides(aiInput(prompt)), /AI_NOT_CONFIGURED/)
    process.env.GEMINI_API_KEY = 'isolated'
    process.env.GEMINI_MODEL = 'isolated'
    for (const [response, expected] of [
      [new Response(null, { status: 403 }), /AI_CREDENTIAL/],
      [new Response(null, { status: 404 }), /AI_MODEL/],
      [new Response(null, { status: 429 }), /AI_QUOTA/],
      [Response.json({ promptFeedback: { blockReason: 'SAFETY' } }), /AI_BLOCKED/],
      [Response.json({ candidates: [] }), /AI_INVALID_OUTPUT/],
    ]) {
      global.fetch = async () => response
      await assert.rejects(generateSlides(aiInput(prompt)), expected)
    }
    const originalTimeout = AbortSignal.timeout
    try {
      AbortSignal.timeout = () => originalTimeout(15)
      global.fetch = async (_, opt) =>
        new Promise((_, reject) =>
          opt.signal.addEventListener('abort', () => reject(opt.signal.reason))
        )
      const keep = setTimeout(() => {}, 2000)
      try {
        await assert.rejects(generateSlides(aiInput(prompt)), /AI_TIMEOUT/)
      } finally {
        clearTimeout(keep)
      }
    } finally {
      AbortSignal.timeout = originalTimeout
    }
  } finally {
    global.fetch = real
    if (model) process.env.GEMINI_MODEL = model
    else delete process.env.GEMINI_MODEL
    if (key) process.env.GEMINI_API_KEY = key
    else delete process.env.GEMINI_API_KEY
    if (fallbackKey !== undefined) process.env.GOOGLE_API_KEY = fallbackKey
    else delete process.env.GOOGLE_API_KEY
  }
})
test('Preview, ảnh riêng, xung đột phiên bản, duyệt lại AI và xác nhận nguyên tử', async () => {
  const owner = await login(),
    h = (url, body) => teacherCall(url, body, owner),
    ok = (url, body) => h(url, body).then(json)
  const buf = await readFile(process.env.ORBIT_TEST_PPTX)
  const upload = (bytes, query = '') =>
    fetch(process.env.TEACHER_ORIGIN + '/api/intake/pptx?name=Orbit.pptx' + query, {
      method: 'POST',
      headers: {
        Origin: process.env.TEACHER_ORIGIN,
        Cookie: owner,
        'Content-Type': 'application/octet-stream',
      },
      body: bytes,
    })
  const act = (id, op, body) => ok('/intake/' + id + '/' + op, body)
  const initial = (await ok('/presentations')).length
  assert.equal((await publicCall('/intake/ai', prompt)).status, 403)
  assert.equal((await teacherCall('/intake/ai', prompt)).status, 401)
  assert.equal((await upload(Buffer.from('plain text'))).status, 422)
  assert.equal((await upload(Buffer.alloc(20 * 1024 * 1024 + 1))).status, 413)
  assert.equal((await h('/intake/ai', { ...prompt, count: 0 })).status, 400)
  assert.equal((await h('/intake/ai', { ...prompt, topic: 'THỬ SCHEMA' })).status, 422)
  const preview = await upload(buf).then(json)
  assert.equal(preview.slides.length, 3)
  assert.ok(preview.warnings.some((w) => w.slide === 3))
  const image = preview.slides[0].visual.objects.find((o) => o.type === 'image'),
    url = '/intake/' + preview.id + '/media/' + image.asset
  const other = randomUUID(),
    token = randomBytes(32).toString('base64url'),
    foreign = 'presenter=' + token
  const fixtures = new pg.Client({ connectionString: process.env.DATABASE_URL })
  await fixtures.connect()
  try {
    await fixtures.query('INSERT INTO users VALUES($1,$2,$3)', [
      other,
      other + '@example.invalid',
      'unused',
    ])
    await fixtures.query("INSERT INTO auth_sessions VALUES($1,$2,now()+interval '1 hour')", [
      createHash('sha256').update(token).digest('hex'),
      other,
    ])
  } finally {
    await fixtures.end()
  }
  assert.equal((await teacherCall(url, undefined, foreign)).status, 404)
  assert.equal(
    (await teacherCall('/intake/' + preview.id + '/confirm', { reviewed: true }, foreign)).status,
    404
  )
  assert.ok((await h(url)).ok)
  assert.equal((await teacherCall(url)).status, 401)
  await act(preview.id, 'cancel', {})
  assert.equal((await h(url)).status, 404)
  assert.equal((await ok('/presentations')).length, initial)
  const req = { instruction: 'Tạo 2 slide về quỹ đạo.', templateId: 'modern', requestId: randomUUID() }
  const ai = await ok('/intake/ai', req)
  assert.equal(ai.slides.length, 2)
  assert.equal((await ok('/intake/ai', req)).id, ai.id)
  assert.equal((await h('/intake/ai', { ...req, templateId: 'academic' })).status, 409)
  const body = { reviewed: true },
    replies = await Promise.all([act(ai.id, 'confirm', body), act(ai.id, 'confirm', body)])
  assert.deepEqual(replies[0], replies[1])
  assert.equal((await ok('/presentations')).length, initial + 1)
  assert.equal((await h('/intake/' + ai.id + '/confirm', { ...body, outline: [] })).status, 409)
  const base = '/presentations/' + replies[0].deck
  let doc = await ok(base + '/editor')
  const key = (d) => ({ rid: d.rid, editVersion: d.editVersion }),
    q = '&deck=' + doc.id + '&rid=' + doc.rid + '&editVersion=' + doc.editVersion
  const stale = await upload(buf, q).then(json)
  const library='/quiz/library/'+doc.rid, suggest=library+'/suggest'
  const selection={sources:[doc.slides[0].slideId],sourceVersion:doc.editVersion,count:2}
  assert.equal((await teacherCall(suggest,selection,foreign)).status,404)
  assert.equal((await publicCall(suggest,selection)).status,403)
  assert.equal((await h(suggest,{...selection,sources:[]})).status,400)
  assert.equal((await h(suggest,{...selection,sources:[randomUUID()]})).status,400)
  const proposal=await ok(suggest,selection)
  assert.equal(proposal.draft.approved,false)
  assert.equal(proposal.draft.questions.length,2)
  assert.deepEqual(proposal.draft.questions.map(q=>q.sources),[selection.sources,selection.sources])
  assert.equal((await ok(library)).definitions.length,0)
  doc.slides[0].visual.objects.find(o=>o.type === 'text' && o.id !== doc.slides[0].visual.titleObject).text = 'Đổi một đối tượng'
  doc = await ok(base + '/save', { ...key(doc), document: doc })
  assert.equal((await h(suggest,selection)).status,409)
  assert.equal((await h(library,{...proposal.draft,approve:true,expectedVersion:0,sourceVersion:proposal.sourceVersion,requestId:randomUUID()})).status,409)
  assert.deepEqual(doc.aiPending, [doc.slides[0].slideId])
  assert.equal((await h(base + '/seal', key(doc))).status, 409)
  assert.equal((await h('/intake/' + stale.id + '/confirm', body)).status, 409)
  assert.equal((await ok(base + '/editor')).slides.length, 2)
  const target = { deck: doc.id, ...key(doc) },
    append = await ok('/intake/ai', {
      ...prompt,
      mode: 'source',
      source: 'Quan sát chuyển động',
      sourceSlide: doc.slides[0].slideId,
      target,
    })
  const before = doc.slides.map((s) => s.slideId)
  const confirm = { reviewed: true, document: { ...doc, title: 'Bản đang sửa' } }
  await act(append.id, 'confirm', confirm)
  await act(append.id, 'confirm', confirm)
  doc = await ok(base + '/editor')
  assert.equal(doc.title, 'Bản đang sửa')
  assert.deepEqual(
    doc.slides.slice(0, 2).map((s) => s.slideId),
    before
  )
  assert.equal(doc.slides.length, 4)
  const sealed = await ok(base + '/seal', { ...key(doc), approveAI: doc.aiPending })
  assert.equal(sealed.status, 'Sealed')
  const more = await upload(buf, '&deck=' + doc.id + '&rid=' + doc.rid + '&editVersion=' + sealed.editVersion).then(json)
  assert.equal((await ok(base + '/editor')).rid, sealed.rid)
  await act(more.id, 'confirm', {reviewed:true})
  const fresh = await ok(base + '/editor')
  assert.notEqual(fresh.rid, sealed.rid)
  assert.equal(fresh.slides.length, 7)
  assert.deepEqual(fresh.aiPending, [])
  const published = await ok(base + '/save', {...key(fresh), document:fresh, publish:true, requestId:randomUUID()})
  assert.equal(published.status, 'Sealed')
  assert.deepEqual(published.slides, fresh.slides)
  const temp = await upload(buf).then(json)
  const pool = new pg.Client({ connectionString: process.env.DATABASE_URL })
  await pool.connect()
  try {
    const lineage=await pool.query('SELECT source_slide_id FROM ai_slide_reviews WHERE rid=$1 AND slide_id=ANY($2::text[])',[doc.rid,append.slides.map(s=>s.slideId)])
    assert.deepEqual(lineage.rows.map(s=>s.source_slide_id),[before[0],before[0]])
    await pool.query("UPDATE content_intakes SET expires_at=now()-interval '1 min' WHERE id=$1", [
      temp.id,
    ])
  } finally {
    await pool.end()
  }
  assert.ok([404, 410].includes((await h('/intake/' + temp.id + '/confirm', body)).status))
  assert.equal(
    (
      await h(
        '/intake/' +
          temp.id +
          '/media/' +
          temp.slides[0].visual.objects.find((o) => o.type === 'image').asset
      )
    ).status,
    404
  )
})
test('Hỗ trợ AI trên slide, dán giáo trình có ghi chú xem trước và gợi ý Quiz tiếp nối', async () => {
  async function makeTeacher() {
    const id = randomUUID(),
      raw = randomBytes(32).toString('base64url'),
      db = new pg.Client({ connectionString: process.env.DATABASE_URL })
    await db.connect()
    try {
      await db.query('INSERT INTO users VALUES($1,$2,$3)', [id, id + '@example.invalid', 'unused'])
      await db.query("INSERT INTO auth_sessions VALUES($1,$2,now()+interval '1 hour')", [
        createHash('sha256').update(raw).digest('hex'),
        id,
      ])
    } finally {
      await db.end()
    }
    return 'presenter=' + raw
  }

  // 1. In-place Slide AI (`notes`, `shorten`, `rewrite`), auth/ownership, idempotency & BR-02 `aiTouchedSlides`.
  const tA = await makeTeacher(),
    foreign = await makeTeacher(),
    hA = (url, body) => teacherCall(url, body, tA),
    okA = (url, body) => hA(url, body).then(json)
  const deckA = await okA('/presentations', { requestId: randomUUID(), title: 'Kiểm thử Hỗ trợ AI' })
  let docA = await okA('/presentations/' + deckA.id + '/editor')
  const slide0 = docA.slides[0].slideId
  const baseAssist = {
    deck: deckA.id,
    rid: docA.rid,
    slideId: slide0,
    title: 'Định luật Kepler',
    body: 'Quỹ đạo các hành tinh là đường elip nhận Mặt Trời làm một tiêu điểm.',
  }
  assert.equal((await publicCall('/intake/slide-ai', { ...baseAssist, action: 'notes' })).status, 403)
  assert.equal((await teacherCall('/intake/slide-ai', { ...baseAssist, action: 'notes' })).status, 401)
  assert.equal((await teacherCall('/intake/slide-ai', { ...baseAssist, action: 'notes' }, foreign)).status, 404)
  assert.equal((await hA('/intake/slide-ai', { ...baseAssist, action: 'invalid' })).status, 400)

  const notesReq = { ...baseAssist, action: 'notes', requestId: randomUUID() }
  const notesRes = await okA('/intake/slide-ai', notesReq)
  assert.equal(notesRes.action, 'notes')
  assert.ok(notesRes.notes.length > 0 && Array.isArray(notesRes.points) && notesRes.points.length >= 1)
  assert.deepEqual(await okA('/intake/slide-ai', notesReq), notesRes)
  assert.equal((await hA('/intake/slide-ai', { ...notesReq, action: 'shorten' })).status, 409)

  const shortenRes = await okA('/intake/slide-ai', {
    ...baseAssist,
    action: 'shorten',
    requestId: randomUUID(),
  })
  assert.equal(shortenRes.action, 'shorten')
  assert.ok(shortenRes.title.length > 0 && shortenRes.body.length > 0 && shortenRes.notes.length > 0)

  const rewriteRes = await okA('/intake/slide-ai', {
    ...baseAssist,
    action: 'rewrite',
    requestId: randomUUID(),
  })
  assert.equal(rewriteRes.action, 'rewrite')
  assert.ok(rewriteRes.title.length > 0 && rewriteRes.body.length > 0)

  const viLine =
    '• Biểu thức lượng giác độ lệch quỹ đạo elip ở cận điểm, viễn điểm và vận tốc vũ trụ bậc nhất:\n'
  const largeAssistReq = {
    ...baseAssist,
    title: 'Định luật chuyển động quỹ đạo thiên thể tổng quát ở trường trọng lực',
    body: viLine.repeat(130).slice(0, 11900),
    notes: viLine.repeat(43).slice(0, 3950),
    instruction: viLine.repeat(22).slice(0, 1950),
    action: 'shorten',
    requestId: randomUUID(),
  }
  assert.ok(Buffer.byteLength(JSON.stringify(largeAssistReq), 'utf8') > 26000)
  assert.equal((await publicCall('/intake/slide-ai', largeAssistReq)).status, 403)
  assert.equal((await teacherCall('/intake/slide-ai', largeAssistReq)).status, 401)
  const largeAssistRes = await okA('/intake/slide-ai', largeAssistReq)
  assert.equal(largeAssistRes.action, 'shorten')
  assert.ok(largeAssistRes.body.length > 0 && largeAssistRes.notes.length > 3800)

  docA.slides[0].notes = shortenRes.notes
  const unapprovedDoc = await okA('/presentations/' + deckA.id + '/save', {
    rid: docA.rid,
    editVersion: docA.editVersion,
    document: docA,
    aiTouchedSlides: [slide0],
  })
  assert.deepEqual(unapprovedDoc.aiPending, [slide0])
  assert.equal(
    (
      await hA('/presentations/' + deckA.id + '/seal', {
        rid: unapprovedDoc.rid,
        editVersion: unapprovedDoc.editVersion,
      })
    ).status,
    409
  )
  assert.equal(
    (
      await hA('/presentations/' + deckA.id + '/sessions', {
        requestId: randomUUID(),
        classId: null,
        allowGuests: true,
      })
    ).status,
    409
  )
  const approvedDoc = await okA('/presentations/' + deckA.id + '/save', {
    publish: true,
    requestId: randomUUID(),
    rid: unapprovedDoc.rid,
    editVersion: unapprovedDoc.editVersion,
    document: unapprovedDoc,
    aiTouchedSlides: [slide0],
  })
  assert.equal(approvedDoc.status, 'Sealed')
  assert.deepEqual(approvedDoc.aiPending, [])
  assert.equal('invalidatedQuizzes' in approvedDoc, false)
  const openedSession = await okA('/presentations/' + deckA.id + '/sessions', {
    requestId: randomUUID(),
    classId: null,
    allowGuests: true,
  })
  assert.ok(openedSession.sid)
  const presenterView = await okA('/sessions/' + openedSession.sid + '/views/presenter')
  await okA('/sessions/' + openedSession.sid + '/commands', {
    kind: 'session.end',
    expectedControlVersion: presenterView.controlVersion,
    requestId: randomUUID(),
    data: {},
  })

  // 2. Structured `mode: 'source'` (`rút gọn` + `templateId`, `gợi ý ghi chú`) & editable preview `notes` + >500c `body`.
  const tB = await makeTeacher(),
    hB = (url, body) => teacherCall(url, body, tB),
    okB = (url, body) => hB(url, body).then(json)
  const sourcePreview = await okB('/intake/ai', {
    mode: 'source',
    templateId: 'academic',
    source: 'Đoạn giáo trình dài giải thích định luật vạn vật hấp dẫn và chuyển động quỹ đạo elip.',
    style: 'rút gọn',
    count: 2,
    language: 'vi',
  })
  assert.equal(sourcePreview.slides.length, 2)
  assert.equal(sourcePreview.slides[0].visual.designId, 'academic')
  const expandedBody = Array.from(
    { length: 6 },
    (_, k) =>
      '• Luận điểm chuyên sâu số ' +
      (k + 1) +
      ' đã biên tập rõ ràng cho sinh viên đại học chuyên ngành vật lý thiên văn học.'
  ).join('\n')
  assert.ok(expandedBody.length > 500 && expandedBody.length <= 1200)
  const editedNotes = ['Ghi chú xem trước slide 1 đã sửa', 'Ghi chú xem trước slide 2 đã sửa']
  const confirmedSource = await okB('/intake/' + sourcePreview.id + '/confirm', {
    reviewed: true,
    outline: sourcePreview.slides.map((_, idx) => ({
      title: 'Slide giáo trình ' + (idx + 1),
      body: expandedBody,
      notes: editedNotes[idx],
    })),
  })
  const sourceDoc = await okB('/presentations/' + confirmedSource.deck + '/editor')
  assert.deepEqual(
    sourceDoc.slides.map((s) => s.notes),
    editedNotes
  )
  const noteStylePreview = await okB('/intake/ai', {
    mode: 'source',
    source: 'Tài liệu mở rộng về gia tốc hướng tâm và chu kỳ quỹ đạo.',
    style: 'gợi ý ghi chú',
    count: 2,
    language: 'vi',
  })
  assert.equal(noteStylePreview.slides.length, 2)
  assert.ok(noteStylePreview.slides.every((s) => s.notes.length > 0))
  await okB('/intake/' + noteStylePreview.id + '/cancel', {})

  // 3. Quiz `/suggest` with `requestId` deduplication, `avoidStems` distinct follow-up & `8/min` `Retry-After`.
  const tC = await makeTeacher(),
    hC = (url, body) => teacherCall(url, body, tC),
    okC = (url, body) => hC(url, body).then(json)
  const deckC = await okC('/presentations', { requestId: randomUUID(), title: 'Kiểm thử Quiz AI tiếp nối' })
  const docC = await okC('/presentations/' + deckC.id + '/editor')
  const suggestUrl = '/quiz/library/' + docC.rid + '/suggest'
  const firstSuggestReq = {
    sources: [docC.slides[0].slideId],
    sourceVersion: docC.editVersion,
    count: 1,
    requestId: randomUUID(),
  }
  const firstSuggest = await okC(suggestUrl, firstSuggestReq)
  assert.deepEqual(await okC(suggestUrl, firstSuggestReq), firstSuggest)
  assert.equal((await hC(suggestUrl, { ...firstSuggestReq, count: 2 })).status, 409)
  const priorStem = firstSuggest.draft.questions[0].stem
  const followSuggest = await okC(suggestUrl, {
    sources: [docC.slides[0].slideId],
    sourceVersion: docC.editVersion,
    count: 1,
    avoidStems: [priorStem],
    baseTitle: 'Kiểm tra quỹ đạo',
    requestId: randomUUID(),
  })
  assert.equal(followSuggest.draft.questions.length, 1)
  assert.notEqual(followSuggest.draft.questions[0].stem, priorStem)
  let rateLimited = null
  for (let i = 0; i < 8; i++) {
    const res = await hC(suggestUrl, {
      sources: [docC.slides[0].slideId],
      sourceVersion: docC.editVersion,
      count: 1,
      requestId: randomUUID(),
    })
    if (res.status === 429) {
      rateLimited = res
      break
    }
    assert.equal(res.status, 200)
  }
  assert.ok(rateLimited, 'Expected 429 after 8 quiz suggest calls/min')
  assert.ok(Number(rateLimited.headers.get('retry-after')) >= 1)
  const limitBody = await rateLimited.json()
  assert.equal(limitBody.code || limitBody.message, 'QUIZ_AI_RATE')

  // 4. Persisted PPTX `slideWarnings` + `aiSlides` lifecycle, empty-field omission, role isolation & Editor 2.0 objects.
  const tD = await makeTeacher(),
    hD = (url, body) => teacherCall(url, body, tD),
    okD = (url, body) => hD(url, body).then(json),
    pptxBytes = await readFile(process.env.ORBIT_TEST_PPTX)
  const uploadPptxD = (query = '') =>
    fetch(process.env.TEACHER_ORIGIN + '/api/intake/pptx?name=Orbit.pptx' + query, {
      method: 'POST',
      headers: {
        Origin: process.env.TEACHER_ORIGIN,
        Cookie: tD,
        'Content-Type': 'application/octet-stream',
      },
      body: pptxBytes,
    }).then(json)

  const plainDeck = await okD('/presentations', { requestId: randomUUID(), title: 'Bài thường không cảnh báo' })
  const plainDoc = await okD('/presentations/' + plainDeck.id + '/editor')
  assert.equal('aiSlides' in plainDoc, false)
  assert.equal('slideWarnings' in plainDoc, false)

  const pptxPreview = await uploadPptxD()
  assert.ok(pptxPreview.warnings.some((w) => w.slide === 3))
  const confirmedPptx = await okD('/intake/' + pptxPreview.id + '/confirm', { reviewed: true })
  const pptxBase = '/presentations/' + confirmedPptx.deck
  let pptxDoc = await okD(pptxBase + '/editor')
  const warnedSlideId = pptxDoc.slides[2].slideId
  assert.equal('aiSlides' in pptxDoc, false)
  assert.ok(Array.isArray(pptxDoc.slideWarnings?.[warnedSlideId]))
  assert.ok(pptxDoc.slideWarnings[warnedSlideId].length >= 1)
  assert.ok(typeof pptxDoc.slideWarnings[warnedSlideId][0].object === 'string')
  assert.ok(typeof pptxDoc.slideWarnings[warnedSlideId][0].message === 'string')

  const aiAppendPreview = await okD('/intake/ai', {
    ...prompt,
    count: 2,
    target: { deck: pptxDoc.id, rid: pptxDoc.rid, editVersion: pptxDoc.editVersion },
  })
  await okD('/intake/' + aiAppendPreview.id + '/confirm', { reviewed: true })
  pptxDoc = await okD(pptxBase + '/editor')
  const appendedAiSlideId = pptxDoc.slides[3].slideId
  assert.ok(pptxDoc.aiSlides?.includes(appendedAiSlideId))
  assert.ok(Array.isArray(pptxDoc.slideWarnings?.[warnedSlideId]))

  const slide0Img = pptxDoc.slides[0].visual.objects.find((o) => o.type === 'image')
  slide0Img.fit = 'cover'
  pptxDoc.slides[0].visual.objects.push(
    {
      id: 'shape-round-test',
      type: 'shape',
      shape: 'round',
      color: '#7f56d9',
      frame: { x: 8, y: 74, w: 22, h: 12 },
    },
    {
      id: 'shape-callout-test',
      type: 'shape',
      shape: 'callout',
      color: '#2563eb',
      frame: { x: 34, y: 74, w: 28, h: 12 },
    }
  )
  const sealedPptx = await okD(pptxBase + '/save', {
    publish: true,
    requestId: randomUUID(),
    rid: pptxDoc.rid,
    editVersion: pptxDoc.editVersion,
    document: pptxDoc,
  })
  assert.equal(sealedPptx.status, 'Sealed')
  assert.ok(Array.isArray(sealedPptx.slideWarnings?.[warnedSlideId]))
  assert.ok(sealedPptx.aiSlides?.includes(appendedAiSlideId))

  // Verify role isolation on live Guest & Projector endpoints (0 `slideWarnings` or `aiSlides` leaked).
  const liveSession = await okD(pptxBase + '/sessions', {
    requestId: randomUUID(),
    classId: null,
    allowGuests: true,
  })
  const hostSnap = await okD('/sessions/' + liveSession.sid + '/views/presenter')
  for (const targetSlideId of [warnedSlideId, appendedAiSlideId]) {
    const navAck = await okD('/sessions/' + liveSession.sid + '/commands', {
      kind: 'slide.select',
      expectedControlVersion: hostSnap.controlVersion,
      requestId: randomUUID(),
      data: { slideId: targetSlideId },
    })
    hostSnap.controlVersion = navAck.controlVersion
  }
  const projTicket = await okD('/sessions/' + liveSession.sid + '/projector-tickets', {})
  const ticketRaw = new URLSearchParams(new URL(projTicket.url).hash.slice(1)).get('ticket')
  const projRedeem = await publicCall('/projector/exchange', { ticket: ticketRaw }).then(json)
  const projView = await fetch(process.env.CLASS_ORIGIN + '/api/sessions/' + liveSession.sid + '/views/projector', {
    headers: { Origin: process.env.CLASS_ORIGIN, Authorization: 'Bearer ' + projRedeem.token },
  }).then(json)
  const joinCode = new URL(hostSnap.joinUrl).searchParams.get('j')
  const guestCookie = proof(await publicCall('/join', { code: joinCode }))
  const guestView = await publicCall('/sessions/' + liveSession.sid + '/views/guest', undefined, guestCookie).then(json)
  const guestSlide0 = await publicCall(
    '/sessions/' + liveSession.sid + '/slides/' + pptxDoc.slides[0].slideId,
    undefined,
    guestCookie
  ).then(json)
  for (const payload of [projView, guestView, guestSlide0]) {
    const serialized = JSON.stringify(payload)
    assert.ok(!serialized.includes('slideWarnings'))
    assert.ok(!serialized.includes('aiSlides'))
  }
  assert.equal(guestSlide0.visual.objects.find((o) => o.type === 'image').fit, 'cover')
  assert.ok(guestSlide0.visual.objects.some((o) => o.type === 'shape' && o.shape === 'callout'))
  await okD('/sessions/' + liveSession.sid + '/commands', {
    kind: 'session.end',
    expectedControlVersion: hostSnap.controlVersion,
    requestId: randomUUID(),
    data: {},
  })

  // Forking a Sealed deck via `/working` (`copyForEditing`) preserves warnings, and removing the warned slide prunes `slideWarnings`.
  const forkedDoc = await okD(pptxBase + '/working', { rid: sealedPptx.rid })
  assert.equal(forkedDoc.status, 'Working')
  assert.notEqual(forkedDoc.rid, sealedPptx.rid)
  assert.ok(Array.isArray(forkedDoc.slideWarnings?.[warnedSlideId]))
  assert.ok(forkedDoc.aiSlides?.includes(appendedAiSlideId))

  const prunedDoc = await okD(pptxBase + '/save', {
    rid: forkedDoc.rid,
    editVersion: forkedDoc.editVersion,
    document: {
      ...forkedDoc,
      slides: forkedDoc.slides.filter((s) => !forkedDoc.slideWarnings?.[s.slideId]),
    },
  })
  assert.equal('slideWarnings' in prunedDoc, false)
  assert.ok(prunedDoc.aiSlides?.includes(appendedAiSlideId))

  // Deleting a deck with historical sessions + `slide_import_warnings` succeeds cleanly without FK violations.
  const deleted = await fetch(process.env.TEACHER_ORIGIN + '/api/presentations/' + confirmedPptx.deck, {
    method: 'DELETE',
    headers: { Origin: process.env.TEACHER_ORIGIN, Cookie: tD },
  }).then(json)
  assert.deepEqual(deleted, { deleted: true })
})
