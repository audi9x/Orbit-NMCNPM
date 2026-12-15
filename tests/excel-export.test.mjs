import test from 'node:test'
import assert from 'node:assert/strict'
import ExcelJS from 'exceljs'

process.env.TEACHER_ORIGIN ??= 'http://localhost:4100'
process.env.CLASS_ORIGIN ??= 'http://127.0.0.1:4100'

const { buildQuizWorkbook, safeCell } = await import('../apps/api/dist/quiz-export.js')

const SID_A = '11111111-1111-4111-8111-111111111111'
const SID_B = '22222222-2222-4222-8222-222222222222'
const RUN_1 = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const RUN_2 = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'

const stats = (submitted) => ({
  eligible: 2,
  roster: 2,
  online: null,
  started: submitted,
  submitted,
  unsubmitted: 2 - submitted,
  right: submitted,
  wrong: 0,
})

function row(over) {
  return {
    id: over.participant ?? over.name,
    participant: null,
    name: '',
    code: null,
    rank: null,
    score: 0,
    submitted: 0,
    entered: 0,
    right: 0,
    wrong: 0,
    elapsedMs: null,
    last: null,
    bonus: 0,
    per: [],
    answers: null,
    receipt: null,
    status: 'Chưa nộp',
    ...over,
  }
}

function round(id, title, stem, rows, counts, submitted) {
  return {
    id,
    qid: id,
    title,
    state: 'Published',
    personal: false,
    opened: '2026-03-02T08:05:00.000Z',
    deadline: null,
    closed: '2026-03-02T08:10:00.000Z',
    closer: 'host',
    questions: [
      {
        id: id + '-q1',
        stem,
        options: ['Một', 'Hai', 'Ba', 'Bốn'],
        points: 1000,
        correct: 1,
        explanation: '',
        sources: [],
      },
    ],
    counts,
    stats: stats(submitted),
    rows,
  }
}

const student = row({
  participant: 'p-student',
  name: '-Nguyen Van A',
  code: '0007',
  rank: 1,
  score: 1000,
  submitted: 1,
  entered: 2,
  right: 1,
  elapsedMs: 4500,
  last: Date.parse('2026-03-02T08:06:00.000Z'),
  bonus: 50,
  answers: [1],
  status: 'Đã nộp',
})
const guest = row({ participant: 'p-guest', name: '@Khach', entered: 1 })

const injected = {
  session: {
    sid: SID_A,
    rid: 'r-a',
    title: '+Bai giang 1',
    classId: 'c-a',
    className: '=HYPERLINK("http://x")',
    status: 'Active',
    opened: null,
    ended: null,
    people: 2,
    roundCount: 2,
  },
  controlVersion: 1,
  roster: 30,
  online: null,
  rounds: [
    round(RUN_1, '\t=1+1', '\n=2+2', [student, guest], [[0, 1, 0, 0]], 1),
    round(RUN_2, 'Quiz thu hai', 'Cau hoi thuong', [guest, student], [[0, 0, 0, 0]], 0),
  ],
  rows: [student, guest],
  scene: 'slide',
  bonuses: [{ participant: 'p-student', points: 50, at: '2026-03-02T08:07:00.000Z', by: '=cmd|x' }],
}

const plain = {
  session: {
    sid: SID_B,
    rid: 'r-b',
    title: 'Bai giang 2',
    classId: 'c-a',
    className: 'Lop Cong nghe phan mem',
    status: 'Ended',
    opened: '2026-03-09T08:00:00.000Z',
    ended: '2026-03-09T09:30:00.000Z',
    people: 1,
    roundCount: 0,
  },
  controlVersion: 1,
  roster: 30,
  online: null,
  rounds: [],
  rows: [row({ participant: 'p-b', name: 'Tran Thi B', code: '02212009', rank: 1, entered: 0 })],
  scene: 'slide',
  bonuses: [],
}

async function load(buf) {
  const book = new ExcelJS.Workbook()
  await book.xlsx.load(buf)
  return book
}

const headers = (ws) => ws.getRow(1).values.slice(1)
const body = (ws) => {
  const out = []
  ws.eachRow((r, n) => {
    if (n > 1) out.push(r)
  })
  return out
}

test('safeCell thoát ký tự dẫn đầu công thức', () => {
  for (const v of ['=1+1', '+1', '-1', '@A1', '\t=1', '\r=1', '\n=1'])
    assert.equal(safeCell(v), "'" + v)
  assert.equal(safeCell('Bình thường'), 'Bình thường')
  assert.equal(safeCell('a=1'), 'a=1')
  assert.equal(safeCell(''), '')
  assert.equal(safeCell(null), null)
  assert.equal(safeCell(undefined), undefined)
})

test('Xuất toàn bộ tạo 6 trang tính với tiêu đề, định dạng và dữ liệu đúng', async () => {
  const buf = await buildQuizWorkbook([injected, plain])
  assert.ok(Buffer.isBuffer(buf))
  const book = await load(buf)
  assert.deepEqual(
    book.worksheets.map((w) => w.name),
    ['Buổi học', 'Tổng buổi', 'Theo Quiz', 'Bài làm', 'Phân bố', 'Điểm thưởng']
  )
  for (const ws of book.worksheets) assert.equal(ws.views[0].ySplit, 1, ws.name)

  const sessions = book.getWorksheet('Buổi học')
  assert.deepEqual(headers(sessions), [
    'Lớp',
    'Phiên',
    'Bài giảng',
    'Trạng thái',
    'Bắt đầu',
    'Kết thúc',
    'Sĩ số',
    'Người đã vào',
    'Số Quiz',
  ])
  const [a, b] = body(sessions)
  assert.equal(a.getCell(1).value, '\'=HYPERLINK("http://x")')
  assert.equal(a.getCell(3).value, "'+Bai giang 1")
  assert.equal(a.getCell(4).value, 'Đang diễn ra')
  assert.equal(a.getCell(5).value, null)
  assert.equal(a.getCell(6).value, null)
  assert.equal(a.getCell(7).value, 30)
  assert.equal(b.getCell(4).value, 'Đã kết thúc')
  assert.ok(b.getCell(5).value instanceof Date)
  assert.equal(b.getCell(5).value.toISOString(), '2026-03-09T08:00:00.000Z')
  assert.equal(b.getCell(6).value.toISOString(), '2026-03-09T09:30:00.000Z')

  const totals = book.getWorksheet('Tổng buổi')
  assert.deepEqual(headers(totals), [
    'Lớp',
    'Phiên',
    'Hạng',
    'MSSV',
    'Họ tên',
    'Loại',
    'Quiz tham gia',
    'Quiz đã nộp',
    'Câu đúng',
    'Điểm Quiz',
    'Điểm thưởng',
    'Thời gian (giây)',
  ])
  assert.equal(totals.getColumn(4).numFmt, '@')
  const t = body(totals)
  assert.equal(t.length, 3)
  assert.deepEqual(
    t.map((r) => [r.getCell(4).value, r.getCell(5).value, r.getCell(6).value]),
    [
      ['0007', "'-Nguyen Van A", 'Sinh viên'],
      [null, "'@Khach", 'Guest'],
      ['02212009', 'Tran Thi B', 'Sinh viên'],
    ]
  )
  assert.equal(t[0].getCell(12).value, 4.5)
  assert.equal(t[1].getCell(12).value, null)

  const details = book.getWorksheet('Theo Quiz')
  assert.deepEqual(headers(details), [
    'Lớp',
    'Phiên',
    'Quiz',
    'Hạng',
    'MSSV',
    'Họ tên',
    'Loại',
    'Trạng thái',
    'Câu đúng',
    'Câu sai',
    'Điểm Quiz',
    'Thời gian (giây)',
    'Nhận bài',
  ])
  assert.equal(details.getColumn(5).numFmt, '@')
  const d = body(details)
  assert.equal(d.length, 4)
  assert.deepEqual(
    d.map((r) => r.getCell(3).value),
    ["'\t=1+1", "'\t=1+1", 'Quiz thu hai', 'Quiz thu hai']
  )
  assert.equal(d[0].getCell(5).value, '0007')
  assert.equal(d[0].getCell(7).value, 'Sinh viên')
  assert.equal(d[0].getCell(13).value.toISOString(), '2026-03-02T08:06:00.000Z')
  assert.equal(d[1].getCell(7).value, 'Guest')
  assert.equal(d[1].getCell(9).value, null)

  const answers = book.getWorksheet('Bài làm')
  assert.deepEqual(headers(answers), [
    'Lớp',
    'Phiên',
    'Quiz',
    'MSSV',
    'Họ tên',
    'Câu hỏi',
    'Lựa chọn',
    'Kết quả',
    'Điểm tự động',
  ])
  assert.equal(answers.getColumn(4).numFmt, '@')
  const ans = body(answers)
  assert.equal(ans[0].getCell(6).value, "'\n=2+2")
  assert.equal(ans[0].getCell(7).value, 'B · Hai')
  assert.equal(ans[0].getCell(8).value, 'Đúng')
  assert.equal(ans[0].getCell(9).value, 1000)
  assert.equal(ans[1].getCell(7).value, null)
  assert.equal(ans[1].getCell(8).value, 'Chưa nộp')

  const distribution = book.getWorksheet('Phân bố')
  assert.deepEqual(headers(distribution), [
    'Phiên',
    'Quiz',
    'Câu hỏi',
    'Số bài nộp',
    'Lựa chọn',
    'Số lượt',
    'Tỷ lệ',
  ])
  const dist = body(distribution)
  assert.equal(dist.length, 8)
  for (const r of dist) assert.equal(r.getCell(7).numFmt, '0.0%')
  assert.deepEqual(
    dist.slice(0, 4).map((r) => [r.getCell(5).value, r.getCell(6).value, r.getCell(7).value]),
    [
      ['A · Một', 0, 0],
      ['B · Hai', 1, 1],
      ['C · Ba', 0, 0],
      ['D · Bốn', 0, 0],
    ]
  )
  assert.equal(dist[0].getCell(3).value, "'\n=2+2")

  const bonus = book.getWorksheet('Điểm thưởng')
  assert.deepEqual(headers(bonus), [
    'Lớp',
    'Phiên',
    'MSSV',
    'Họ tên',
    'Điểm thưởng',
    'Thời điểm',
    'Người cấp',
  ])
  assert.equal(bonus.getColumn(3).numFmt, '@')
  const [g] = body(bonus)
  assert.equal(g.getCell(3).value, '0007')
  assert.equal(g.getCell(4).value, "'-Nguyen Van A")
  assert.equal(g.getCell(5).value, 50)
  assert.equal(g.getCell(6).value.toISOString(), '2026-03-02T08:07:00.000Z')
  assert.equal(g.getCell(7).value, "'=cmd|x")
})

test('Xuất theo một vòng Quiz bỏ Tổng buổi và chỉ giữ vòng được chọn', async () => {
  const book = await load(await buildQuizWorkbook([injected], RUN_2))
  assert.deepEqual(
    book.worksheets.map((w) => w.name),
    ['Buổi học', 'Theo Quiz', 'Bài làm', 'Phân bố', 'Điểm thưởng']
  )
  for (const name of ['Theo Quiz', 'Bài làm', 'Phân bố']) {
    const rows = body(book.getWorksheet(name))
    assert.ok(rows.length > 0, name)
    const col = name === 'Phân bố' ? 2 : 3
    for (const r of rows) assert.equal(r.getCell(col).value, 'Quiz thu hai', name)
  }
  assert.equal(body(book.getWorksheet('Theo Quiz')).length, 2)
  assert.equal(body(book.getWorksheet('Phân bố')).length, 4)
  assert.equal(body(book.getWorksheet('Buổi học')).length, 1)
})

test('Không ô nào trở thành công thức và chuỗi nguy hiểm đều được thoát', async () => {
  const book = await load(await buildQuizWorkbook([injected, plain]))
  let cells = 0
  for (const ws of book.worksheets)
    ws.eachRow((r) =>
      r.eachCell((cell) => {
        cells++
        assert.notEqual(cell.type, ExcelJS.ValueType.Formula, ws.name + '!' + cell.address)
        if (typeof cell.value === 'string')
          assert.doesNotMatch(cell.value, /^[=+\-@\t\r\n]/, ws.name + '!' + cell.address)
      })
    )
  assert.ok(cells > 50)
})
