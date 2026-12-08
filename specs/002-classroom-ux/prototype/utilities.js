import { icon } from './icons.js'
import { tiny, personalAnswer } from './views.js'
import { count, participants, escape, identityId, room } from './model.js'
import { learningRounds, personalScore } from './learning.js'

import { invitation, qrImage } from './invitation.js'
import { unread } from './class-chat.js'
const menuRow = (action, glyph, label, extra = '') =>
  `<button class="utility-row" data-action="${action}"><i>${icon(glyph)}</i><span>${label}</span>${extra || icon('right')}</button>`
function settings(s) {
  return `<div class="menu-section"><h3>Phòng #${escape(room().code || '1024')}</h3>${menuRow('room-info', 'qr', 'Thông tin phòng và QR')}${menuRow('members', 'people', `Danh sách thành viên · ${count()}`)}</div><div class="menu-section"><h3>Tương tác</h3>${menuRow('toggle-qa', 'chat', `Chat${unread() ? ' · ' + unread() + ' mới' : ''}`)}${room().quiz === 'open' && !s.quizActive ? menuRow('join-quiz', 'quiz', 'Mở Quiz đang diễn ra') : ''}${menuRow('history', 'clock', 'Quiz đã làm')}</div><div class="menu-section"><h3>Phản hồi slide</h3><div class="p-actions"><button class="btn" data-action="react-yes">Đã hiểu</button><button class="btn" data-action="react-no">Chưa rõ</button></div></div>`
}
function roomInfo() {
  const r = room(),
    link = invitation(r)
  return `<section class="room-share">${qrImage(r)}<h3>Phòng #${escape(r.code || '1024')}</h3><p>Host · Minh Anh<br>${count()} người tham gia</p>${link ? `<label>Link tham gia<input readonly id="room-link" value="${escape(link.href)}"></label><div class="p-actions"><button class="btn" data-action="copy-link">Sao chép link</button>${navigator.share ? '<button class="btn" data-action="share-link">Chia sẻ</button>' : ''}</div>` : ''}${menuRow('members', 'people', 'Danh sách thành viên')}</section>`
}
function membersList(s, teacher = false) {
  const state = s.status === 'offline' ? 'offline' : s.listState
  if (state === 'loading')
    return `<p role="status" class="empty">Đang tải danh sách…</p>`
  if (state === 'offline')
    return `<p role="status" class="empty">Mất kết nối. Danh sách sẽ cập nhật khi nối lại.</p>`
  const rows = state === 'empty' ? [] : participants()
  return `<p class="list-count">${rows.length} người tham gia</p><ul class="roster-list">${rows
    .map((p) => {
      const me = p.id === identityId(),
        host = p.type === 'host',
        student = p.type === 'student'
      const number = student
        ? teacher || me
          ? p.code.toUpperCase()
          : '•••' + p.code.slice(-3)
        : ''
      const role = host ? 'Giảng viên' : student ? 'Sinh viên' : 'Guest'
      return `<li><b class="member-avatar ${host ? 'host' : ''}">${escape(
        p.name
          .split(' ')
          .map((x) => x[0])
          .slice(-2)
          .join('')
      )}</b>
      <div><strong>${escape(p.name)}${me ? ' · Bạn' : ''}</strong><small>${role}${number ? ' · MSSV ' + escape(number) : ''}</small></div>
      ${host ? '<b class="role-tag">Host</b>' : '<i class="presence-dot" title="Đang có mặt"></i>'}</li>`
    })
    .join(
      ''
    )}</ul>${rows.length ? '' : '<p class="empty">Chưa có người tham gia.</p>'}`
}
function roundStatus(r) {
  if (!r.answers)
    return r.time
      ? r.state === 'open'
        ? 'Đang làm'
        : 'Chưa nộp'
      : 'Chưa tham gia'
  if (r.published) return 'Đã công bố'
  return r.state === 'open' ? 'Đã nộp' : 'Chờ công bố'
}
function roundRow(r, source) {
  const score = personalScore(r)
  return `<button class="round-row" data-action="round-detail" data-id="${r.id}">
    <i>${icon('quiz')}</i><span><small>${r.code} · ${r.questions.length} câu${r.time ? ' · ' + r.time : ''}</small><strong>${r.title}</strong></span>
    <span class="round-status ${r.published ? 'released' : ''}">${roundStatus(r)}${score ? ' · ' + score.correct + '/' + score.answered : ''}</span>${icon('right')}</button>`
}
function historyList() {
  return `<div class="rounds">${learningRounds().some((r) => r.answers || r.time) ? '' : '<p>Chưa có Quiz đã tham gia.</p>'}${learningRounds()
    .filter((r) => r.answers || r.time)
    .map((r) => roundRow(r, 'history'))
    .join('')}</div>`
}
function roundDetail(s) {
  const r = learningRounds().find((x) => x.id === s.roundId)
  if (!r) return '<p class="empty">Không tìm thấy lượt Quiz.</p>'
  const i = s.detailIndex,
    q = r.questions[i],
    own = r.answers?.[i],
    score = personalScore(r)
  const buttons = `<div class="detail-pages">${tiny('detail-prev', 'Câu trước', 'left', i === 0 ? 'disabled' : '')}<b>Câu ${i + 1} / ${r.questions.length}</b>${tiny('detail-next', 'Câu sau', 'right', i === r.questions.length - 1 ? 'disabled' : '')}</div>`
  return `<div class="detail-title"><small>${r.code} · ${roundStatus(r)}${r.time ? ' · ' + r.time : ''}</small><h3>${r.title}</h3>
    ${score ? `<p>Kết quả cá nhân · ${score.correct}/${score.answered} câu đúng</p>` : ''}</div>${buttons}
    ${
      r.published
        ? personalAnswer(q, r.answers, i, r.questions)
        : r.answers
          ? `<section class="read-only"><h3>${q.title}</h3><p>Bạn đã chọn <b>${'ABCD'[own]} · ${q.options[own]}</b></p><p class="result-note">${icon('lock')} Chờ giảng viên công bố.</p></section>`
          : '<p class="empty">Bạn chưa nộp bài trong lượt Quiz này.</p>'
    }`
}
function utilities(s) {
  if (!s.utility) return ''
  const labels = {
    settings: 'Settings',
    members: 'Người tham gia',
    history: 'Quiz đã làm',
    'room-info': 'Thông tin phòng',
    'history-detail': 'Chi tiết bài đã làm'
  }
  const content =
    s.utility === 'settings'
      ? settings(s)
      : s.utility === 'members'
        ? membersList(s)
        : s.utility === 'history'
          ? historyList()
          : s.utility === 'room-info'
            ? roomInfo()
            : roundDetail(s)
  return `<div class="utility-layer ${s.utility === 'settings' ? 'is-menu' : ''}"><div class="utility-shade" data-action="close-utility"></div>
    <section data-utility="${s.utility}" class="utility-card ${s.utility === 'settings' ? 'settings-card' : ''}" role="dialog" aria-modal="true" aria-labelledby="utility-title">
      <div class="sheet-handle"></div><div class="utility-head">
      ${s.utility !== 'settings' ? tiny('utility-back', 'Quay lại', 'back') : ''}<h2 id="utility-title">${labels[s.utility]}</h2>${tiny('close-utility', 'Đóng tiện ích', 'close')}</div>
      <div class="utility-content">${content}</div></section></div>`
}
export { utilities, membersList }
