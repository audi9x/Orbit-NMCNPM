import {
  escape,
  quizQuestions,
  room,
  participants,
  receiptRows,
  roster
} from './model.js'
import { demoStudents } from './product-data.js'
const marks = ['A', 'B', 'C', 'D']
const percent = (value, total) =>
  total
    ? `${((value * 100) / total).toLocaleString('vi-VN', { maximumFractionDigits: 1 })}%`
    : '0%'
const byRank = (a, b) =>
  b.points - a.points ||
  a.seconds - b.seconds ||
  a.received - b.received ||
  (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
function roundModel(
  students,
  online,
  turn = 0,
  interactive = {},
  fixtureStudents = students,
  fixtureOnline = online
) {
  const active = Math.min(fixtureOnline, fixtureStudents.length)
  const submitted = Math.max(0, active - Math.min(4, active))
  const records = fixtureStudents.slice(0, submitted).map((student, i) => {
    const answers = [
      i < 3 || i % 5 !== 0 ? 1 : i % 4,
      i < 3 || i % 3 === 0 ? 2 : (i + turn) % 4
    ]
    return {
      student,
      answers,
      seconds: i < 2 ? 35 : i === 2 ? 42 : 46 + ((i * 7 + turn * 3) % 61),
      received: 100000 + (i < 2 ? 0 : i * 100) + turn * 1000
    }
  })
  const started = new Set(
    fixtureStudents.slice(0, Math.min(active, submitted + 2)).map((x) => x.code)
  )
  for (const row of Object.values(interactive)) {
    if (!row.student) continue
    started.add(row.student.code)
    const at = records.findIndex((e) => e.student.code === row.student.code)
    if (at >= 0) records.splice(at, 1)
    if (Array.isArray(row.answers)) records.push(row)
  }
  const counts = quizQuestions.map(() => [0, 0, 0, 0])
  const rows = records
    .map((x) => {
      const correct = x.answers.reduce((a, b, i) => {
        if (Number.isInteger(b)) counts[i][b]++
        return a + Number(b === quizQuestions[i].correct)
      }, 0)
      return {
        ...x.student,
        id: x.student.code,
        correct,
        points: correct * 10,
        seconds: x.seconds,
        received: x.received
      }
    })
    .sort(byRank)
  const right = rows.reduce((sum, r) => sum + r.correct, 0)
  return {
    eligible: students.length,
    online,
    started: started.size,
    startedIds: [...started],
    submitted: rows.length,
    unsubmitted: Math.max(0, students.length - rows.length),
    counts,
    rows,
    right,
    wrong: rows.length * quizQuestions.length - right
  }
}
function liveModel() {
  const r = room(),
    members = roster(),
    students = [...(r.eligible ?? demoStudents())],
    indexed = {}
  for (const [id, receipt] of Object.entries(receiptRows())) {
    const me = members.find((x) => x.id === id)
    const student = {
      code: me?.code?.toUpperCase() || id,
      name: me?.name || 'Người học mẫu'
    }
    if (!students.some((x) => x.code === student.code)) students.push(student)
    indexed[id] = {
      student,
      answers: receipt.answers,
      seconds: receipt.serverSeconds ?? 0,
      received: receipt.serverReceipt ?? 0
    }
  }
  const online = participants().filter((x) => x.type !== 'host').length
  const codes = new Set(
    members
      .filter((m) => m.owner === 'fixture')
      .map((m) => m.code.toUpperCase())
  )
  const pool = r.classId ? students.filter((x) => codes.has(x.code)) : students
  return roundModel(
    students,
    online,
    0,
    indexed,
    pool,
    members.filter((x) => x.owner === 'fixture').length
  )
}
function modelsFor(session) {
  if (Array.isArray(session.reports)) return session.reports
  return Array.from({ length: session.rounds }, (_, i) =>
    roundModel(session.students || demoStudents(), session.people, i)
  )
}
function aggregate(rounds, students, bonuses = {}) {
  const all = new Map(
    students.map((s) => [
      s.code,
      {
        ...s,
        id: s.code,
        correct: 0,
        points: 0,
        seconds: 0,
        received: 0,
        per: rounds.map(() => null),
        entered: 0,
        bonus: bonuses[s.code] ?? 0
      }
    ])
  )
  rounds.forEach((round, i) => {
    for (const code of round.startedIds || round.rows.map((r) => r.id)) {
      if (all.has(code)) all.get(code).entered++
    }
    for (const r of round.rows) {
      if (!all.has(r.id))
        all.set(r.id, {
          ...r,
          correct: 0,
          points: 0,
          seconds: 0,
          received: 0,
          per: rounds.map(() => null),
          entered: 0,
          bonus: bonuses[r.id] ?? 0
        })
      const v = all.get(r.id)
      v.correct += r.correct
      v.points += r.points
      v.seconds += r.seconds
      v.received = Math.max(v.received, r.received)
      v.per[i] = r.points
    }
  })
  return [...all.values()].sort(
    (a, b) =>
      Number(b.per.some((x) => x !== null)) -
        Number(a.per.some((x) => x !== null)) || byRank(a, b)
  )
}
function charts(report, i, project = false) {
  const q = quizQuestions[i],
    total = report.counts[i].reduce((a, b) => a + b, 0)
  return `<section class="report-chart"><div class="section-cap">Câu ${i + 1} · ${total} lượt trả lời</div><h3>${q.title}</h3>${q.options.map((option, j) => `<div class="answer-row"><span><b>${marks[j]}</b> ${option}</span><strong>${report.counts[i][j]} · ${percent(report.counts[i][j], total)}</strong><i><em style="width:${percent(report.counts[i][j], total).replace(',', '.')}"></em></i></div>`).join('')}${!project ? `<small>Đáp án ${marks[q.correct]} · ${q.why}</small>` : ''}</section>`
}
function leaders(rows, limit = 3, project = false) {
  return `<div class="leader-grid ${project ? 'on-screen' : ''}">${
    rows
      .slice(0, limit)
      .map(
        (r, i) =>
          `<article><span class="rank-medal">#${i + 1}</span><b>${escape(r.name)}</b><small>${r.points} điểm · ${r.seconds}s</small></article>`
      )
      .join('') || '<p>Chưa có bài nộp hợp lệ.</p>'
  }</div>`
}
function reportPanel(
  rounds,
  students,
  mode = 'quiz',
  idx = 0,
  top = 3,
  question = 0,
  bonuses = {}
) {
  if (!rounds.length)
    return `<div class="p-state">Chưa có lượt Quiz trong phiên này.</div>`
  const r = rounds[Math.min(idx, rounds.length - 1)],
    whole = mode === 'all',
    rows = whole ? aggregate(rounds, students, bonuses) : r.rows
  const metrics = [
    ['Đủ điều kiện', r.eligible],
    ['Trong phòng', r.online],
    ['Đã tham gia Quiz', r.started],
    ['Đã nộp', r.submitted],
    ['Chưa nộp', r.unsubmitted],
    ['Hoàn thành', percent(r.submitted, r.eligible)],
    ['Câu đúng', r.right],
    ['Câu sai', r.wrong]
  ]
  return `<div class="report-body">${whole ? '' : `<div class="measure-grid">${metrics.map(([label, value]) => `<div><small>${label}</small><b>${value}</b></div>`).join('')}</div><div class="report-block"><label class="inline-field">Phân bố lựa chọn <select data-report="question">${quizQuestions.map((_, i) => `<option value="${i}" ${question === i ? 'selected' : ''}>Câu ${i + 1}</option>`).join('')}</select></label>${charts(r, question)}</div>`}
 <section class="report-block"><div class="row-between"><h3>Bảng xếp hạng</h3><select aria-label="Số hạng nổi bật" data-report="top">${[3, 5].map((n) => `<option value="${n}" ${top === n ? 'selected' : ''}>Top ${n}</option>`).join('')}</select></div>${leaders(
   rows.filter((x) => !whole || x.per.some((v) => v !== null)),
   top
 )}
 <div class="table-scroll"><table class="p-table"><thead><tr>${(whole ? ['Hạng', 'MSSV', 'Họ tên', 'Quiz tham gia', 'Quiz đã nộp', 'Câu đúng', 'Điểm Quiz', 'Điểm thưởng', ...rounds.map((_, i) => `Quiz ${i + 1}`)] : ['Hạng', 'MSSV', 'Họ tên', 'Câu đúng', 'Điểm', 'Thời gian']).map((x) => `<th>${x}</th>`).join('')}</tr></thead><tbody>${rows.map((x, i) => `<tr><td>${whole && !x.per.some((v) => v !== null) ? '—' : i + 1}</td><td>${escape(x.code)}</td><td>${escape(x.name)}</td>${whole ? `<td>${x.entered}</td><td>${x.per.filter((v) => v !== null).length}</td><td>${x.correct}</td><td>${x.points}</td><td>${x.bonus}</td>${x.per.map((v) => `<td>${v ?? '—'}</td>`).join('')}` : `<td>${x.correct}/${quizQuestions.length}</td><td>${x.points}</td><td>${x.seconds}s</td>`}</tr>`).join('')}</tbody></table></div></section></div>`
}
export {
  byRank,
  roundModel,
  liveModel,
  modelsFor,
  aggregate,
  charts,
  leaders,
  reportPanel
}
