import { icon } from './icons.js'
import { pad, review, escape } from './model.js'
import { tiny, slide, quiz } from './views.js'
import { chatPanel, unread } from './class-chat.js'
import { utilities } from './utilities.js'

function liveButton(r) {
  const old = review()
  return `<button class="live-btn ${old ? 'return' : ''}" data-action="live" title="${old ? 'Về slide đang giảng S' + pad(r.live) : 'Đang theo giảng viên'}">
    ${old ? `${icon('arrow')} Về LIVE <b>${pad(r.live)}</b>` : '<i></i> LIVE'}</button>`
}
function controls(s, r, current) {
  const list = r.published,
    at = list.indexOf(current),
    size = Math.min(s.small ? 3 : 5, list.length)
  const start = Math.max(
    0,
    Math.min(at - Math.floor(size / 2), list.length - size)
  )
  return `<div class="class-controls" role="group" aria-label="Điều khiển trình chiếu">
    <span class="slide-id" title="Slide đang xem">S${pad(current)}</span>
    <nav class="numbers" aria-label="Slide đã công bố">
      ${tiny('prev', 'Slide trước', 'left', at === 0 ? 'disabled' : '')}
      ${list
        .slice(start, start + size)
        .map(
          (n) =>
            `<button class="number${n === current ? ' current' : ''}" data-action="pick" data-id="${n}" aria-label="Slide ${pad(n)}" ${n === current ? 'aria-current="page"' : ''}>${pad(n)}</button>`
        )
        .join('')}
      ${tiny('next', 'Slide sau', 'right', at === list.length - 1 ? 'disabled' : '')}
    </nav>
    <div class="class-actions">${liveButton(r)}${s.small ? '' : `<button class="iconbtn chat-toggle" data-action="toggle-qa" aria-label="Chat" aria-expanded="${s.qa}">${icon('chat')}${!s.qa && unread() ? `<b>${unread()}</b>` : ''}</button>`}<i class="control-divider"></i>
      ${tiny('settings', 'Settings', 'settings', `aria-haspopup="dialog" aria-expanded="${!!s.utility}"`)}
      ${tiny('focus', 'Toàn màn hình', 'full')}</div></div>`
}
function invite(s, r) {
  if (!s.quizNotice || r.quiz !== 'open' || s.quizActive) return ''
  return `<aside class="quiz-invite" role="status">${icon('quiz')}<span>Quiz đang mở</span><button data-action="join-quiz">Tham gia</button>${tiny('notice-dismiss', 'Ẩn lời mời', 'close')}</aside>`
}
function quizLayer(s, r) {
  return `<div class="on-slide-quiz">${quiz(s, r, { fixture: s.quizFixture })}</div>`
}
function focus(s, r, current) {
  const at = r.published.indexOf(current)
  return `<main class="focus-shell" data-focus>
    <div class="focus-stage ${s.zoom ? 'zoomed' : ''}" data-action="reveal"><div class="focus-paper">${slide(current)}</div></div>
    ${
      s.quizActive
        ? quizLayer(s, r)
        : `<div class="focus-top">${tiny('zoom', s.zoom ? 'Thu nhỏ slide' : 'Phóng to slide', 'zoom', `aria-pressed="${s.zoom}"`)}${tiny('unfocus', 'Thoát toàn màn hình', 'shrink')}</div>
      <div class="focus-arrows" ${s.arrows ? '' : 'hidden'}>${tiny('prev', 'Slide trước', 'left', at === 0 ? 'disabled' : '')}${tiny('next', 'Slide sau', 'right', at === r.published.length - 1 ? 'disabled' : '')}</div>
      <div class="focus-live">${liveButton(r)}</div>
      ${s.rotateHint ? '<p class="rotate-hint" role="status">Xoay ngang điện thoại để xem slide lớn hơn.</p>' : ''}${invite(s, r)}`
    }
  </main>`
}
function guest(s, r) {
  const current = review() || r.live
  if (s.focus) return focus(s, r, current)
  return `<div class="guest-shell"><header class="guest-header" ${s.utility || (s.small && s.qa) ? 'inert' : ''}><h1>${escape(r.deckTitle || 'Khám phá Hệ Mặt Trời')}</h1>${tiny('leave', 'Thoát phòng', 'exit')}</header>
    ${s.status === 'offline' ? '<p class="connection" role="status">Mất kết nối · Đang giữ slide. <button data-action="reconnect">Kết nối lại</button></p>' : ''}
    <main ${s.utility ? 'inert' : ''} class="guest-workspace ${s.qa ? 'qa-open' : ''} ${s.quizActive ? 'taking-quiz' : ''}">
      <section ${s.small && s.qa ? 'inert' : ''} class="lesson-viewer" aria-label="Trình chiếu">
        <div class="lesson-surface">${slide(current)}${s.quizActive ? quizLayer(s, r) : invite(s, r)}</div>
        ${controls(s, r, current)}
      </section>
      ${s.qa ? `${s.small ? '<div class="qa-shade" data-action="close-panel"></div>' : ''}${chatPanel(s)}` : ''}
    </main>${utilities(s)}</div>`
}
export { guest }
