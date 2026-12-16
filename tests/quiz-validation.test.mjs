import test from 'node:test'
import assert from 'node:assert/strict'

process.env.TEACHER_ORIGIN ??= 'http://teacher.test'
process.env.CLASS_ORIGIN ??= 'http://class.test'
const { integer, parseQuizQuestion, shortText, validateQuiz } = await import('../apps/api/dist/quiz-library.js')
const { parseQuizCommand } = await import('../apps/api/dist/quiz-live.js')

const id = '00000000-0000-0000-0000-00000000000a'
const other = '00000000-0000-0000-0000-00000000000b'
const requestId = '00000000-0000-0000-0000-00000000000c'
const question = { id, stem: 'Câu hỏi', options: ['Ánh sáng', 'Bóng tối'], correct: 0, explanation: 'Giải thích', points: 1, sources: ['slide-a'] }

test('shortText chuẩn hóa NFC, giữ khoảng trắng cho phép và chặn C0', () => {
  assert.equal(shortText('  A\u0301\tB\nC\rD  ', 7), 'Á\tB\nC\rD')
  for (let code = 0; code < 32; code++) {
    if ([9, 10, 13].includes(code)) continue
    const control = String.fromCharCode(code)
    assert.throws(() => shortText(`${control}A`, 5), /INVALID_QUIZ/)
  }
  for (const input of [null, 42, [], 'abcd'])
    assert.throws(() => shortText(input, 3), /INVALID_QUIZ/)
})

test('integer chỉ nhận số nguyên an toàn trong khoảng đã cho', () => {
  for (const value of [1, 1000]) assert.equal(integer(value, 1, 1000), value)
  for (const value of [0, 1001, 1.5, NaN, Infinity, '1', Number.MAX_SAFE_INTEGER + 1])
    assert.throws(() => integer(value, 1, 1000), /INVALID_QUIZ/)
})

test('validateQuiz yêu cầu lựa chọn khác nhau, nguồn, giải thích, đáp án và điểm hợp lệ', () => {
  validateQuiz([question], 'Quiz')
  validateQuiz([{ ...question, options: ['A', 'B', 'C', 'D'], correct: 3, points: 1000 }], 'Quiz')
  for (const changes of [{ options: ['A'] }, { options: ['A', 'B', 'C', 'D', 'E'] },
    { options: ['Ánh sáng', 'ÁNH SÁNG'] }, { options: ['A', ''] }, { stem: '' }, { sources: [] },
    { explanation: '' }, { correct: null }, { correct: -1 }, { correct: 2 },
    { points: 0 }, { points: 1001 }, { points: 1.5 }, { points: NaN }, { points: Infinity }])
    assert.throws(() => validateQuiz([{ ...question, ...changes }], 'Quiz'), /QUIZ_INCOMPLETE/)
  assert.throws(() => validateQuiz([], 'Quiz'), /QUIZ_INCOMPLETE/)
  assert.throws(() => validateQuiz([question], ''), /QUIZ_INCOMPLETE/)
})

test('parseQuizQuestion chuẩn hóa nội dung và sắp xếp nguồn duy nhất', () => {
  const input = { ...question, stem: '  Ca\u0302u hỏi  ', correct: null, points: undefined, sources: ['slide-z', 'slide-a', 'slide-z'] }
  assert.deepEqual(parseQuizQuestion(input), { ...question, correct: null, sources: ['slide-a', 'slide-z'] })
  for (const value of [null, 42, Object.assign([], question), { ...question, points: 0 }, { ...question, options: ['A'] }])
    assert.throws(() => parseQuizQuestion(value), /INVALID_QUIZ/)
  assert.throws(() => parseQuizQuestion({ ...question, sources: ['invalid slide'] }), /INVALID_SLIDE/)
  assert.throws(() => parseQuizQuestion({ ...question, id: 'invalid' }), /INVALID_ID/)
})

test('parseQuizCommand chuẩn hóa đủ bảy loại lệnh', () => {
  const run = id.toUpperCase()
  const answers = [{ question: other, choice: 1 }]
  const cases = [
    [{ kind: 'open', qid: run, version: 2, controlVersion: 3 }, { qid: id, version: 2, controlVersion: 3 }],
    [{ kind: 'close', run, controlVersion: 3 }, { run: id, controlVersion: 3 }],
    [{ kind: 'publish', run, on: false, controlVersion: 3 }, { run: id, on: false, controlVersion: 3 }],
    [{ kind: 'scene', run, mode: 'prompt', question: 1, top: 5, controlVersion: 3 },
      { run: id, mode: 'prompt', question: 1, top: 5, controlVersion: 3 }],
    [{ kind: 'award', participant: run, points: 1000 }, { participant: id, points: 1000 }],
    [{ kind: 'begin', run }, { run: id }],
    [{ kind: 'submit', run, answers }, { run: id, answers }],
  ]
  for (const [input, expected] of cases)
    assert.deepEqual(parseQuizCommand({ ...input, requestId }), { key: requestId, cmd: { kind: input.kind, ...expected } })
  for (const mode of ['slide', 'qr']) {
    for (const suppliedRun of [undefined, null, run]) {
      const input = { kind: 'scene', mode, controlVersion: 1, requestId }
      if (suppliedRun !== undefined) input.run = suppliedRun
      assert.deepEqual(parseQuizCommand(input).cmd, { kind: 'scene', mode, run: null, question: 0, top: 3, controlVersion: 1 })
    }
    assert.throws(() => parseQuizCommand({ kind: 'scene', mode, run: 'junk', controlVersion: 1, requestId }), /INVALID_ID/)
  }
})

test('parseQuizCommand tạo cùng dữ liệu băm khi thứ tự câu trả lời thay đổi', () => {
  const command = { kind: 'submit', requestId, run: id }
  const first = { question: id, choice: 0 }
  const second = { question: other, choice: 3 }
  const a = parseQuizCommand({ ...command, answers: [{ ...second, question: other.toUpperCase() }, first] })
  const b = parseQuizCommand({ ...command, answers: [first, second] })
  assert.deepEqual(a.cmd.answers, [first, second])
  assert.equal(JSON.stringify(a.cmd), JSON.stringify(b.cmd))
  for (const answers of [[], [first, { ...first, question: id.toUpperCase() }],
    [{ ...first, extra: true }], [Object.assign([], first)], [null], [42], [{ ...first, choice: 4 }]])
    assert.throws(() => parseQuizCommand({ ...command, answers }), /INVALID_QUIZ/)
  assert.throws(() => parseQuizCommand({ ...command, answers: [{ ...first, question: 'junk' }] }), /INVALID_ID/)
})

test('parseQuizCommand từ chối trường lạ, payload sai kiểu và UUID sai', () => {
  const begin = { kind: 'begin', requestId, run: id }
  for (const input of [null, 42, Object.assign([], begin), { ...begin, extra: true }, { ...begin, kind: 'toString' }])
    assert.throws(() => parseQuizCommand(input), /INVALID_QUIZ/)
  assert.throws(() => parseQuizCommand({ ...begin, requestId: 'junk' }), /INVALID_ID/)
  assert.throws(() => parseQuizCommand({ ...begin, run: 'junk' }), /INVALID_ID/)
})
