const prefix = 'orbit-review-051-v1:'
const sessionId = new URLSearchParams(location.search).get('session')
const key = (name) =>
  prefix +
  (name === 'room' && sessionId && sessionId !== 'classroom-1024'
    ? 'session-view:' + sessionId
    : name)
const get = (store, name, fallback) => {
  try {
    return JSON.parse(store.getItem(key(name))) ?? fallback
  } catch {
    return fallback
  }
}
const put = (store, name, value) =>
  store.setItem(key(name), JSON.stringify(value))
const id = () =>
  globalThis.crypto?.randomUUID?.() ||
  'ux-' + Date.now().toString(36) + Math.random().toString(36).slice(2)
const lock = (name, work) =>
  navigator.locks
    ? navigator.locks.request(key(name), work)
    : Promise.resolve(work())
// A duplicated tab inherits sessionStorage. Give every live document its own presence lease.
const tab = id()
const profile = get(localStorage, 'browser', null) || id()
put(localStorage, 'browser', profile)
const previews = [
  'login',
  'dashboard',
  'guest',
  'guest-wide',
  'guest-qa',
  'settings',
  'members',
  'history',
  'room-info',
  'private',
  'focus',
  'mobile-live',
  'mobile-review',
  'mobile-focus',
  'join',
  'presenter',
  'projector',
  'quiz',
  'quiz-results'
]
const params = new URLSearchParams(location.search)
const initialView = previews.includes(params.get('view'))
  ? params.get('view')
  : 'guest'
const slideData = {
  1: [
    'Khám phá',
    'Hệ Mặt Trời',
    'Từ vị trí của Trái Đất, hãy tìm những hành tinh ở xa Mặt Trời hơn.'
  ],
  2: [
    'Một hành tinh',
    'khí khổng lồ',
    'Sao Thổ là hành tinh thứ sáu tính từ Mặt Trời.'
  ],
  3: [
    'So sánh',
    'hai hành tinh',
    'Quan sát điểm giống nhau giữa Sao Mộc và Sao Thổ.'
  ],
  4: [
    'Sao Thổ và',
    'những vành đai',
    'Hàng tỉ mảnh băng và đá chuyển động quanh một hành tinh khí khổng lồ.'
  ],
  5: [
    'Ánh sáng và',
    'bóng đổ',
    'Lần theo bóng của vành đai trên bề mặt mây của Sao Thổ.'
  ],
  6: [
    'Bên dưới',
    'tầng mây',
    'Khí hydro và heli chiếm phần lớn thành phần của hành tinh.'
  ],
  7: [
    'Theo dấu',
    'Cassini',
    'Đối chiếu những chi tiết có thể quan sát trong ảnh chụp của tàu Cassini.'
  ],
  8: [
    'Đọc ảnh',
    'thiên văn',
    'Dùng ánh sáng và bóng đổ để xác định hướng chiếu sáng.'
  ],
  9: [
    'Vật chất trên',
    'quỹ đạo',
    'So sánh chuyển động của các hạt ở những khoảng cách khác nhau.'
  ],
  10: [
    'Ôn tập',
    'cuối bài',
    'Nhắc lại vị trí của Sao Thổ và thành phần chính của các vành đai.'
  ]
}
const defaults = {
  instance: 'classroom-1024',
  live: 4,
  published: [1, 2, 4, 5, 7, 8, 10],
  quiz: 'idle',
  guestResults: false,
  overlay: '',
  qr: true,
  ended: false
}
const room = () => ({ ...defaults, ...get(localStorage, 'room', {}) })
function changeRoom(changes) {
  put(localStorage, 'room', { ...room(), ...changes })
}
const pad = (n) => String(n).padStart(2, '0')
const escape = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ]
  )
const normalize = (s) =>
  s.trim().normalize('NFC').replace(/\s+/g, ' ').toLocaleLowerCase('vi')
const scope = (name) => 'room:' + room().instance + ':' + name
const names = [
  'An Phạm',
  'Khánh Linh',
  'Bảo Anh',
  'Hoàng Minh',
  'Quỳnh Chi',
  'Nam Trần',
  'Ngọc Hân',
  'Hoài An',
  'Bảo Ngọc',
  'Gia Huy',
  'Thùy Dương',
  'Việt Anh',
  'Thảo Vy',
  'Mạnh Hùng',
  'Minh Phúc',
  'Thu Hà',
  'Đức Anh',
  'Phương Mai',
  'Hồng Anh',
  'Khôi Nguyên',
  'An Nhiên',
  'Hải Yến',
  'Đình Phong',
  'Quang Huy',
  'Hà My',
  'Nhật Minh',
  'Thu Trang',
  'Thanh An',
  'Tuấn Kiệt',
  'Hoàng Yến',
  'Trúc Quỳnh',
  'Hương Giang',
  'Như Ý',
  'Khánh An',
  'Bảo Long',
  'Thiên Kim'
]
const seeded = names.map((name, i) => ({
  id: 'fixture-' + i,
  type: i % 5 === 1 ? 'guest' : 'student',
  name,
  code: i % 5 === 1 ? '' : 'sv' + (1024 + i),
  owner: 'fixture'
}))
const host = { id: 'host-1024', type: 'host', name: 'Minh Anh', code: '' }
function fixtureMembers() {
  const r = room()
  if (!r.classId) return seeded
  return (r.eligible || [])
    .slice(2, 38)
    .map((s) => ({
      id: 'fixture-' + s.code,
      name: s.name,
      code: normalize(s.code),
      type: 'student',
      owner: 'fixture'
    }))
}
const roster = () => get(localStorage, scope('roster'), fixtureMembers())
const myIdentity = () => roster().find((x) => x.owner === profile)
const identityId = () => myIdentity()?.id || 'reader-' + profile
async function register(type, name, code) {
  return lock(scope('join'), () => {
    if (room().ended) return { error: 'Phiên đã kết thúc.' }
    const all = roster(),
      mine = all.find((x) => x.owner === profile),
      label = name.trim().normalize('NFC').replace(/\s+/g, ' ')
    if (mine)
      return {
        error:
          'Trình duyệt này đã có danh tính trong phòng. Chọn Tiếp tục vào phòng.'
      }
    if (type === 'guest' && room().allowGuests === false)
      return { error: 'Phiên này chỉ nhận sinh viên trong danh sách lớp.' }
    if (
      type === 'student' &&
      room().classId &&
      !room().eligible?.some(
        (s) => normalize(s.code) === normalize(code) && s.name === label
      )
    )
      return { error: 'MSSV chưa khớp danh sách lớp.' }
    if (
      !label ||
      !['student', 'guest'].includes(type) ||
      (type === 'student' && !normalize(code))
    )
      return { error: 'Điền đủ các trường để tham gia.' }
    const duplicate = all.some(
      (x) =>
        x.type === type &&
        (type === 'student'
          ? x.code === normalize(code)
          : normalize(x.name) === normalize(label))
    )
    if (duplicate)
      return {
        error:
          type === 'student'
            ? 'MSSV đã đăng ký trong phòng này. Hãy dùng trình duyệt đã tham gia.'
            : 'Tên Guest đã dùng trong phòng này. Hãy chọn tên khác.'
      }
    const member = {
      id: id(),
      type,
      name: label,
      code: type === 'student' ? normalize(code) : '',
      owner: profile
    }
    put(localStorage, scope('roster'), [...all, member])
    return { member }
  })
}
function presence(active) {
  const k = key(scope('presence:' + tab))
  if (active)
    localStorage.setItem(
      k,
      JSON.stringify({ id: identityId(), at: Date.now() })
    )
  else localStorage.removeItem(k)
}
function participants() {
  const all = roster(),
    ids = new Set(fixtureMembers().map((x) => x.id))
  for (const k of Object.keys(localStorage)) {
    if (!k.startsWith(key(scope('presence:')))) continue
    try {
      const entry = JSON.parse(localStorage.getItem(k))
      if (Date.now() - entry.at < 35000) ids.add(entry.id)
    } catch {}
  }
  return [
    host,
    ...Array.from(
      ids,
      (id) =>
        all.find((p) => p.id === id) || {
          id,
          type: 'guest',
          name: id === identityId() ? 'Bạn' : 'Guest mẫu',
          code: ''
        }
    )
  ]
}
function count() {
  return participants().length
}
function review() {
  return get(sessionStorage, scope('review:' + identityId()), null)
}
function setReview(n) {
  put(sessionStorage, scope('review:' + identityId()), n)
}
const sampleThread = {
  id: 'example',
  owner: 'fixture-example',
  name: 'Bạn',
  slide: 4,
  text: 'Vì sao các vành đai trông như một dải liền khi nhìn từ xa?',
  reply:
    'Vì khoảng cách quan sát rất lớn. Các mảnh băng và đá riêng lẻ quá nhỏ để ta phân biệt được.',
  time: '09:42'
}
function questions() {
  return get(localStorage, scope('questions'), [])
}
function myQuestions() {
  return [
    ...(myIdentity() ? [] : [sampleThread]),
    ...questions().filter((x) => x.owner === identityId())
  ]
}
function addQuestion(text, slide) {
  put(localStorage, scope('questions'), [
    ...questions(),
    {
      id: id(),
      owner: identityId(),
      name: myIdentity()?.name || 'Người học mẫu',
      slide,
      text,
      reply: '',
      time: new Date().toLocaleTimeString('vi', {
        hour: '2-digit',
        minute: '2-digit'
      })
    }
  ])
}
function replyTo(qid, text) {
  put(
    localStorage,
    scope('questions'),
    questions().map((q) => (q.id === qid ? { ...q, reply: text } : q))
  )
}
const quizQuestions = [
  {
    title: 'Vành đai Sao Thổ chủ yếu gồm những gì?',
    options: [
      'Khí hydro và heli',
      'Các mảnh băng và đá',
      'Dung nham nóng chảy',
      'Những đám mây nước'
    ],
    correct: 1,
    why: 'Các hạt băng và đá có nhiều kích thước, cùng chuyển động trên quỹ đạo quanh Sao Thổ.',
    counts: [5, 20, 4, 3]
  },
  {
    title: 'Sao Thổ đứng thứ mấy tính từ Mặt Trời?',
    options: ['Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'],
    correct: 2,
    why: 'Quỹ đạo Sao Thổ nằm ngay bên ngoài quỹ đạo Sao Mộc.',
    counts: [0, 0, 0, 0]
  }
]
const receiptRows = () => get(localStorage, scope('receipts'), {})
async function beginQuiz() {
  return lock(scope('quiz-submit'), () => {
    if (room().quiz !== 'open') return
    const rows = receiptRows()
    const who = identityId()
    if (!rows[who]) {
      rows[who] = {
        startedAt: new Date().toISOString(),
        answers: null,
        at: null
      }
      put(localStorage, scope('receipts'), rows)
    }
  })
}
function currentSubmission() {
  const data = receiptRows()[identityId()]
  if (!data) return null
  return Array.isArray(data) ? { answers: data, at: null } : data
}
function receipt() {
  return currentSubmission()?.answers ?? null
}
function exampleReceipt() {
  return get(sessionStorage, scope('example-quiz:' + identityId()), null)
}
async function submitQuiz(answers, example = false) {
  return lock(scope('quiz-submit'), () => {
    if (
      answers.length !== quizQuestions.length ||
      !answers.every((a) => Number.isInteger(a) && a >= 0 && a < 4)
    )
      return null
    if (example) {
      if (!exampleReceipt())
        put(sessionStorage, scope('example-quiz:' + identityId()), [...answers])
      return exampleReceipt()
    }
    const all = receiptRows(),
      me = identityId()
    if (!receipt()) {
      if (room().quiz !== 'open') return null
      const at = new Date().toISOString()
      // Synthetic receipt order and duration for the UX fixture. No client timing input.
      const sequence = Object.values(all).filter((row) => row.at).length
      all[me] = {
        startedAt: all[me]?.startedAt || at,
        answers: [...answers],
        at,
        serverSeconds: 35,
        serverReceipt: 120000 + sequence
      }
      put(localStorage, scope('receipts'), all)
    }
    return currentSubmission().answers
  })
}
function react(kind, slide) {
  const lastKey = scope('last-react:' + identityId())
  if (Date.now() - get(localStorage, lastKey, 0) < 2000) return false
  put(localStorage, lastKey, Date.now())
  const keyForSlide = scope('reactions:' + slide)
  const counts = get(localStorage, keyForSlide, { yes: 0, no: 0 })
  counts[kind]++
  put(localStorage, keyForSlide, counts)
  return true
}
function reactionCounts(slide) {
  return get(localStorage, scope('reactions:' + slide), { yes: 0, no: 0 })
}
function totals(index, fixture = false) {
  const numbers = [...quizQuestions[index].counts]
  if (!fixture)
    for (const row of Object.values(receiptRows())) {
      const a = Array.isArray(row) ? row : row.answers || []
      if (Number.isInteger(a[index]) && a[index] >= 0 && a[index] < 4)
        numbers[a[index]]++
    }
  return numbers
}
export {
  scope,
  lock,
  id,
  prefix,
  key,
  get,
  put,
  tab,
  profile,
  initialView,
  params,
  participants,
  seeded,
  roster,
  receiptRows,
  beginQuiz,
  currentSubmission,
  slideData,
  room,
  changeRoom,
  pad,
  escape,
  normalize,
  myIdentity,
  identityId,
  register,
  presence,
  count,
  review,
  setReview,
  sampleThread,
  questions,
  myQuestions,
  addQuestion,
  replyTo,
  quizQuestions,
  receipt,
  submitQuiz,
  exampleReceipt,
  totals,
  react,
  reactionCounts
}
