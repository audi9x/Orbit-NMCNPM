import {
  prefix,
  key,
  initialView,
  params,
  react,
  slideData,
  room,
  changeRoom,
  pad,
  myIdentity,
  receipt,
  beginQuiz,
  presence,
  count,
  roster,
  review,
  setReview,
  questions,
  sampleThread,
  replyTo,
  submitQuiz
} from './model.js'
import { portableRoom, invitation } from './invitation.js'
import { roomRoute, updateSession, deviceNotice } from './product-data.js'
import { chatAction, sendChat } from './class-chat.js'
import { liveModel, reportPanel } from './reports.js'
portableRoom()
import { guest } from './guest.js'
import { presenter, projector, statusScreen } from './roles.js'
const loginPreview = initialView === 'login' ? await import('./login.js') : null
const root = document.querySelector('#app'),
  dialog = document.querySelector('#dialog'),
  note = document.querySelector('#toast')
const hostWorkspace =
  initialView === 'presenter'
    ? (await import('./presenter-workspace.js')).presenterWorkspace(
        root,
        toast,
        () => handle('qr-stage', root)
      )
    : null
const mobile = matchMedia(
  '(max-width:790px), (max-width:950px) and (max-height:540px)'
)
const isGuest = () =>
  !['login', 'dashboard', 'presenter', 'projector', 'join'].includes(s.view)
const directQuiz = ['quiz', 'quiz-results'].includes(initialView)
const s = {
  view: initialView,
  small: mobile.matches,
  qa: ['guest-qa', 'private'].includes(initialView),
  chatTab: initialView === 'private' ? 'private' : 'public',
  hostTab: ['chat', 'quiz'].includes(params.get('panel'))
    ? params.get('panel')
    : 'session',
  reportMode: 'quiz',
  reportTop: 3,
  reportQuestion: 0,
  confirmStudent: null,
  utility: ['settings', 'members', 'history', 'room-info'].includes(initialView)
    ? initialView
    : null,
  roundId: null,
  detailIndex: 0,
  listState: params.get('list') || 'ready',
  quizActive: directQuiz,
  quizFixture: directQuiz,
  rotateHint: false,
  focus: ['focus', 'mobile-focus'].includes(initialView),
  arrows: false,
  zoom: false,
  joinType: params.get('as') === 'guest' ? 'guest' : 'student',
  qIndex: 0,
  choices: [null, null],
  folds: {},
  quizNotice: false,
  status: params.get('state') || ''
}
const joinPage =
  initialView === 'join'
    ? (await import('./join-autocomplete.js')).joinScreen(root, s, () =>
        setPage('guest')
      )
    : null
let arrowTimer,
  toastTimer,
  lastQuiz = room().quiz,
  orientationLocked = false
if (
  initialView === 'mobile-review' &&
  performance.getEntriesByType('navigation')[0]?.type !== 'reload'
)
  setReview(2)
if (
  initialView === 'mobile-live' &&
  performance.getEntriesByType('navigation')[0]?.type !== 'reload'
)
  setReview(null)
if (
  !['', 'loading', 'offline', 'ended', 'error', 'empty', 'left'].includes(
    s.status
  )
)
  s.status = ''
if (!directQuiz && isGuest() && room().quiz === 'open') {
  s.quizActive = !review() && !s.focus && !s.utility && !s.qa && !receipt()
  s.quizNotice = !s.quizActive
}
if (
  s.utility === 'history' &&
  ['archive', 'pending', 'current'].includes(params.get('round'))
) {
  s.roundId = params.get('round')
  s.utility += '-detail'
}
if (s.listState === 'loading')
  setTimeout(() => {
    s.listState = 'ready'
    render()
  }, 1800)
function active() {
  return (
    isGuest() &&
    !['ended', 'error', 'left', 'empty', 'loading'].includes(s.status) &&
    !room().ended
  )
}
function updateCount() {
  document
    .querySelectorAll('[data-count]')
    .forEach((el) => (el.textContent = count()))
}
function syncPresence() {
  if (s.status !== 'offline') presence(active())
  updateCount()
}
function toast(text) {
  clearTimeout(toastTimer)
  note.textContent = text
  toastTimer = setTimeout(() => (note.textContent = ''), 2600)
}
const chatSize = new ResizeObserver((entries) => {
  const panel = root.querySelector('.guest-workspace .live-chat')
  if (panel && !s.small)
    panel.style.height = entries[0].target.getBoundingClientRect().height + 'px'
})
function render() {
  const old = document.activeElement,
    key = old?.getAttribute('data-action'),
    num = old?.getAttribute('data-id'),
    id = old?.id,
    pos = old?.selectionStart
  const scroll =
    root.querySelector('.utility-card')?.dataset.utility === s.utility
      ? root.querySelector('.utility-content')?.scrollTop || 0
      : 0
  const r = room()
  if (r.ended && !['login', 'dashboard'].includes(s.view)) s.status = 'ended'
  if (review() && !r.published.includes(review())) setReview(null)
  if (s.status && s.status !== 'offline') root.innerHTML = statusScreen(s)
  else if (
    ['presenter', 'login'].includes(s.view) &&
    matchMedia('(max-width:900px)').matches
  )
    root.innerHTML = deviceNotice()
  else if (s.view === 'login') {
    loginPreview.renderLogin(root)
    return
  } else if (s.view === 'join') {
    joinPage.render(r)
    return
  } else if (s.view === 'presenter') root.innerHTML = presenter(s, r)
  else if (s.view === 'projector') {
    const example = params.get('example')
    const sample = [
      'invitation',
      'quiz',
      'prompt',
      'answer',
      'result',
      'top'
    ].includes(example)
      ? {
          ...r,
          quiz: example === 'prompt' ? 'open' : 'published',
          overlay: {
            kind: example,
            index: 0,
            limit: params.get('top') === '5' ? 5 : 3
          },
          qr: false
        }
      : example === 'slide'
        ? { ...r, qr: false, overlay: '' }
        : r
    root.innerHTML = projector(s, sample)
  } else root.innerHTML = guest(s, r)
  if (id) {
    const next = document.getElementById(id)
    if (next && next !== old) {
      next.focus({ preventScroll: true })
      if (pos != null && next.setSelectionRange)
        next.setSelectionRange(pos, pos)
    }
  } else if (key) {
    const found = [
      ...root.querySelectorAll('button[data-action],a[data-action]')
    ].find((e) => e.dataset.action === key && e.dataset.id === num)
    found?.focus({ preventScroll: true })
  }
  const popup = root.querySelector('.settings-card'),
    anchor = root.querySelector('[data-action=settings]')
  if (popup && anchor && !s.small) {
    const rect = anchor.getBoundingClientRect()
    popup.style.right =
      Math.max(
        12,
        Math.min(innerWidth - popup.offsetWidth - 12, innerWidth - rect.right)
      ) + 'px'
    if (rect.top >= popup.offsetHeight + 14)
      popup.style.bottom = innerHeight - rect.top + 6 + 'px'
    else
      popup.style.top =
        Math.max(
          8,
          Math.min(innerHeight - popup.offsetHeight - 8, rect.bottom + 6)
        ) + 'px'
  }
  const paper = root.querySelector('.guest-workspace.qa-open .lesson-surface'),
    panel = root.querySelector('.guest-workspace .live-chat')
  chatSize.disconnect()
  if (paper && panel && !s.small) {
    const fit = () => {
      panel.style.height = paper.getBoundingClientRect().height + 'px'
    }
    fit()
    chatSize.observe(paper)
  }
  const log = root.querySelector('.chat-log')
  if (log) log.scrollTop = s.chatScroll ?? log.scrollHeight
  const content = root.querySelector('.utility-content')
  if (content) content.scrollTop = scroll
  hostWorkspace?.sync(old)
  updateCount()
}
function setPage(view) {
  location.assign(roomRoute(view))
}
function go(amount) {
  const r = room(),
    allowed = r.published,
    at = allowed.indexOf(review() || r.live),
    next = allowed[at + amount]
  if (next !== undefined) pick(next)
}
function pick(n) {
  const r = room()
  if (!r.published.includes(n)) return
  setReview(n === r.live ? null : n)
  if (s.focus) reveal()
  render()
}
function reveal() {
  if (!s.focus) return
  s.arrows = true
  const el = root.querySelector('.focus-arrows')
  if (el) el.hidden = false
  clearTimeout(arrowTimer)
  arrowTimer = setTimeout(() => {
    s.arrows = false
    const node = root.querySelector('.focus-arrows')
    if (node) node.hidden = true
  }, 1800)
}
async function enter() {
  const preferLandscape = s.small
  s.focus = true
  s.arrows = false
  s.zoom = false
  s.utility = null
  s.rotateHint = false
  clearTimeout(arrowTimer)
  render()
  root.querySelector('[data-action=unfocus]')?.focus({ preventScroll: true })
  try {
    if (!document.fullscreenElement)
      await document.documentElement.requestFullscreen?.()
    if (
      s.focus &&
      preferLandscape &&
      document.fullscreenElement &&
      typeof screen.orientation?.lock === 'function'
    ) {
      await screen.orientation.lock('landscape')
      orientationLocked = true
      if (!s.focus) {
        screen.orientation.unlock?.()
        orientationLocked = false
      }
    } else if (s.focus && preferLandscape) s.rotateHint = true
  } catch {
    if (s.focus && preferLandscape) s.rotateHint = true
  }
  if (s.focus) render()
}
function leaveFocus() {
  s.focus = false
  s.zoom = false
  s.arrows = false
  s.rotateHint = false
  clearTimeout(arrowTimer)
  if (orientationLocked) {
    screen.orientation?.unlock?.()
    orientationLocked = false
  }
  if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {})
  render()
  root.querySelector('[data-action=focus]')?.focus({ preventScroll: true })
}
document.addEventListener('fullscreenchange', () => {
  if (!document.fullscreenElement && s.focus) leaveFocus()
})
function modal(title, desc, label, accept, input = false) {
  dialog.innerHTML = `<h2 id="dialog-title">${title}</h2><p>${desc}</p><form method="dialog">${input ? '<label>Phản hồi riêng<textarea class="dialog-input" name="reply" required maxlength="400"></textarea></label>' : ''}<div class="dialog-actions"><button type="button" class="btn" data-cancel>Hủy</button><button class="btn primary">${label}</button></div></form>`
  dialog.querySelector('[data-cancel]').onclick = () => dialog.close()
  dialog.querySelector('form').onsubmit = (e) => {
    e.preventDefault()
    const text = new FormData(e.target).get('reply')
    dialog.close()
    accept(text)
  }
  dialog.showModal()
}
function teacherPick(n) {
  if (
    s.view !== 'presenter' ||
    (room().deckSnapshot ? !room().deckSnapshot.slides[n - 1] : !slideData[n])
  )
    return
  const r = room()
  changeRoom({
    live: n,
    overlay: r.overlay?.kind === 'invitation' ? '' : r.overlay,
    published: [...new Set([...r.published, n])].sort((a, b) => a - b)
  })
  render()
}
function saveSessionStats(ended = false) {
  const r = room()
  if (!r.deckSnapshot) return
  const rounds = r.quiz === 'idle' ? [] : [liveModel()]
  updateSession(r.instance, {
    ended,
    people: roster().length,
    rounds: rounds.length,
    reports: rounds
  })
}
function showReport() {
  const r = room()
  if (s.view !== 'presenter' || r.quiz === 'idle') return
  if (dialog.open) dialog.close()
  dialog.className = 'product-dialog host-report-dialog'
  dialog.innerHTML = `<div class="row-between"><h2 id="dialog-title">Thống kê riêng</h2><button class="iconbtn" aria-label="Đóng thống kê" data-report-close>×</button></div><div class="p-tabs"><button class="tab ${s.reportMode === 'quiz' ? 'active' : ''}" data-mode="quiz">Theo Quiz</button><button class="tab ${s.reportMode === 'all' ? 'active' : ''}" data-mode="all">Tổng hợp cả buổi</button></div>${reportPanel([liveModel()], r.eligible || [], s.reportMode, 0, s.reportTop, s.reportQuestion)}`
  dialog.querySelector('[data-report-close]').onclick = () => dialog.close()
  dialog.querySelectorAll('[data-mode]').forEach(
    (btn) =>
      (btn.onclick = () => {
        s.reportMode = btn.dataset.mode
        showReport()
      })
  )
  dialog.querySelectorAll('[data-report]').forEach(
    (el) =>
      (el.onchange = () => {
        s[el.dataset.report === 'top' ? 'reportTop' : 'reportQuestion'] =
          Number(el.value)
        showReport()
      })
  )
  dialog.showModal()
}
async function handle(action, b) {
  const r = room(),
    n = Number(b.dataset.id)
  if (action.startsWith('chat-') || action.startsWith('msg-')) {
    if (await chatAction(action, b, s, s.view === 'presenter')) render()
    return
  }
  switch (action) {
    case 'host-tab':
      s.hostTab = b.dataset.id
      render()
      break
    case 'host-report':
      showReport()
      break
    case 'copy-link':
    case 'share-link': {
      const link = invitation()?.href
      if (!link) break
      try {
        if (action === 'share-link' && navigator.share)
          await navigator.share({ url: link })
        else if (navigator.clipboard) await navigator.clipboard.writeText(link)
        else {
          const input = root.querySelector('#room-link')
          input.select()
          if (!document.execCommand('copy')) throw Error('clipboard')
        }
        toast('Đã chia sẻ link phòng.')
      } catch {
        root.querySelector('#room-link')?.select()
        toast('Link đã được chọn để sao chép.')
      }
      break
    }

    case 'settings':
    case 'members':
    case 'history':
    case 'room-info':
      s.utility = action
      render()
      root.querySelector('.utility-head button')?.focus({ preventScroll: true })
      break
    case 'utility-back':
      s.utility = s.utility.endsWith('-detail')
        ? s.utility.split('-')[0]
        : 'settings'
      render()
      root.querySelector('.utility-head button')?.focus({ preventScroll: true })
      break
    case 'close-utility':
      s.utility = null
      render()
      root
        .querySelector('[data-action=settings]')
        ?.focus({ preventScroll: true })
      break
    case 'round-detail':
      s.roundId = b.dataset.id
      s.detailIndex = 0
      s.utility = 'history-detail'
      render()
      root.querySelector('.utility-head button')?.focus({ preventScroll: true })
      break
    case 'detail-prev':
    case 'detail-next':
      s.detailIndex = Math.max(
        0,
        Math.min(1, s.detailIndex + (action === 'detail-next' ? 1 : -1))
      )
      render()
      break
    case 'toggle-qa':
      s.qa = !s.qa
      s.utility = null
      render()
      root
        .querySelector(
          s.qa ? 'button[data-action=close-panel]' : '[data-action=settings]'
        )
        ?.focus({ preventScroll: true })
      break
    case 'close-panel':
      s.qa = false
      render()
      root
        .querySelector('[data-action=settings]')
        ?.focus({ preventScroll: true })
      break
    case 'join-quiz':
      void beginQuiz()
      s.quizActive = true
      s.quizNotice = false
      s.quizFixture = false
      s.utility = null
      render()
      root
        .querySelector('[data-action=close-quiz]')
        ?.focus({ preventScroll: true })
      break
    case 'close-quiz':
      s.quizActive = false
      s.quizNotice = r.quiz === 'open'
      s.quizFixture = false
      render()
      root
        .querySelector(
          s.focus ? '[data-action=unfocus]' : '[data-action=settings]'
        )
        ?.focus({ preventScroll: true })
      break
    case 'prev':
      go(-1)
      if (s.focus) reveal()
      break
    case 'next':
      go(1)
      if (s.focus) reveal()
      break
    case 'pick':
      pick(n)
      break
    case 'live':
      setReview(null)
      if (s.focus && s.arrows) reveal()
      render()
      break
    case 'focus':
      enter()
      break
    case 'unfocus':
      leaveFocus()
      break
    case 'zoom':
      s.zoom = !s.zoom
      render()
      if (s.arrows) reveal()
      break
    case 'reveal':
      reveal()
      break
    case 'leave':
      modal(
        'Thoát phòng #' + (r.code || '1024') + '?',
        'Bạn có thể vào lại bằng danh tính đã đăng ký trên trình duyệt này.',
        'Thoát phòng',
        () => {
          s.status = 'left'
          presence(false)
          history.replaceState(null, '', roomRoute('join') + '&state=left')
          render()
        }
      )
      break
    case 'end':
      modal(
        'Kết thúc phiên?',
        'Các màn hình của phòng mẫu sẽ về trạng thái kết thúc.',
        'Kết thúc phiên',
        () => {
          saveSessionStats(true)
          changeRoom({ ended: true, overlay: '', qr: false })
          s.status = 'ended'
          render()
        }
      )
      break
    case 'rejoin':
      setPage('join')
      break
    case 'join-student':
    case 'join-guest':
      if (action === 'join-guest' && r.allowGuests === false) break
      s.joinType = action.slice(5)
      render()
      break
    case 'resume':
      if (myIdentity()) setPage('guest')
      break
    case 'dashboard':
      setPage('dashboard')
      break
    case 'notice-dismiss':
      s.quizNotice = false
      render()
      break
    case 'react-yes':
    case 'react-no':
      if (s.status === 'offline') {
        toast('Mất kết nối. Chưa gửi phản hồi.')
        break
      }
      if (!react(action === 'react-yes' ? 'yes' : 'no', review() || r.live)) {
        toast('Chờ một chút trước khi gửi tiếp.')
        break
      }
      toast('Đã gửi phản hồi cho slide ' + pad(review() || r.live))
      break
    case 'question-prev':
    case 'question-next':
      s.qIndex = Math.max(
        0,
        Math.min(1, s.qIndex + (action === 'question-prev' ? -1 : 1))
      )
      render()
      break
    case 'choose':
      if (!s.quizFixture) void beginQuiz()
      s.choices[s.qIndex] = n
      render()
      break
    case 'submit-quiz':
      if (!s.quizFixture && room().quiz !== 'open') {
        render()
        break
      }
      if (s.choices.some((v) => v === null) || s.status === 'offline') {
        toast('Chưa thể gửi bài.')
        break
      }
      submitQuiz(s.choices, s.quizFixture).then((saved) => {
        render()
        toast(
          saved ? 'Đã nhận bài của bạn.' : 'Quiz đã đóng. Bài chưa được nhận.'
        )
      })
      break
    case 'teach-slide':
      teacherPick(n)
      break
    case 'teach-prev':
      teacherPick(r.live - 1)
      break
    case 'teach-next':
      teacherPick(r.live + 1)
      break
    case 'qr-stage':
      changeRoom({
        overlay: r.overlay?.kind === 'invitation' ? '' : { kind: 'invitation' }
      })
      render()
      break
    case 'qr-toggle':
      changeRoom({ qr: !r.qr })
      render()
      break
    case 'quiz-open':
      changeRoom({ quiz: 'open', guestResults: false })
      saveSessionStats()
      render()
      break
    case 'quiz-close':
      changeRoom({
        quiz: 'closed',
        overlay: ['prompt', 'quiz'].includes(r.overlay?.kind) ? '' : r.overlay
      })
      saveSessionStats()
      render()
      break
    case 'guest-grant':
      if (['closed', 'published'].includes(r.quiz))
        changeRoom({ quiz: 'published', guestResults: !r.guestResults })
      render()
      break
    case 'share-quiz':
    case 'share-prompt':
      if (r.quiz === 'open')
        changeRoom({
          overlay: {
            kind: action === 'share-quiz' ? 'quiz' : 'prompt',
            index: s.qIndex
          },
          qr: false
        })
      render()
      break
    case 'share-results':
    case 'share-answer':
    case 'share-top3':
    case 'share-top5':
      if (['closed', 'published'].includes(r.quiz))
        changeRoom({
          overlay: {
            kind:
              action === 'share-results'
                ? 'result'
                : action === 'share-answer'
                  ? 'answer'
                  : 'top',
            index: s.qIndex,
            limit: action === 'share-top5' ? 5 : 3
          },
          qr: false
        })
      render()
      break
    case 'hide-overlay':
      changeRoom({ overlay: '' })
      render()
      break
    case 'share-question': {
      const q = [sampleThread, ...questions()].find(
        (x) => x.id === b.dataset.id
      )
      if (q) changeRoom({ overlay: { kind: 'question', text: q.text } })
      render()
      toast('Đã chọn nội dung câu hỏi cho Projector.')
      break
    }
    case 'reply':
      modal(
        'Trả lời người học',
        'Chỉ người gửi câu hỏi nhìn thấy phản hồi này.',
        'Gửi riêng',
        (text) => {
          if (text?.trim()) replyTo(b.dataset.id, text.trim())
          render()
        },
        true
      )
      break
    case 'retry':
    case 'reconnect':
      s.status = ''
      syncPresence()
      render()
      break
  }
}
root.addEventListener('click', (e) => {
  const el = e.target.closest('[data-action]')
  if (el && !el.disabled) handle(el.dataset.action, el)
})
root.addEventListener('input', (e) => {
  if (e.target.id === 'chat-text')
    s[s.chatTab === 'private' ? 'privateDraft' : 'publicDraft'] = e.target.value
})
root.addEventListener(
  'toggle',
  (e) => {
    if (e.target.matches('details[data-fold]'))
      s.folds[e.target.dataset.fold] = e.target.open
  },
  true
)
root.addEventListener('submit', async (e) => {
  e.preventDefault()
  const f = e.target,
    data = new FormData(f)
  if (f.id === 'chat-form') {
    const msg = (data.get('message') || '').trim()
    if (await sendChat(s, s.view === 'presenter', msg)) {
      s.chatScroll = null
      render()
    } else toast('Chưa gửi được. Nội dung vẫn còn trong ô nhập.')
    return
  }
  if (f.id === 'join-form') await joinPage.submit(f)
})
document.addEventListener('keydown', (e) => {
  if (dialog.open || e.altKey || e.ctrlKey || e.metaKey) return
  const modalPanel =
    root.querySelector('.utility-card') ||
    (s.qa && s.small && !s.focus ? root.querySelector('.qa-panel') : null)
  if (modalPanel) {
    if (e.key === 'Escape') {
      e.preventDefault()
      handle(s.utility ? 'close-utility' : 'close-panel', modalPanel)
      return
    }
    if (e.key === 'Tab') {
      const buttons = [
        ...modalPanel.querySelectorAll(
          'button:not(:disabled), textarea, input, [href]'
        )
      ]
      if (
        buttons.length &&
        (e.shiftKey
          ? document.activeElement === buttons[0]
          : document.activeElement === buttons.at(-1))
      ) {
        e.preventDefault()
        buttons[e.shiftKey ? buttons.length - 1 : 0].focus()
      }
    }
    return
  }
  if (s.quizActive) {
    if (e.key === 'Escape') {
      e.preventDefault()
      handle('close-quiz', root)
    }
    return
  }
  if (!s.focus) return
  if (e.key === 'Escape') {
    e.preventDefault()
    leaveFocus()
  }
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    e.preventDefault()
    go(e.key === 'ArrowLeft' ? -1 : 1)
    reveal()
  }
})
root.addEventListener('change', (e) => {
  if (e.target.id === 'host-question') {
    s.qIndex = Number(e.target.value)
    render()
  }
})
root.addEventListener(
  'scroll',
  (e) => {
    if (e.target.matches?.('.chat-log')) s.chatScroll = e.target.scrollTop
  },
  true
)
if (hostWorkspace)
  matchMedia('(max-width:900px)').addEventListener('change', render)
mobile.addEventListener('change', () => {
  s.small = mobile.matches
  render()
})
window.addEventListener('storage', (e) => {
  if (!e.key?.startsWith(prefix)) return
  if (e.key.includes('presence:')) {
    if (s.utility === 'members' || s.folds.members) render()
    else updateCount()
    return
  }
  if (e.key === key('room')) {
    const next = room()
    if (
      next.quiz === 'open' &&
      lastQuiz !== 'open' &&
      isGuest() &&
      !s.quizFixture
    ) {
      s.quizActive = !review() && !s.focus && !s.utility && !s.qa
      s.quizNotice = !s.quizActive
    }
    if (next.quiz !== 'open') s.quizNotice = false
    lastQuiz = next.quiz
  }
  render()
})
window.addEventListener('offline', () => {
  if (
    active() ||
    (joinPage && !room().ended && ['', 'offline'].includes(s.status))
  ) {
    s.status = 'offline'
    render()
  }
})
window.addEventListener('online', () => {
  if (s.status === 'offline') {
    s.status = ''
    syncPresence()
    render()
  }
})
window.addEventListener('pagehide', () => presence(false))
window.addEventListener('pageshow', syncPresence)
setInterval(() => {
  syncPresence()
  if (s.utility === 'members' || s.folds.members) render()
}, 10000)
syncPresence()
render()
