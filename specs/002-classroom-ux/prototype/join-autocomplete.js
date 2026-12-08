import {
  changeRoom,
  escape,
  myIdentity,
  params,
  register,
  room
} from './model.js'
import { workspace } from './product-data.js'
import { join } from './roles.js'
import { slide } from './views.js'

const minChars = 3,
  maxResults = 6,
  demoSession = 'demo-join-k24'
const norm = (value) =>
  String(value ?? '')
    .trim()
    .normalize('NFC')
    .toLocaleUpperCase('vi')
function joinScreen(root, s, enterRoom) {
  if (
    params.get('session') === demoSession &&
    room().instance !== demoSession
  ) {
    const group = workspace().classes.find((group) => group.id === 'k24')
    changeRoom({
      instance: demoSession,
      deckTitle: 'Khám phá Hệ Mặt Trời',
      classId: 'k24',
      className: group?.name || 'K24',
      eligible: group?.students || [],
      allowGuests: true
    })
  }
  let roomState,
    structure,
    lastSlide,
    form,
    code,
    name,
    submit,
    hint,
    check,
    popup,
    list,
    message,
    error,
    rows = [],
    matches = [],
    active = -1,
    wanted = false,
    composing = false,
    optionGesture = false,
    busy = false,
    html = '',
    frame = 0
  const offline = () => !navigator.onLine || s.status === 'offline'
  const setText = (el, text) => {
    if (el && el.textContent !== text) el.textContent = text
  }
  function availability() {
    if (offline()) return 'offline'
    if (['loading', 'error', 'empty'].includes(s.listState)) return s.listState
    if (roomState.rosterUnavailable) return 'unavailable'
    if (!Array.isArray(roomState.eligible)) return 'error'
    return rows.length ? 'ready' : 'empty'
  }
  const feedback = {
    offline: 'Mất kết nối. Nội dung đã nhập được giữ lại.',
    loading: 'Đang tải danh sách lớp…',
    error: 'Chưa đọc được danh sách lớp. Hãy thử lại sau.',
    unavailable: 'Thiết bị này chưa có danh sách lớp của phiên.',
    empty: 'Danh sách lớp chưa có sinh viên.'
  }
  function position() {
    if (!popup?.isConnected || popup.hidden) return
    const rect = code.getBoundingClientRect(),
      vv = window.visualViewport
    const top = vv?.offsetTop ?? 0,
      bottom = top + (vv?.height ?? innerHeight)
    const below =
      Math.min(bottom - 6, submit.getBoundingClientRect().top - 5) -
      rect.bottom -
      4
    const upperEdge = Math.min(rect.top - 4, bottom - 6)
    const above = upperEdge - top - 6
    const up = below < 49 && above > below
    popup.classList.toggle('above', up)
    popup.style.bottom = up
      ? Math.max(
          4,
          code.parentElement.getBoundingClientRect().bottom - upperEdge
        ) + 'px'
      : ''
    popup.style.maxHeight =
      Math.max(0, Math.min(268, Math.floor(up ? above : below))) + 'px'
  }
  function schedulePosition() {
    if (frame || !popup?.isConnected || popup.hidden) return
    frame = requestAnimationFrame(() => {
      frame = 0
      position()
    })
  }
  function close() {
    wanted = false
    active = -1
    if (!code) return
    popup.hidden = true
    code.setAttribute('aria-expanded', 'false')
    code.removeAttribute('aria-activedescendant')
  }
  function highlight(index) {
    active = index
    for (const [i, option] of Array.from(list.children).entries())
      option.setAttribute('aria-selected', String(i === active))
    const item = list.children[active]
    if (!item) {
      code.removeAttribute('aria-activedescendant')
      return
    }
    code.setAttribute('aria-activedescendant', item.id)
    const rect = item.getBoundingClientRect(),
      bounds = popup.getBoundingClientRect()
    if (rect.bottom > bounds.bottom - 1)
      popup.scrollTop += rect.bottom - bounds.bottom + 1
    else if (rect.top < bounds.top + 1)
      popup.scrollTop += rect.top - bounds.top - 1
  }
  function refresh() {
    if (!form?.isConnected) return
    if (!code) {
      submit.disabled = busy || offline()
      if (offline()) setText(error, feedback.offline)
      else if (error.textContent === feedback.offline) setText(error, '')
      return
    }
    const query = norm(code.value),
      status = availability()
    // The live value, native selection and composition buffer belong to the input.
    const exact =
      !composing && query && status === 'ready'
        ? rows.find((x) => norm(x.code) === query)
        : null
    const student =
      exact ||
      (status === 'offline' &&
      !composing &&
      query &&
      norm(s.confirmStudent?.code) === query
        ? s.confirmStudent
        : null)
    s.confirmStudent = student || null
    if (name.value !== (student?.name || '')) name.value = student?.name || ''
    check.hidden = !student
    submit.disabled = busy || status !== 'ready' || !student
    setText(
      hint,
      feedback[status] ||
        (student ? 'MSSV hợp lệ.' : 'Nhập ít nhất 3 ký tự để tìm MSSV.')
    )
    if (
      !wanted ||
      composing ||
      (student && status === 'ready') ||
      query.length < minChars
    ) {
      if (student && status === 'ready') wanted = false
      popup.hidden = true
      code.setAttribute('aria-expanded', 'false')
      code.removeAttribute('aria-activedescendant')
      matches = []
      active = -1
      if (list.childElementCount) {
        list.replaceChildren()
        html = ''
      }
      return
    }
    const previous = matches[active]?.code
    if (status === 'ready') {
      const prefixed = rows.filter((x) => norm(x.code).startsWith(query))
      const other =
        prefixed.length >= maxResults
          ? []
          : rows.filter((x) => {
              const id = norm(x.code)
              return !id.startsWith(query) && id.includes(query)
            })
      matches = prefixed.concat(other).slice(0, maxResults)
    } else matches = []
    const nextHtml = matches
      .map(
        (item, i) =>
          `<div id="join-option-${i}" role="option" aria-selected="false" data-code="${escape(item.code)}"><b>${escape(item.code)}</b><span>${escape(item.name)}</span></div>`
      )
      .join('')
    if (html !== nextHtml) {
      list.innerHTML = nextHtml
      html = nextHtml
      popup.scrollTop = 0
    }
    message.hidden = matches.length > 0
    setText(
      message,
      feedback[status] ||
        (matches.length ? '' : 'Không tìm thấy MSSV trong danh sách lớp.')
    )
    popup.hidden = false
    code.setAttribute('aria-expanded', 'true')
    position()
    highlight(previous ? matches.findIndex((x) => x.code === previous) : -1)
  }
  function choose(student) {
    if (!student || composing || availability() !== 'ready') return
    code.value = student.code
    setText(error, '')
    close()
    refresh()
  }
  function wire() {
    code = form.querySelector('#join-code')
    name = form.elements.namedItem('name')
    submit = form.querySelector('[type=submit]')
    error = form.querySelector('#join-error')
    form.addEventListener('input', () => setText(error, ''))
    if (!code) return
    hint = form.querySelector('#join-code-hint')
    check = form.querySelector('.join-check')
    popup = form.querySelector('.join-popover')
    list = form.querySelector('#join-options')
    message = form.querySelector('.join-message')
    code.addEventListener('input', (e) => {
      active = -1
      wanted = true
      if (e.isComposing) composing = true
      refresh()
    })
    code.addEventListener('compositionstart', () => {
      composing = true
      wanted = false
      active = -1
      refresh()
    })
    code.addEventListener('compositionend', () => {
      composing = false
      active = -1
      wanted = true
      refresh()
    })
    code.addEventListener('focus', () => {
      wanted = true
      refresh()
    })
    code.addEventListener('click', () => {
      wanted = true
      refresh()
    })
    code.addEventListener('blur', () => {
      if (!optionGesture) close()
    })
    code.addEventListener('keydown', (e) => {
      if (composing || e.isComposing || e.keyCode === 229) return
      if (e.key === 'Escape') {
        if (!popup.hidden) e.preventDefault()
        close()
        return
      }
      if (e.key === 'Tab') {
        close()
        return
      }
      if (e.key === 'Enter') {
        e.preventDefault()
        if (!popup.hidden && active >= 0) choose(matches[active])
        return
      }
      if (!['ArrowDown', 'ArrowUp'].includes(e.key)) return
      if (popup.hidden) {
        wanted = true
        refresh()
      }
      if (!matches.length || popup.hidden) return
      e.preventDefault()
      const down = e.key === 'ArrowDown'
      highlight(
        active < 0
          ? down
            ? 0
            : matches.length - 1
          : Math.max(0, Math.min(matches.length - 1, active + (down ? 1 : -1)))
      )
    })
    popup.addEventListener('pointerdown', () => {
      optionGesture = true
    })
    popup.addEventListener('pointercancel', () => {
      optionGesture = false
    })
    popup.addEventListener('mousedown', (e) => e.preventDefault())
    popup.addEventListener('click', (e) => {
      optionGesture = false
      const option = e.target.closest('[role=option]')
      if (option) choose(matches.find((x) => x.code === option.dataset.code))
    })
  }
  document.addEventListener('pointerdown', (e) => {
    if (!code?.isConnected || code.parentElement.contains(e.target)) return
    optionGesture = false
    close()
  })
  window.addEventListener('resize', schedulePosition)
  window.visualViewport?.addEventListener('resize', schedulePosition)
  window.visualViewport?.addEventListener('scroll', schedulePosition)
  window.addEventListener('scroll', schedulePosition)
  function render(r) {
    roomState = r
    const mine = myIdentity(),
      student = r.allowGuests === false || s.joinType === 'student'
    const shape = JSON.stringify([
      r.instance,
      r.classId,
      student,
      r.allowGuests !== false,
      mine?.id,
      r.portable === true
    ])
    if (shape !== structure || !root.querySelector('.join-shell')) {
      structure = shape
      lastSlide = r.live
      s.confirmStudent = null
      wanted = false
      composing = false
      active = -1
      optionGesture = false
      matches = []
      html = ''
      code = null
      root.innerHTML = join(s, r, mine)
      form = root.querySelector('#join-form')
      if (form) wire()
    } else {
      setText(
        root.querySelector('[data-join-room]'),
        'Phòng #' + (r.code || '1024')
      )
      setText(
        root.querySelector('[data-join-lesson]'),
        (r.deckTitle || 'Khám phá Hệ Mặt Trời') + ' · Cô Minh Anh'
      )
      setText(
        root.querySelector('[data-join-class]'),
        r.className ? ' · ' + r.className : ''
      )
      if (r.live !== lastSlide) {
        root.querySelector('.auth-art').innerHTML = slide(r.live)
        lastSlide = r.live
      }
    }
    rows = code && Array.isArray(r.eligible) ? r.eligible : []
    refresh()
  }
  async function submitJoin(target) {
    if (busy || !form || form !== target || offline() || composing) return
    const r = room(),
      type = r.allowGuests === false ? 'student' : s.joinType
    const value = String(form.elements.namedItem('code')?.value || '')
    if (
      type === 'student' &&
      r.classId &&
      (!s.confirmStudent ||
        norm(s.confirmStudent.code) !== norm(value) ||
        availability() !== 'ready')
    )
      return
    busy = true
    refresh()
    try {
      const result = await register(
        type,
        s.confirmStudent?.name || name.value,
        s.confirmStudent?.code || value
      )
      if (result.error) {
        if (target.isConnected) setText(error, result.error)
      } else enterRoom()
    } catch {
      if (target.isConnected)
        setText(error, 'Chưa thể tham gia. Hãy kiểm tra kết nối rồi thử lại.')
    } finally {
      busy = false
      refresh()
    }
  }
  return { render, submit: submitJoin }
}

export { joinScreen }
