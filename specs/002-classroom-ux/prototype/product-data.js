import { get, put, escape, slideData } from './model.js'
import { icon } from './icons.js'
const workspaceKey = 'product-workspace-v3'
const uid = () =>
  globalThis.crypto?.randomUUID?.() ||
  `ux-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
const copy = (value) => JSON.parse(JSON.stringify(value))
const today = () => new Date().toISOString()
const dateLabel = (value) =>
  new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  }).format(new Date(value))
const subjects = [
  ['solar', 'Khám phá Hệ Mặt Trời', 'Thiên văn học', 'space', 'Sealed', 10],
  ['waves', 'Sóng và sự giao thoa', 'Vật lý', 'waves', 'Working', 6],
  ['geometry', 'Hình học trong tự nhiên', 'Toán học', 'geometry', 'Working', 5],
  ['light', 'Ánh sáng và quang phổ', 'Vật lý', 'spectrum', 'Sealed', 7]
]
const themes = {
  space: ['Thiên văn học', '#16172c', '#dcd4fe'],
  waves: ['Vật lý', '#0c4549', '#a6f1d7'],
  geometry: ['Toán học', '#553664', '#ffdfc1'],
  spectrum: ['Quang học', '#273d66', '#b7dfff']
}
const studentNames = [
  'Nguyễn Minh Anh',
  'Trần Khánh Linh',
  'Lê Gia Huy',
  'Phạm Ngọc Hân',
  'Võ Quỳnh Chi',
  'Đỗ Hoàng Minh',
  'Bùi Hải Yến',
  'Lý Thanh An',
  'Trần Thu Hà',
  'Ngô Nam Phong'
]
function demoStudents(n = 50) {
  return Array.from({ length: n }, (_, i) => ({
    code: `SV${String(i + 1).padStart(3, '0')}`,
    name:
      i < 10
        ? studentNames[i]
        : `${['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Đỗ'][Math.floor(i / 10) - 1]} ${studentNames[i % 10].split(' ').slice(1).join(' ')}`,
    email: '',
    note: ''
  }))
}
function element(type, text = '', index = 0) {
  return {
    id: uid(),
    type,
    slot: 'body',
    text,
    frame: {
      x: 8 + index * 2,
      y: 54 + index * 2,
      w: type === 'paragraph' ? 56 : 26,
      h: type === 'paragraph' ? 22 : 34
    },
    font: 'sans-serif',
    size: 3.4,
    color: '#ffffff',
    align: 'left',
    asset: 'saturn',
    shape: 'circle'
  }
}
function makeSlide(title, bodyText, index = 0) {
  const obj = element('paragraph', bodyText)
  return {
    schemaVersion: 1,
    slideId: uid(),
    layout: index === 0 ? 'title' : 'content',
    title,
    elements: [obj]
  }
}
function makeDeck(title, count = 3, theme = 'space', outline = []) {
  const slides = Array.from({ length: count }, (_, i) =>
    makeSlide(
      outline[i]?.title ??
        (i === 0
          ? title
          : `${['Mục tiêu bài học', 'Quan sát và nhận xét', 'Thảo luận', 'Vận dụng', 'Tổng kết'][(i - 1) % 5]}`),
      outline[i]?.body ||
        [
          'Quan sát hiện tượng và nêu câu hỏi của bạn.',
          'Xác định các đặc điểm và so sánh kết quả.',
          'Thảo luận với lớp, sau đó kiểm tra dự đoán.'
        ][i % 3],
      i
    )
  )
  return {
    id: uid(),
    title,
    theme,
    status: 'Working',
    version: 1,
    updated: today(),
    slides,
    notes: {},
    subject: themes[theme][0]
  }
}
function seedWorkspace() {
  const decks = subjects.map(
    ([id, title, subject, theme, status, count], index) => {
      const outline =
        id === 'solar'
          ? Object.values(slideData).map(([a, b, body]) => ({
              title: `${a} ${b}`,
              body
            }))
          : []
      const d = makeDeck(title, count, theme, outline)
      return {
        ...d,
        id,
        subject,
        status,
        updated: `2026-11-${String(22 - index).padStart(2, '0')}T09:00:00Z`,
        notes: {
          [d.slides[0].slideId]:
            'Mời lớp đưa ra một dự đoán trước khi chuyển slide.'
        }
      }
    }
  )
  const classes = [
    { id: 'k24', name: 'K24 · Khoa học tự nhiên', students: demoStudents(50) },
    { id: 'k25', name: 'K25 · Vật lý đại cương', students: demoStudents(24) }
  ]
  return {
    decks,
    classes,
    sessions: [
      {
        id: 'past-solar',
        title: decks[0].title,
        classId: 'k24',
        className: classes[0].name,
        date: '2026-11-20T02:00:00Z',
        ended: true,
        people: 36,
        rounds: 2,
        bonuses: { SV003: 5, SV007: 3 },
        students: copy(classes[0].students)
      },
      {
        id: 'past-light',
        title: decks[3].title,
        classId: 'k25',
        className: classes[1].name,
        date: '2026-11-18T03:00:00Z',
        ended: true,
        people: 19,
        rounds: 1,
        students: copy(classes[1].students)
      }
    ]
  }
}
function workspace() {
  let data = get(localStorage, workspaceKey, null)
  if (!data) {
    data = seedWorkspace()
    put(localStorage, workspaceKey, data)
  }
  return data
}
function updateWorkspace(fn) {
  const data = workspace()
  fn(data)
  put(localStorage, workspaceKey, data)
  return data
}
function saveDeck(deck) {
  updateWorkspace((data) => {
    const at = data.decks.findIndex((d) => d.id === deck.id)
    const saved = { ...copy(deck), updated: today() }
    if (at < 0) data.decks.unshift(saved)
    else data.decks[at] = saved
  })
}
function putRoom(id, value) {
  put(localStorage, `session-view:${id}`, value)
}
function startSession(deck, group, guests) {
  const id = uid(),
    code = id.replace(/\D/g, '').slice(-5).padStart(4, '1'),
    eligible = copy(group?.students || [])
  const r = {
    instance: id,
    code,
    deckTitle: deck.title,
    deckSnapshot: copy(deck),
    classId: group?.id || '',
    className: group?.name || '',
    eligible,
    allowGuests: guests,
    live: 1,
    published: [1],
    quiz: 'idle',
    guestResults: false,
    overlay: { kind: 'invitation' },
    qr: true,
    ended: false
  }
  putRoom(id, r)
  updateWorkspace((d) =>
    d.sessions.unshift({
      id,
      code,
      title: deck.title,
      classId: r.classId,
      className: r.className,
      date: today(),
      ended: false,
      people: 0,
      rounds: 0,
      students: eligible
    })
  )
  return id
}
function updateSession(id, patch) {
  updateWorkspace((d) => {
    const row = d.sessions.find((e) => e.id === id)
    if (row) Object.assign(row, patch)
  })
}
function route(view, fields = {}) {
  const p = new URLSearchParams({ view })
  for (const [k, v] of Object.entries(fields))
    if (v != null && v !== '') p.set(k, v)
  return `?${p}`
}
function roomRoute(view) {
  const p = new URLSearchParams(location.search)
  p.set('view', view)
  for (const k of ['example', 'state', 'round', 'as', 'panel']) p.delete(k)
  return `?${p}`
}
const badge = (status) =>
  `<span class="p-badge ${status === 'Sealed' ? 'sealed' : 'working'}"><i></i>${escape(status)}</span>`
function cover(theme) {
  return `<span aria-hidden="true" class="cover-art art-${theme}">${theme === 'space' ? '<img src="assets/saturn.webp" alt="">' : '<i></i><i></i><i></i><i></i><i></i><i></i>'}</span>`
}
function renderSlide(deck, index, selection) {
  const slide = deck.slides[index]
  if (!slide) return ''
  const editable = selection !== undefined
  return `<article class="sheet-slide slide-art theme-${deck.theme}" aria-label="Slide ${index + 1} · ${escape(slide.title)}">${cover(deck.theme)}<small class="sheet-topic">${escape(deck.subject)}</small><h2 class="sheet-title ${slide.layout === 'content' ? 'content-title' : ''}">${escape(slide.title)}</h2>${slide.elements
    .map((el) => {
      const f = el.frame
      const content =
        el.type === 'paragraph'
          ? editable
            ? `<span class="canvas-text" title="Nhấp đúp để sửa văn bản">${escape(el.text)}</span>`
            : escape(el.text)
          : el.type === 'image'
            ? `<img draggable="false" alt="Hình minh họa" src="assets/${el.asset === 'stars' ? 'stars.svg' : 'saturn.webp'}">`
            : `<i class="object-shape ${el.shape}"></i>`
      return `<div class="sheet-object ${el.type} ${selection === el.id ? 'is-selected' : ''}" ${editable ? `data-object="${escape(el.id)}" tabindex="-1"` : ''} style="left:${f.x}%;top:${f.y}%;width:${f.w}%;height:${f.h}%;color:${el.color};font-family:${el.font};font-size:${el.size}cqw;text-align:${el.align}">${content}${editable && selection === el.id ? '<button class="resize-handle" aria-label="Thay đổi kích thước"></button>' : ''}</div>`
    })
    .join(
      ''
    )}<span class="sheet-foot"><b>${escape(deck.title)}</b><b>${String(index + 1).padStart(2, '0')}</b></span></article>`
}
function deviceNotice() {
  return `<main class="desktop-notice"><div>${icon('slides')}<h1>Mở trên máy tính</h1><p>Không gian giảng viên cần màn hình Desktop hoặc Laptop. Sinh viên có thể vào phòng bằng liên kết hoặc mã QR.</p><a class="btn" href="?view=join">Tham gia với tư cách sinh viên</a></div></main>`
}
export {
  uid,
  copy,
  today,
  dateLabel,
  demoStudents,
  element,
  makeSlide,
  makeDeck,
  themes,
  workspace,
  updateWorkspace,
  saveDeck,
  startSession,
  updateSession,
  route,
  roomRoute,
  badge,
  cover,
  renderSlide,
  deviceNotice
}
