import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { setTimeout as delay } from 'node:timers/promises'
import ExcelJS from 'exceljs'
import { io } from 'socket.io-client'
import pg from 'pg'
import { rosterClient } from './roster-client.mjs'
export async function quizRegression(env, restart) {
  const { login, json, create, preview, confirm, open, claim, proof, publicCall, teacherCall } =
    rosterClient(env)
  const owner = await login(),
    group = await create(owner, 'TEST Quiz ' + randomUUID().slice(0, 6))
  const roster = await preview(
    group.id,
    owner,
    'MSSV,Họ tên\n00120,Ánh Mẫu\n00121,Bình Mẫu\n00122,Chi Mẫu'
  )
  await confirm(group.id, owner, roster.id).then(json)
  const { sid, code } = await open(owner, group.id),
    base = '/quiz/sessions/' + sid
  const h = (path, body) => teacherCall(path, body, owner),
    report = () => h(base + '/report').then(json)
  const rid = (await report()).session.rid,
    lib = '/quiz/library/' + rid
  const listed = await h(lib).then(json)
  assert.ok(listed.slides.length >= 3)
  assert.ok(listed.slides.every((s) => typeof s.text === 'string'))
  assert.ok(listed.slides.some((s) => s.text.length > 0))
  const student = proof(await claim(code, '00120')),
    guest = proof(await publicCall('/join', { code }))
  const g = (cookie, cmd) =>
    publicCall(base + (cmd ? '/commands?role=guest' : '/mine'), cmd, cookie)
  const host = (cmd) => h(base + '/commands?role=presenter', { requestId: randomUUID(), ...cmd })
  const control = async (kind, rest) =>
    host({ kind, controlVersion: (await report()).controlVersion, ...rest })
  const question = {
    id: randomUUID(),
    stem: 'Tổng của một và hai?',
    options: ['Hai', 'Ba', 'Bốn', 'Năm'],
    correct: 1,
    points: 3,
    explanation: 'Một cộng hai bằng ba.',
    sources: ['S3'],
  }
  const def = {
    id: randomUUID(),
    requestId: randomUUID(),
    expectedVersion: 0,
    approve: false,
    title: '=Bài kiểm tra',
    seconds: 0,
    questions: [question],
  }
  const save = (body) => h(lib, body)
  const saved = await save(def).then(json)
  assert.equal(saved.version, 1)
  assert.deepEqual(await save(def).then(json), saved)
  assert.equal((await control('open', { qid: def.id, version: 1 })).status, 409)
  assert.equal(
    (
      await save({
        ...def,
        requestId: randomUUID(),
        approve: true,
        expectedVersion: 1,
        questions: [],
      })
    ).status,
    400
  )
  await save({ ...def, requestId: randomUUID(), approve: true, expectedVersion: 1 }).then(json)
  const run = (await control('open', { qid: def.id, version: 2 }).then(json)).id
  const second = async (seconds, sources = ['S1']) => {
    const id = randomUUID()
    await save({
      ...def,
      id,
      approve: true,
      seconds,
      requestId: randomUUID(),
      questions: [{ ...question, sources }],
    }).then(json)
    return id
  }
  const src = await second(0, ['S2'])
  assert.equal((await control('open', { qid: src, version: 1 })).status, 409)
  const late = proof(await publicCall('/join', { code }))
  assert.equal((await report()).rounds[0].stats.eligible, 5)
  const begin = { kind: 'begin', run, requestId: randomUUID() }
  await g(student, begin).then(json)
  const submit = {
    kind: 'submit',
    run,
    requestId: randomUUID(),
    answers: [{ question: question.id, choice: 1 }],
  }
  assert.equal((await g(student, { ...submit, score: 10 })).status, 400)
  const socket = io(env.CLASS_ORIGIN, {
    transports: ['websocket'],
    extraHeaders: { Origin: env.CLASS_ORIGIN, Cookie: student },
    reconnection: false,
  })
  let receipts
  try {
    const emit = (event, payload) => socket.timeout(6000).emitWithAck(event, payload)
    assert.ok((await emit('subscribe', { sid, role: 'guest' })).ok)
    assert.equal(
      (
        await emit('quiz.command', {
          sid,
          kind: 'close',
          run,
          controlVersion: (await report()).controlVersion,
          requestId: randomUUID(),
        })
      ).status,
      403
    )
    const [http, ws] = await Promise.all([
      g(student, submit).then(json),
      emit('quiz.command', { sid, ...submit }),
    ])
    assert.ok(ws.ok)
    assert.deepEqual(Object.keys(ws.ack).sort(), ['accepted', 'id'])
    receipts = [http, ws.ack]
  } finally {
    socket.close()
  }
  assert.deepEqual(receipts[0], receipts[1])
  assert.equal((await g(student, { ...submit, requestId: randomUUID() })).status, 409)
  const mine = async (cookie) => (await g(cookie).then(json)).rounds.find((r) => r.id === run)
  assert.equal((await mine(student)).result, undefined)
  assert.ok(!(await mine(guest)).receipt)
  assert.ok(!(await mine(student)).questions.some((q) => 'correct' in q || 'explanation' in q))
  await save({
    ...def,
    requestId: randomUUID(),
    expectedVersion: 2,
    questions: [{ ...question, correct: 0, points: 99 }],
  }).then(json)
  const grant = await h('/sessions/' + sid + '/projector-tickets', {}).then(json)
  const { token } = await publicCall('/projector/exchange', {
    ticket: new URLSearchParams(new URL(grant.url).hash.slice(1)).get('ticket'),
  }).then(json)
  const scene = () =>
    fetch(env.CLASS_ORIGIN + '/api' + base + '/scene', {
      headers: { Authorization: 'Bearer ' + token },
    }).then(json)
  assert.deepEqual(await scene(), { kind: 'slide' })
  await control('scene', { mode: 'prompt', run }).then(json)
  assert.deepEqual(Object.keys(await scene()).sort(), ['kind', 'options', 'title'])
  await g(guest,{...begin,requestId:randomUUID()}).then(json)
  await g(guest,{...submit,requestId:randomUUID(),answers:[{question:question.id,choice:0}]}).then(json)
  const [submission, close] = await Promise.all([
    g(guest, {
      ...submit,
      requestId: randomUUID(),
      answers: [{ question: question.id, choice: 0 }],
    }),
    control('close', { run }),
  ])
  assert.ok([200, 409].includes(submission.status))
  await json(close)
  assert.deepEqual(await scene(), { kind: 'slide' })
  assert.equal((await g(late, { ...submit, requestId: randomUUID() })).status, 409)
  assert.deepEqual(await g(student, submit).then(json), receipts[0])
  await control('scene', { mode: 'chart', run, question: 0 }).then(json)
  const chart = await scene()
  assert.equal(chart.kind, 'chart')
  assert.equal(chart.counts[1], 1)
  assert.ok(!('correct' in chart))
  assert.equal((await mine(student)).result, undefined)
  await control('publish', { run, on: true }).then(json)
  assert.equal((await mine(student)).result.score, 3)
  assert.equal((await mine(student)).result.answers[0].correct, 1)
  assert.equal((await mine(late)).result, undefined)
  const participant = (await report()).rows.find((r) => r.code === '00120').participant
  await host({ kind: 'award', participant, points: 5 }).then(json)
  await control('scene', { mode: 'top', run, top: 3 }).then(json)
  assert.ok((await scene()).leaders.some(row=>row.name==='Guest 1'))
  assert.ok(!JSON.stringify(await scene()).includes('00120'))
  await control('publish', { run, on: false }).then(json)
  assert.equal((await mine(student)).result, undefined)
  await control('publish', { run, on: true }).then(json)
  const view = () => h('/sessions/'+sid+'/views/presenter').then(json)
  assert.equal((await view()).currentSlideId,'S1')
  await h('/sessions/'+sid+'/commands',{kind:'slide.select',requestId:randomUUID(),
    expectedControlVersion:(await view()).controlVersion,data:{slideId:'S2'}}).then(json)
  const timed = await second(1,['S3'])
  const timedRun = (await control('open', { qid: timed, version: 1 }).then(json)).id
  await restart()
  await delay(1600)
  const timedReport = (await report()).rounds.find((r) => r.id === timedRun)
  assert.equal(timedReport.state, 'Closed')
  assert.equal(timedReport.closer, 'deadline')
  assert.equal(timedReport.stats.submitted, 0)
  assert.equal(
    (await g(student, { ...submit, run: timedRun, requestId: randomUUID() })).status,
    409
  )
  assert.equal((await view()).currentSlideId,'S2')
  assert.equal((await publicCall('/sessions/'+sid+'/slides/S3?role=guest',undefined,guest)).status,404)
  const joined = await Promise.all(Array.from({length:6},()=>publicCall('/join',{code}).then(proof)))
  await publicCall('/join',{code},joined[0]).then(json)
  const labels=(await report()).rows.filter(r=>r.code===null).map(r=>r.name).sort()
  assert.deepEqual(labels,Array.from({length:8},(_,i)=>'Guest '+(i+1)))
  const other = await open(owner, null)
  const otherGuest1 = proof(await publicCall('/join', { code: other.code }))
  assert.deepEqual((await h('/quiz/sessions/'+other.sid+'/report').then(json)).rows.map(r=>r.name),['Guest 1'])
  assert.ok(
    [401, 404].includes(
      (await publicCall('/quiz/sessions/' + other.sid + '/mine', undefined, student)).status
    )
  )
  const yesQuestion = {
    id: randomUUID(),
    stem: 'Hai yêu cầu có cùng chọn một ghế được không?',
    options: ['Có', 'Không'],
    correct: 1,
    points: 2,
    explanation: 'Khóa hàng đảm bảo chỉ một giao dịch giữ được ghế.',
    sources: ['S1'],
  }
  for (const invalidQuestion of [
    { ...yesQuestion, options: ['Có'], correct: 0 },
    { ...yesQuestion, options: ['A', 'B', 'C', 'D', 'E'], correct: 0 },
    { ...yesQuestion, options: ['Có', 'có'], correct: 0 },
    { ...yesQuestion, options: ['Có', 'Không'], correct: 2 },
  ]) {
    assert.equal(
      (
        await save({
          id: randomUUID(),
          requestId: randomUUID(),
          expectedVersion: 0,
          approve: true,
          title: 'Kiểm tra phương án không hợp lệ',
          seconds: 0,
          questions: [invalidQuestion],
        })
      ).status,
      400
    )
  }
  assert.equal(
    (
      await save({
        id: randomUUID(),
        requestId: randomUUID(),
        expectedVersion: 0,
        approve: true,
        title: 'Kiểm tra 3 phương án',
        seconds: 0,
        questions: [{ ...yesQuestion, id: randomUUID(), options: ['Tăng', 'Giữ nguyên', 'Giảm'], correct: 2 }],
      })
    ).status,
    200
  )
  const yesQuizId = randomUUID()
  await save({
    id: yesQuizId,
    requestId: randomUUID(),
    expectedVersion: 0,
    approve: true,
    title: 'Kiểm tra nhanh Có/Không',
    seconds: 0,
    questions: [yesQuestion],
  }).then(json)
  const otherBase = '/quiz/sessions/' + other.sid,
    otherReport = () => h(otherBase + '/report').then(json),
    otherControl = async (kind, rest) =>
      h(otherBase + '/commands?role=presenter', {
        requestId: randomUUID(),
        kind,
        controlVersion: (await otherReport()).controlVersion,
        ...rest,
      }),
    otherLearner = (cookie, cmd) =>
      publicCall(otherBase + (cmd ? '/commands?role=guest' : '/mine'), cmd, cookie)
  const otherGuest2 = proof(await publicCall('/join', { code: other.code }))
  const yesRun = (await otherControl('open', { qid: yesQuizId, version: 1 }).then(json)).id
  await otherLearner(otherGuest1, { kind: 'begin', run: yesRun, requestId: randomUUID() }).then(json)
  await otherLearner(otherGuest2, { kind: 'begin', run: yesRun, requestId: randomUUID() }).then(json)
  assert.equal(
    (
      await otherLearner(otherGuest1, {
        kind: 'submit',
        run: yesRun,
        requestId: randomUUID(),
        answers: [{ question: yesQuestion.id, choice: 2 }],
      })
    ).status,
    400
  )
  await otherLearner(otherGuest1, {
    kind: 'submit',
    run: yesRun,
    requestId: randomUUID(),
    answers: [{ question: yesQuestion.id, choice: 1 }],
  }).then(json)
  await otherLearner(otherGuest2, {
    kind: 'submit',
    run: yesRun,
    requestId: randomUUID(),
    answers: [{ question: yesQuestion.id, choice: 0 }],
  }).then(json)
  await otherControl('close', { run: yesRun }).then(json)
  const otherGrant = await h('/sessions/' + other.sid + '/projector-tickets', {}).then(json)
  const { token: otherToken } = await publicCall('/projector/exchange', {
    ticket: new URLSearchParams(new URL(otherGrant.url).hash.slice(1)).get('ticket'),
  }).then(json)
  await otherControl('scene', { mode: 'chart', run: yesRun, question: 0 }).then(json)
  const yesChart = await fetch(env.CLASS_ORIGIN + '/api' + otherBase + '/scene', {
    headers: { Authorization: 'Bearer ' + otherToken },
  }).then(json)
  assert.equal(yesChart.kind, 'chart')
  assert.deepEqual(yesChart.options, ['Có', 'Không'])
  assert.deepEqual(yesChart.counts, [1, 1])
  await otherControl('publish', { run: yesRun, on: true }).then(json)
  const yesMine1 = (await otherLearner(otherGuest1).then(json)).rounds.find((r) => r.id === yesRun)
  const yesMine2 = (await otherLearner(otherGuest2).then(json)).rounds.find((r) => r.id === yesRun)
  assert.equal(yesMine1.result.score, 2)
  assert.equal(yesMine1.result.maximum, 2)
  assert.equal(yesMine1.result.answers[0].correct, 1)
  assert.equal(yesMine2.result.score, 0)
  const yesExport = await h('/quiz/export?sid=' + other.sid)
  assert.equal(yesExport.status, 200)
  const yesBook = new ExcelJS.Workbook()
  await yesBook.xlsx.load(await yesExport.arrayBuffer())
  const yesSheet = yesBook.getWorksheet('Theo Quiz')
  assert.equal(yesSheet.getRows(2, yesSheet.actualRowCount - 1).length, 2)
  for (const sh of yesBook.worksheets)
    sh.eachRow((r) => r.eachCell((c) => assert.notEqual(c.type, ExcelJS.ValueType.Formula)))
  await h('/sessions/' + other.sid + '/commands', {
    kind: 'session.end',
    expectedControlVersion: (await otherReport()).controlVersion,
    requestId: randomUUID(),
    data: {},
  }).then(json)
  assert.ok(
    [401, 403, 404].includes((await publicCall(base + '/report', undefined, student)).status)
  )
  assert.ok(
    [401, 403, 404].includes(
      (await publicCall('/quiz/export?sid=' + sid, undefined, student)).status
    )
  )
  await h('/sessions/' + sid + '/commands', {
    kind: 'session.end',
    expectedControlVersion: (await report()).controlVersion,
    requestId: randomUUID(),
    data: {},
  }).then(json)
  assert.equal((await g(student, submit)).status, 410)
  const historical = await report()
  assert.equal(historical.session.status, 'Ended')
  assert.ok(historical.session.ended)
  assert.equal(historical.rows.find((p) => p.code === '00120').bonus, 5)
  // Deliberate, isolated mutations verify that session identity and the sealed edition drive history.
  const db = new pg.Client({ connectionString: env.DATABASE_URL })
  await db.connect()
  try {
    await db.query("UPDATE class_members SET name='Tên mới' WHERE class_id=$1", [group.id])
  } finally {
    await db.end()
  }
  assert.equal((await report()).rows.find((p) => p.code === '00120').name, 'Ánh Mẫu')
  assert.equal((await mine(student)).result.maximum, 3)
  const deck = await h('/presentations', {
    requestId: randomUUID(),
    title: 'Kiểm tra nguồn Quiz',
  }).then(json)
  const editor = '/presentations/' + deck.id,
    working = '/quiz/library/' + deck.rid
  let doc = await h(editor + '/editor').then(json)
  const source = doc.slides[0].slideId,
    questionDraft = { ...question, sources: [source] }
  const draft = {
    ...def,
    id: randomUUID(),
    approve: true,
    sourceVersion: doc.editVersion,
    questions: [questionDraft],
  }
  await h(working, draft).then(json)
  const firstSourceVersion = doc.editVersion
  doc.slides[0].visual.objects[0].text = 'Nội dung nguồn đã đổi'
  doc = await h(editor + '/save', {
    rid: doc.rid,
    editVersion: doc.editVersion,
    document: doc,
  }).then(json)
  const updatedLibrary = await h(working).then(json)
  assert.equal(updatedLibrary.definitions[0].approved, false)
  assert.ok(updatedLibrary.slides[0].text.includes('Nội dung nguồn đã đổi'))
  const update = { ...draft, requestId: randomUUID(), expectedVersion: 1 }
  assert.equal((await h(working, { ...update, sourceVersion: firstSourceVersion })).status, 409)
  await h(working, { ...update, sourceVersion: doc.editVersion }).then(json)
  doc = await h(editor + '/seal', { rid: doc.rid, editVersion: doc.editVersion }).then(json)
  const fork = await h(editor + '/working', { rid: doc.rid }).then(json)
  const copied = (await h('/quiz/library/' + fork.rid).then(json)).definitions[0]
  assert.equal(copied.approved, false)
  assert.notEqual(copied.id, draft.id)
  assert.deepEqual(copied.questions, [questionDraft])
  assert.equal((await h(working).then(json)).definitions[0].approved, true)
  for (const query of ['sid=' + sid, 'sid=' + sid + '&run=' + run, 'classId=' + group.id]) {
    const res = await h('/quiz/export?' + query)
    assert.equal(res.status, 200)
    const book = new ExcelJS.Workbook()
    await book.xlsx.load(await res.arrayBuffer())
    const ws = book.getWorksheet('Theo Quiz')
    assert.ok(ws.getRows(2,ws.actualRowCount-1).some(r=>r.getCell(6).value==='Guest 1'))
    const row = ws.getRows(2, ws.actualRowCount - 1).find((r) => r.getCell(5).value === '00120')
    assert.equal(row.getCell(3).type, ExcelJS.ValueType.String)
    assert.equal(row.getCell(5).type, ExcelJS.ValueType.String)
    assert.equal(row.getCell(11).value, 3)
    assert.ok(book.getWorksheet('Điểm thưởng'))
    for (const sh of book.worksheets)
      sh.eachRow((r) => r.eachCell((c) => assert.notEqual(c.type, ExcelJS.ValueType.Formula)))
  }
}
