import { icon } from './icons.js'
import { renderSlide } from './product-data.js'
import {
  pad,
  escape,
  slideData,
  room,
  count,
  quizQuestions,
  receipt,
  exampleReceipt
} from './model.js'
const glyph = (name) => icon(name)
const act = (a, label, ic, kind = 'btn', extra = '') =>
  `<button type="button" class="${kind}" data-action="${a}" ${extra}>${ic ? glyph(ic) : ''}<span>${label}</span></button>`
const tiny = (a, label, ic, extra = '') =>
  `<button type="button" class="iconbtn" data-action="${a}" aria-label="${label}" title="${label}" ${extra}>${glyph(ic)}</button>`
const mark = () =>
  `<span class="mark" aria-hidden="true">${glyph('room')}</span>`
const brand = () => `<span class="brand">${mark()} Orbit</span>`
const avatar = (letters = 'MA', color = 'mint') =>
  `<span class="avatar ${color}" aria-hidden="true">${letters}</span>`
const titleOf = (n) =>
  escape(
    room().deckSnapshot?.slides[n - 1]?.title ??
      slideData[n]?.slice(0, 2).join(' ') ??
      ''
  )
function header(teacher = false) {
  return /* HTML */ `<header class="room-header">
    <div class="head-inner">
      <div class="room-id">
        ${mark()}<strong>Phòng #${escape(room().code || '1024')}</strong>
      </div>
      <i class="head-line"></i
      ><span class="people" title="Người học đang tham gia"
        >${glyph('people')}<b data-count>${count()}</b> người</span
      >${teacher ? '<span class="host-status"><i></i>Đang diễn ra</span>' : ''}${act(
        teacher ? 'end' : 'leave',
        teacher ? 'Kết thúc phiên' : 'Thoát phòng',
        'exit',
        'btn leave'
      )}
    </div>
  </header>`
}
function slide(n, mini = false) {
  const deck = room().deckSnapshot
  if (deck?.slides[n - 1]) return renderSlide(deck, n - 1)
  const d = slideData[n]
  return /* HTML */ `<article
    class="slide-art slide-${n}${mini ? ' mini' : ''}"
    aria-label="Slide ${pad(n)} · ${titleOf(n)}"
  >
    <div class="starfield" aria-hidden="true"></div>
    <div class="orbit-path" aria-hidden="true"></div>
    <img class="planet" src="assets/saturn.webp" alt="" draggable="false" />
    <div class="slide-text">
      <div class="slide-kicker"><i></i> THIÊN VĂN HỌC</div>
      <h2>${d[0]}<br /><em>${d[1]}</em></h2>
      <p>${d[2]}</p>
    </div>
    <div class="slide-foot"><span>HỆ MẶT TRỜI</span><span>${pad(n)}</span></div>
  </article>`
}
function personalAnswer(q, answers, i, questions = quizQuestions) {
  if (!answers) return '<p class="empty">Bạn chưa nộp bài trong lượt này.</p>'
  const own = answers[i]
  const correct = answers.filter((a, j) => a === questions[j].correct).length
  return `<section class="read-only"><small>Điểm cá nhân · ${correct * 10}/${questions.length * 10}</small><h3>${escape(q.title)}</h3><p>Bạn đã chọn <b>${Number.isInteger(own) ? 'ABCD'[own] + ' · ' + escape(q.options[own]) : 'Chưa trả lời'}</b></p><p>Đáp án đúng <b>${'ABCD'[q.correct]} · ${escape(q.options[q.correct])}</b></p><p>${escape(q.why)}</p></section>`
}
function quiz(s, r, { fixture = false } = {}) {
  const state = fixture
      ? s.view === 'quiz-results'
        ? 'published'
        : 'open'
      : r.quiz,
    canSee = fixture ? s.view === 'quiz-results' : r.guestResults,
    submitted = fixture ? exampleReceipt() : receipt()
  let content
  if (state === 'published' && canSee)
    content =
      `<div class="result-head"><b>Câu ${s.qIndex + 1} / ${quizQuestions.length}</b><div>${tiny('question-prev', 'Câu trước', 'left', s.qIndex === 0 ? 'disabled' : '')}${tiny('question-next', 'Câu sau', 'right', s.qIndex === quizQuestions.length - 1 ? 'disabled' : '')}</div></div>` +
      personalAnswer(
        quizQuestions[s.qIndex],
        submitted || (fixture ? [2, 2] : null),
        s.qIndex
      )
  else if (state === 'idle')
    content = `<div class="empty large">${glyph('quiz')}<h3>Chưa có quiz đang mở</h3><p>Bạn có thể tiếp tục xem slide.</p></div>`
  else if (state !== 'open' || submitted)
    content = `<div class="empty large">${glyph('check')}<h3>${submitted ? 'Đã nhận bài của bạn' : 'Quiz đã đóng'}</h3><p>${state === 'open' ? 'Đã nộp · Bài làm được lưu cho phiên này.' : 'Đã đóng · Chờ công bố kết quả cho học viên.'}</p></div>`
  else {
    const i = s.qIndex,
      q = quizQuestions[i]
    content = `<div class="result-head"><strong>Câu ${i + 1} / ${quizQuestions.length}${s.choices.some(Number.isInteger) ? ' · Đang trả lời' : ''}</strong>${tiny('question-prev', 'Câu trước', 'left', i === 0 ? 'disabled' : '')}</div><h3>${q.title}</h3><div class="options">${q.options.map((o, j) => `<button data-action="choose" data-id="${j}" aria-pressed="${s.choices[i] === j}" class="${s.choices[i] === j ? 'chosen' : ''}"><b>${'ABCD'[j]}</b>${o}</button>`).join('')}</div>${i === 0 ? act('question-next', 'Câu tiếp theo', 'right', 'btn primary', s.choices[i] == null ? 'disabled' : '') : act('submit-quiz', 'Nộp bài', 'check', 'btn primary', s.choices.some((a) => a == null) ? 'disabled' : '')}`
  }
  return /* HTML */ `<section
    class="quiz-panel quiz-surface"
    role="region"
    aria-label="Quiz trên vùng trình chiếu"
  >
    <div class="side-title">
      <div class="panel-icon">${glyph('quiz')}</div>
      <h2>${state === 'published' && canSee ? 'Kết quả Quiz' : 'Quiz'}</h2>
      ${tiny('close-quiz', 'Đóng Quiz', 'close')}
    </div>
    <div class="quiz-content">${content}</div>
  </section>`
}
export {
  act,
  tiny,
  mark,
  brand,
  avatar,
  header,
  slide,
  titleOf,
  quiz,
  personalAnswer
}
