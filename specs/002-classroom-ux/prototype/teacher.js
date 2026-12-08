import { icon } from './icons.js'
import { escape } from './model.js'
import { brand, avatar } from './views.js'
import {
  workspace,
  updateWorkspace,
  makeDeck,
  saveDeck,
  startSession,
  uid,
  copy,
  route,
  dateLabel,
  badge,
  cover,
  renderSlide,
  deviceNotice
} from './product-data.js'
import { reportPanel, modelsFor } from './reports.js'
import {
  editorPage,
  editorAction,
  editorEvent,
  initEditor
} from './studio-editor.js'
import { flowPage, flowAction, flowEvent } from './studio-flows.js'
const root = document.querySelector('#app'),
  dialog = document.querySelector('#dialog'),
  note = document.querySelector('#toast'),
  params = new URLSearchParams(location.search)
const view = params.get('view') || 'dashboard'
const ctx = {
  params,
  search: '',
  order: 'recent',
  filter: params.get('state') || '',
  group: params.get('class') || '',
  session: params.get('session') || '',
  mode: params.get('mode') || 'quiz',
  round: 0,
  top: 3,
  question: 0
}
const navItems = [
  ['dashboard', 'book', 'Bài giảng'],
  ['classes', 'people', 'Lớp học'],
  ['results', 'chart', 'Kết quả'],
  ['sessions', 'clock', 'Lịch sử']
]
const button = (action, label, glyph = '', cls = 'btn', id = '') =>
  `<button type="button" class="${cls}" data-cmd="${action}" ${id ? `data-id="${escape(id)}"` : ''}>${glyph ? icon(glyph) : ''}${label}</button>`
const link = (view, label, glyph = '', fields = {}, cls = 'btn') =>
  `<a class="${cls}" href="${route(view, fields)}">${glyph ? icon(glyph) : ''}${label}</a>`
function notify(message) {
  note.textContent = message
  clearTimeout(notify.timer)
  notify.timer = setTimeout(() => (note.textContent = ''), 2700)
}
function modal(title, html, submit, wide = false) {
  if (dialog.open) dialog.close()
  dialog.className = wide ? 'product-dialog wide-dialog' : 'product-dialog'
  dialog.innerHTML = `<div class="row-between"><h2 id="dialog-title">${title}</h2><button class="iconbtn" type="button" aria-label="Đóng" data-dismiss>${icon('close')}</button></div>${html}`
  dialog.querySelector('[data-dismiss]').onclick = () => dialog.close()
  dialog
    .querySelectorAll('[data-dismiss-extra]')
    .forEach((b) => (b.onclick = () => dialog.close()))
  const form = dialog.querySelector('form')
  if (form)
    form.onsubmit = (e) => {
      e.preventDefault()
      submit?.(new FormData(form), form)
    }
  dialog.showModal()
}
function go(target) {
  location.assign(target)
}
function sidebar(active) {
  return `<aside class="teacher-nav"><a class="home-link" href="?view=dashboard">${brand()}</a><small>KHÔNG GIAN GIẢNG VIÊN</small><nav>${navItems.map(([key, i, label]) => `<a href="${route(key)}" ${key === active ? 'aria-current="page"' : ''}>${icon(i)}${label}</a>`).join('')}</nav><div class="teacher-profile">${avatar()}<div><b>Minh Anh</b><span>Giảng viên</span></div></div></aside>`
}
const selectedView = () =>
  ({
    roster: 'classes',
    excel: 'classes',
    ai: 'dashboard',
    pptx: 'dashboard',
    editor: 'dashboard'
  })[view] || view
function heading(title, kicker, actions = '') {
  return `<div class="product-heading"><div><div class="section-cap">${kicker}</div><h1>${escape(title)}</h1></div><div class="p-actions">${actions}</div></div>`
}
function statePanel(title, body, action = '') {
  return `<div class="p-state" role="status">${icon('layers')}<h2>${title}</h2><p>${body}</p>${action}</div>`
}
function library() {
  const d = workspace(),
    total = d.decks.length,
    filtered = d.decks
      .filter((v) =>
        v.title
          .toLocaleLowerCase('vi')
          .includes(ctx.search.toLocaleLowerCase('vi'))
      )
      .sort((a, b) =>
        ctx.order === 'name'
          ? a.title.localeCompare(b.title, 'vi')
          : b.updated.localeCompare(a.updated)
      )
  const actions =
    link('pptx', 'Import PowerPoint', 'layers') +
    link('ai', 'Tạo bằng AI', 'spark') +
    button('create', 'Tạo bài giảng', 'plus', 'btn primary')
  let content
  if (ctx.filter === 'loading')
    content = `<div class="skeleton-grid" role="status" aria-label="Đang tải bài giảng"><i></i><i></i><i></i></div>`
  else if (ctx.filter === 'error')
    content = statePanel(
      'Chưa tải được thư viện',
      'Kiểm tra lại kết nối và tải lại danh sách.',
      button('restore', 'Thử lại', 'radio')
    )
  else if (ctx.filter === 'empty' || !total)
    content = statePanel(
      'Chưa có bài giảng',
      'Tạo bài đầu tiên để chuẩn bị nội dung cho lớp.',
      button('create', 'Tạo bài giảng', 'plus', 'btn primary')
    )
  else if (!filtered.length)
    content = statePanel(
      'Không tìm thấy bài giảng',
      'Thử một tên khác hoặc xóa từ khóa.',
      button('clear', 'Xóa tìm kiếm')
    )
  else
    content = `<div class="deck-grid">${filtered.map((deck) => `<article class="deck-card"><a class="deck-cover theme-${deck.theme}" href="${route('editor', { deck: deck.id })}" aria-label="Mở ${escape(deck.title)}">${cover(deck.theme)}<small>${escape(deck.subject)}</small><strong>${escape(deck.title)}</strong></a><div class="deck-info"><div class="row-between">${badge(deck.status)}${button('more', '•••', '', 'more', deck.id)}</div><h3>${escape(deck.title)}</h3><p>${deck.slides.length} slide <i>·</i> ${dateLabel(deck.updated)}</p><div class="card-foot">${link('editor', deck.status === 'Working' ? 'Chỉnh sửa' : 'Mở Editor', 'notes', { deck: deck.id }, 'textbtn')}${button('peek', 'Xem trước', 'eye', 'textbtn', deck.id)}${button('launch', 'Mở phiên', 'slides', 'textbtn', deck.id)}</div></div></article>`).join('')}</div>`
  return (
    heading('Bài giảng của tôi', 'Thư viện giảng dạy', actions) +
    `<div class="library-tools"><strong>${ctx.filter === 'empty' ? 0 : total} bài giảng</strong><div><label class="search-box">${icon('search')}<input id="deck-search" type="search" placeholder="Tìm bài giảng" value="${escape(ctx.search)}"></label><select id="deck-order" aria-label="Sắp xếp"><option value="recent">Mới cập nhật</option><option value="name" ${ctx.order === 'name' ? 'selected' : ''}>Theo tên</option></select></div></div>${content}`
  )
}
function classes() {
  const d = workspace()
  return (
    heading(
      'Lớp học',
      'Quản lý giảng dạy',
      button('new-class', 'Tạo lớp', 'plus', 'btn primary')
    ) +
    `<div class="class-grid">${d.classes.map((g, i) => `<article class="class-card"><div class="class-symbol hue-${i % 3}">${icon('people')}</div><h2>${escape(g.name)}</h2><p>${g.students.length} sinh viên · ${d.sessions.filter((x) => x.classId === g.id).length} buổi học</p><footer>${link('roster', 'Danh sách lớp', 'people', { class: g.id })}${link('excel', 'Import Excel', 'layers', { class: g.id }, 'textbtn')}</footer></article>`).join('')}</div>`
  )
}
function rosterPage() {
  const d = workspace(),
    g = d.classes.find((x) => x.id === ctx.group) || d.classes[0]
  return (
    heading(
      g.name,
      'Lớp học / Danh sách sinh viên',
      link('classes', 'Lớp học', 'back') +
        button('rename-class', 'Đổi tên', 'notes', 'btn', g.id) +
        link('excel', 'Import Excel', 'layers', { class: g.id }, 'btn primary')
    ) +
    `<section class="report-block"><h2>${g.students.length} sinh viên</h2>${g.students.length ? `<table class="p-table"><thead><tr><th>MSSV</th><th>Họ tên</th><th>Lớp</th><th>Email</th><th>Ghi chú</th></tr></thead><tbody>${g.students.map((s) => `<tr><td>${escape(s.code)}</td><td>${escape(s.name)}</td><td>${escape(s.group || g.name)}</td><td>${escape(s.email || '—')}</td><td>${escape(s.note || '—')}</td></tr>`).join('')}</tbody></table>` : statePanel('Lớp chưa có sinh viên', 'Dùng Import Excel để xem trước và bổ sung danh sách.')}</section>`
  )
}
function historyPage() {
  const d = workspace()
  return (
    heading('Lịch sử phiên', 'Nhật ký giảng dạy') +
    `<div class="report-block"><table class="p-table"><thead><tr>${['Bài giảng', 'Lớp', 'Ngày', 'Người tham gia', 'Quiz', 'Trạng thái', ''].map((x) => `<th>${x}</th>`).join('')}</tr></thead><tbody>${d.sessions.map((s) => `<tr><td><b>${escape(s.title)}</b></td><td>${escape(s.className || 'Phòng mở')}</td><td>${dateLabel(s.date)}</td><td>${s.people}</td><td>${s.rounds}</td><td>${s.ended ? 'Đã kết thúc' : 'Đang diễn ra'}</td><td>${link('results', 'Xem chi tiết', 'arrow', { session: s.id }, 'textbtn')}</td></tr>`).join('')}</tbody></table></div>`
  )
}
function reportPage() {
  const d = workspace(),
    group = d.classes.find((x) => x.id === ctx.group),
    sessions = d.sessions.filter((x) => !group || x.classId === group.id),
    session = sessions.find((x) => x.id === ctx.session) || sessions[0]
  if (session) ctx.session = session.id
  const rounds = session ? modelsFor(session) : []
  return (
    heading(
      'Kết quả học tập',
      'Thống kê giảng viên',
      button('export', 'Export Excel', 'layers')
    ) +
    `<div class="report-filters"><label>Lớp học<select data-report="group"><option value="">Tất cả lớp</option>${d.classes.map((x) => `<option value="${x.id}" ${ctx.group === x.id ? 'selected' : ''}>${escape(x.name)}</option>`).join('')}</select></label><label>Buổi học<select data-report="session">${sessions.map((x) => `<option value="${x.id}" ${x.id === session?.id ? 'selected' : ''}>${escape(x.title)} · ${dateLabel(x.date)}</option>`).join('')}</select></label>${ctx.mode !== 'all' && rounds.length ? `<label>Quiz<select data-report="round">${rounds.map((_, i) => `<option value="${i}" ${ctx.round === i ? 'selected' : ''}>Quiz ${i + 1}</option>`).join('')}</select></label>` : ''}</div><div class="p-tabs">${button('report-quiz', 'Theo Quiz', '', 'tab ' + (ctx.mode === 'quiz' ? 'active' : ''))}${button('report-all', 'Tổng hợp cả buổi', '', 'tab ' + (ctx.mode === 'all' ? 'active' : ''))}</div>${reportPanel(rounds, session?.students || [], ctx.mode, ctx.round, ctx.top, ctx.question, session?.bonuses)}`
  )
}
function openPreview(deck, index = 0) {
  modal(
    'Xem trước',
    `<div class="preview-slide">${renderSlide(deck, index)}</div><div class="row-between"><button class="btn" data-preview-prev ${index ? '' : 'disabled'}>‹ Trước</button><span>${index + 1} / ${deck.slides.length}</span><button class="btn" data-preview-next ${index + 1 === deck.slides.length ? 'disabled' : ''}>Tiếp ›</button></div>`,
    null,
    true
  )
  dialog.querySelector('[data-preview-prev]').onclick = () =>
    openPreview(deck, index - 1)
  dialog.querySelector('[data-preview-next]').onclick = () =>
    openPreview(deck, index + 1)
}
function launch(deck) {
  if (deck.status !== 'Sealed') {
    modal(
      'Bài giảng đang soạn',
      `<p>Lưu và niêm phong phiên bản này để mở phiên.</p>${link('editor', 'Mở Editor', 'notes', { deck: deck.id }, 'btn primary')}`
    )
    return
  }
  const groups = workspace().classes
  modal(
    'Mở phiên bài giảng',
    `<p>${escape(deck.title)} · v${deck.version} Sealed</p><form class="p-form"><label>Gắn lớp<select name="group"><option value="">Phòng mở</option>${groups.map((g) => `<option value="${g.id}">${escape(g.name)}</option>`).join('')}</select></label><label class="check-line"><input type="checkbox" name="guests" checked> Cho phép Guest không có MSSV</label><button class="btn primary">Mở Presenter</button></form>`,
    (form) => {
      const id = startSession(
        deck,
        groups.find((g) => g.id === form.get('group')),
        form.has('guests')
      )
      go(route('presenter', { session: id }))
    }
  )
}
const api = {
  render,
  notify,
  modal,
  go,
  openPreview,
  launch,
  button,
  link,
  heading
}
function render() {
  if (matchMedia('(max-width:900px)').matches) {
    root.innerHTML = deviceNotice()
    return
  }
  if (view === 'editor') {
    root.innerHTML = editorPage(api)
    return
  }
  const content = (
    {
      dashboard: library,
      classes,
      roster: rosterPage,
      sessions: historyPage,
      results: reportPage
    }[view] || (() => flowPage(view, api))
  )()
  root.innerHTML = `<div class="teacher-shell">${sidebar(selectedView())}<main class="teacher-main"><div class="teacher-trail">${icon('grid')} Studio giảng dạy <span> / </span> ${navItems.find((x) => x[0] === selectedView())?.[2] || ''}</div>${content}</main></div>`
}
function action(cmd, id, el) {
  const data = workspace(),
    deck = data.decks.find((d) => d.id === id)
  if (view === 'editor' && editorAction(cmd, id, api)) return
  if (['ai', 'pptx', 'excel'].includes(view) && flowAction(cmd, id, api)) return
  if (cmd === 'create')
    modal(
      'Tạo bài giảng',
      `<form class="p-form"><label>Tên bài giảng<input name="title" required maxlength="90" placeholder="Nhập tên bài giảng" autofocus></label><button class="btn primary">Tạo bản Working</button></form>`,
      (f) => {
        const name = f.get('title').trim()
        if (!name) return
        const d = makeDeck(name, 1)
        saveDeck(d)
        go(route('editor', { deck: d.id }))
      }
    )
  if (cmd === 'peek') openPreview(deck)
  if (cmd === 'launch') launch(deck)
  if (cmd === 'more')
    (modal(
      escape(deck.title),
      `<p>${escape(deck.subject)} · Phiên bản ${deck.version} · ${deck.slides.length} slide</p><button class="btn" id="duplicate-deck">${icon('copy')} Nhân bản bài giảng</button>`
    ),
      (dialog.querySelector('#duplicate-deck').onclick = () => {
        const d = {
          ...copy(deck),
          id: uid(),
          title: deck.title + ' (bản sao)',
          version: 1,
          status: 'Working'
        }
        delete d.sourceId
        saveDeck(d)
        dialog.close()
        render()
      }))
  if (cmd === 'new-class' || cmd === 'rename-class') {
    const g = data.classes.find((x) => x.id === id)
    modal(
      g ? 'Đổi tên lớp' : 'Tạo lớp học',
      `<form class="p-form"><label>Tên lớp<input name="name" required maxlength="70" value="${escape(g?.name || '')}" autofocus></label><button class="btn primary">Lưu lớp</button></form>`,
      (f) => {
        const name = f.get('name').trim()
        if (!name) return
        const cid = g?.id || uid()
        updateWorkspace((d) => {
          if (g) d.classes.find((x) => x.id === cid).name = name
          else d.classes.push({ id: cid, name, students: [] })
        })
        go(route('roster', { class: cid }))
      }
    )
  }
  if (cmd === 'restore' || cmd === 'clear') {
    ctx.filter = ''
    ctx.search = ''
    render()
  }
  if (cmd === 'report-all' || cmd === 'report-quiz') {
    ctx.mode = cmd.slice(7)
    render()
  }
  if (cmd === 'export')
    modal(
      'Export Excel',
      `<p>Bản mô phỏng tệp kết quả cho buổi đã chọn.</p><ul><li>Điểm từng Quiz và thời gian hợp lệ</li><li>Tổng điểm Quiz và cột điểm thưởng riêng</li></ul><button class="btn primary" data-dismiss-extra>Đóng bản xem trước</button>`
    )
}
root.addEventListener('click', (e) => {
  const el = e.target.closest('[data-cmd]')
  if (el && !el.disabled) action(el.dataset.cmd, el.dataset.id, el)
})
root.addEventListener('input', (e) => {
  if (e.target.id === 'deck-search') {
    ctx.search = e.target.value
    render()
    document.querySelector('#deck-search').focus()
  }
  if (view === 'editor') editorEvent(e, api)
  if (['ai', 'pptx', 'excel'].includes(view)) flowEvent(e, api)
})
root.addEventListener('change', (e) => {
  if (e.target.id === 'deck-order') {
    ctx.order = e.target.value
    render()
  } else if (e.target.dataset.report) {
    const k = e.target.dataset.report
    ctx[k] = ['round', 'question', 'top'].includes(k)
      ? Number(e.target.value)
      : e.target.value
    if (k === 'group' || k === 'session') ctx.round = 0
    render()
  } else if (view === 'editor') editorEvent(e, api)
  else flowEvent(e, api)
})
for (const evt of [
  'dragstart',
  'dragover',
  'drop',
  'pointerdown',
  'dblclick',
  'submit'
])
  root.addEventListener(evt, (e) => {
    if (view === 'editor') editorEvent(e, api)
    else if (['ai', 'pptx', 'excel'].includes(view)) flowEvent(e, api)
  })
if (view === 'editor') initEditor(api)
matchMedia('(max-width:900px)').addEventListener('change', render)
render()
