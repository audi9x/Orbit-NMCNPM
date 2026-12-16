import { icon } from './icons.js'
import { membersList } from './utilities.js'
import { roomRoute } from './product-data.js'
import { invitation, qrImage } from './invitation.js'
import { chatPanel, unread } from './class-chat.js'
import { liveModel, charts, leaders } from './reports.js'
import { room } from './model.js'
import { act, mark, brand, header, slide, titleOf } from './views.js'
import {
  escape,
  pad,
  slideData,
  count,
  reactionCounts,
  quizQuestions
} from './model.js'
function authShell(body) {
  return /* HTML */ `<main class="auth-shell join-shell">
    <div class="auth-card glass">
      <div class="auth-form">${brand()}${body}</div>
      <div class="auth-art">${slide(room().live)}</div>
    </div>
  </main>`
}
function rosterFields(r) {
  return `<div class="join-code-field">
    <label for="join-code">MSSV</label>
    <div class="join-code-anchor"><input id="join-code" name="code" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="join-options" aria-describedby="join-code-hint" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="32" placeholder="Nhập mã số sinh viên" required>
      <span class="join-check" hidden aria-hidden="true">${icon('check')}</span>
      <div class="join-popover" hidden><div id="join-options" role="listbox" aria-label="Sinh viên phù hợp"></div><p class="join-message" role="status" hidden></p></div>
    </div>
    <small id="join-code-hint" role="status">Nhập ít nhất 3 ký tự để tìm MSSV.</small>
  </div>
  <label for="join-fullname">Họ và tên<input id="join-fullname" name="name" readonly tabindex="-1" placeholder="Tự điền khi MSSV hợp lệ"><small>Thông tin từ danh sách lớp<span data-join-class>${r.className ? ' · ' + escape(r.className) : ''}</span></small></label>`
}
function join(s, r, mine) {
  const student = s.joinType === 'student' || r.allowGuests === false
  const fields =
    student && r.classId
      ? rosterFields(r)
      : `${student ? '<label>MSSV<input name="code" maxlength="32" placeholder="Nhập mã số sinh viên" required></label>' : ''}<label>${student ? 'Họ và tên' : 'Tên hiển thị'}<input name="name" maxlength="64" required></label>`
  return authShell(
    `<p class="crumb" data-join-room>Phòng #${escape(r.code || '1024')}</p><h1>Tham gia lớp</h1><p data-join-lesson>${escape(r.deckTitle || 'Khám phá Hệ Mặt Trời')} · Cô Minh Anh</p>${r.portable ? '<p class="fixture-note">Liên kết mở bản xem trước của slide được chia sẻ. Tiết học mô phỏng đồng bộ giữa các tab trên máy giảng viên.</p>' : ''}${mine ? `<div class="resume"><strong>${escape(mine.name)}</strong>${act('resume', 'Tiếp tục vào phòng', 'arrow', 'btn primary')}</div>` : `<div class="modes join-types">${act('join-student', 'Sinh viên', 'book', 'mode ' + (student ? 'selected' : ''), 'aria-pressed="' + student + '"')}${r.allowGuests !== false ? act('join-guest', 'Guest', 'user', 'mode ' + (!student ? 'selected' : ''), 'aria-pressed="' + !student + '"') : ''}</div><form id="join-form" class="field-form">${fields}<p id="join-error" class="error" role="alert"></p><button type="submit" class="btn primary"${student && r.classId ? ' disabled' : ''}>Tham gia phòng ${icon('arrow')}</button></form>`}`
  )
}
function fold(title, ic, contents, open = true, name = '') {
  return /* HTML */ `<details
    ${open ? 'open' : ''}
    class="fold glass"
    data-fold="${name}"
  >
    <summary>${icon(ic)} ${title}${icon('down')}</summary>
    <div>${contents}</div>
  </details>`
}
function separator(name, label, controls, vertical = false) {
  return `<div class="host-divider" role="separator" tabindex="0" data-split="${name}" aria-controls="${controls}" aria-label="${label}" aria-orientation="${vertical ? 'vertical' : 'horizontal'}" title="${label} · Kéo hoặc dùng phím mũi tên. Nhấp đúp để đặt lại."></div>`
}
function presenter(s, r) {
  const ids = r.deckSnapshot
      ? r.deckSnapshot.slides.map((x, i) => i + 1)
      : Object.keys(slideData).map(Number),
    at = ids.indexOf(r.live),
    next = ids[at + 1],
    source = r.deckSnapshot
  const tabs = [
    ['session', 'slides', 'Phiên'],
    ['chat', 'chat', 'Chat'],
    ['quiz', 'quiz', 'Quiz']
  ]
  const rail = `<div class="host-tabs" role="group" aria-label="Công cụ phiên">${tabs.map(([key, ic, label]) => act('host-tab', label + (key === 'chat' && unread(true) ? ` · ${unread(true)}` : ''), ic, 'tab ' + (s.hostTab === key ? 'active' : ''), `data-id="${key}" aria-pressed="${s.hostTab === key}"`)).join('')}</div>`
  const invite = invitation(r)
  const code = escape(r.code || '1024')
  const sessionTools = `<div class="host-tools">
    <div class="host-invite"><div class="host-room-name">${invite ? `<a href="${escape(invite.href)}" target="_blank" rel="noopener" title="Mở link tham gia">Phòng #${code}</a>` : `<strong>Phòng #${code}</strong>`}<span> · <b data-count>${count()}</b> người</span></div>
    <div class="host-invite-actions"><button type="button" class="btn" data-layout="qr">${icon('qr')}Hiện QR</button><button type="button" class="btn" data-layout="copy" ${invite ? '' : 'disabled'}>${icon('copy')}Copy link</button></div>
    ${r.className ? `<small>${escape(r.className)}</small>` : ''}</div>
    <div class="host-project-options"><h3>${icon('slides')} Trên Projector</h3>
    ${act('qr-stage', r.overlay?.kind === 'invitation' ? 'Trở về slide' : 'Chiếu QR lớn', 'qr')}
    <button type="button" data-action="qr-toggle" role="switch" aria-checked="${!!r.qr}" class="host-qr-switch"><span>QR ở chân slide</span><i></i></button></div>
    ${fold('Người tham gia', 'people', membersList(s, true), s.folds.members ?? false, 'members')}
    ${fold('Phản hồi nhanh', 'thumb', `<p>${reactionCounts(r.live).yes} đã hiểu · ${reactionCounts(r.live).no} chưa rõ</p>`, s.folds.reactions ?? false, 'reactions')}</div>`
  const quizTools = `<div class="host-tools"><div class="section-cap">Vành đai Sao Thổ · 2 câu</div><h3>${{ idle: 'Quiz chưa mở', open: 'Đang nhận bài', closed: 'Đã đóng Quiz', published: 'Đã chốt kết quả' }[r.quiz]}</h3>${r.quiz === 'idle' ? act('quiz-open', 'Mở Quiz', 'quiz', 'btn primary') : r.quiz === 'open' ? act('quiz-close', 'Đóng Quiz', 'check', 'btn primary') : act('guest-grant', r.guestResults ? 'Thu quyền xem cá nhân' : 'Công bố đáp án cho người học', 'people', 'btn primary')}${r.quiz !== 'idle' ? act('host-report', 'Xem thống kê riêng', 'chart') : ''}<hr><h3>Nội dung trên Projector</h3><p>${r.overlay ? { invitation: 'QR tham gia', top: 'Bảng xếp hạng', result: 'Biểu đồ', answer: 'Đáp án', prompt: 'Câu hỏi', quiz: 'Thông báo Quiz', question: 'Câu hỏi ẩn danh' }[r.overlay.kind] : 'Slide bài giảng'}</p>${r.quiz === 'open' ? act('share-quiz', 'Chiếu thông báo Quiz', 'quiz') + act('share-prompt', 'Chiếu câu hỏi', 'slides') : ''}${['closed', 'published'].includes(r.quiz) ? `<label class="p-label">Câu chiếu<select id="host-question"><option value="0">Câu 1</option><option value="1" ${s.qIndex === 1 ? 'selected' : ''}>Câu 2</option></select></label>${act('share-answer', 'Chiếu đáp án', 'check')}${act('share-results', 'Chiếu biểu đồ A/B/C/D', 'chart')}${act('share-top3', 'Chiếu Top 3', 'slides')}${act('share-top5', 'Chiếu Top 5', 'slides')}` : ''}${r.overlay ? act('hide-overlay', 'Trở lại slide', 'back') : ''}</div>`
  const outline = `<aside class="host-outline glass" id="host-outline" aria-label="Dàn ý"><div class="host-panel-heading"><h2>${icon('layers')}Dàn ý <small>${ids.length}</small></h2><button type="button" data-layout="outline" class="iconbtn" aria-label="Ẩn Dàn ý" title="Ẩn Dàn ý" aria-controls="host-outline" aria-expanded="true">${icon('left')}</button></div>
    <nav aria-label="Dàn ý">${ids.map((i) => `<button data-action="teach-slide" data-id="${i}" class="outline-row ${r.live === i ? 'on' : ''}" ${r.live === i ? 'aria-current="step"' : ''}><b>${pad(i)}</b><span>${titleOf(i)}</span></button>`).join('')}</nav></aside>`
  const sampleNotes = {
    1: 'Mời lớp xác định vị trí của Trái Đất trước khi đi xa hơn.',
    4: 'Mời lớp quan sát hướng của bóng đổ trước khi trả lời.',
    5: 'Hỏi lớp phần nào của vành đai đang che ánh sáng Mặt Trời.'
  }
  const notes = source
    ? source.notes?.[source.slides[at]?.slideId]
    : sampleNotes[r.live]
  const presetNames = [
    ['standard', 'Tiêu chuẩn'],
    ['focus', 'Tập trung'],
    ['prepare', 'Chuẩn bị']
  ]
  const title = escape(r.deckTitle || 'Khám phá Hệ Mặt Trời')
  return `<div class="presenter-room">${header(true)}
    <main class="workspace presenter host-studio">
      <div class="lesson-top"><button type="button" class="btn host-show-outline" data-layout="outline" aria-controls="host-outline" aria-expanded="false" title="Hiện Dàn ý">${icon('layers')}Dàn ý</button><h1 title="${title}">${title}</h1>
      <div class="host-presets" role="group" aria-label="Bố cục Presenter">${presetNames.map(([key, label]) => `<button type="button" data-preset="${key}">${label}</button>`).join('')}</div>
      <a class="btn primary" href="${roomRoute('projector')}" target="_blank" rel="noopener">${icon('full')}Mở Projector</a></div>
      <div class="host-grid">${outline}
        <section class="host-center" aria-label="Điều khiển bài giảng"><section class="host-frame glass">
          <div class="host-panel-heading"><h2>${icon('slides')}Slide hiện tại <small>${pad(r.live)} / ${pad(ids.length)}</small></h2>
          <div class="host-step">${act('teach-prev', 'Trước', 'left', 'btn', at === 0 ? 'disabled' : '')}${act('teach-next', 'Tiếp', 'right', 'btn', next ? '' : 'disabled')}</div></div>
          <div class="host-stage">${slide(r.live)}</div></section>
          ${separator('notes', 'Chiều cao ghi chú', 'host-notes')}
          <section class="host-notes glass" id="host-notes"><h2><button type="button" data-layout="notes" aria-controls="host-note-text">${icon('notes')}Ghi chú giảng viên${icon('down')}</button></h2>
          <div class="host-note-text" id="host-note-text" tabindex="0" data-slide="${r.live}">${escape(notes || 'Chưa có ghi chú cho slide này.')}</div></section></section>
        ${separator('rail', 'Chiều rộng cột phải', 'host-rail', true)}
        <aside class="host-rail" id="host-rail" aria-label="Công cụ phiên và slide kế tiếp">
          <section class="host-controls glass">${rail}${s.hostTab === 'chat' ? chatPanel(s, true) : s.hostTab === 'quiz' ? quizTools : sessionTools}</section>
          ${separator('preview', 'Chiều cao slide kế tiếp', 'host-next')}
          <section class="host-next glass" id="host-next" data-next="${next || ''}"><div class="host-panel-heading"><h2>${icon('slides')}Slide kế tiếp ${next ? `<small>${pad(next)}</small>` : ''}</h2>
          <button class="textbtn" type="button" data-layout="preview" ${next ? '' : 'disabled'}>${icon('full')}Xem lớn</button></div>
          <div class="host-stage">${next ? slide(next) : '<p class="host-end-slide">Đã đến slide cuối của bài giảng.</p>'}</div></section></aside>
      </div></main></div>`
}
function projector(s, r) {
  let content = ''
  const o = r.overlay,
    q = quizQuestions[o?.index || 0]
  if (o?.kind === 'invitation')
    return `<main class="projection-invite"><section><p>${escape(r.deckTitle || 'Khám phá Hệ Mặt Trời')}</p><h1>Tham gia lớp</h1><strong>Phòng #${escape(r.code || '1024')}</strong><p>Quét mã bằng camera trên điện thoại.</p></section>${qrImage(r)}</main>`
  if (o?.kind === 'question')
    content = `<h2>Câu hỏi từ lớp</h2><p>${escape(o.text)}</p>`
  if (o?.kind === 'quiz')
    content = '<h2>Quiz đang mở</h2><p>Trả lời trên thiết bị cá nhân.</p>'
  if (o?.kind === 'prompt')
    content = `<h2>${q.title}</h2><ol type="A">${q.options.map((x) => `<li>${escape(x)}</li>`).join('')}</ol>`
  if (o?.kind === 'answer')
    content = `<small>Đáp án · Câu ${o.index + 1}</small><h2>${'ABCD'[q.correct]} · ${q.options[q.correct]}</h2><p>${q.why}</p>`
  if (o?.kind === 'result') content = charts(liveModel(), o.index || 0, true)
  if (o?.kind === 'top')
    content = `<h2>Top ${o.limit} · Quiz</h2>${leaders(liveModel().rows, o.limit, true)}`
  return `<main class="projector ${r.qr ? '' : 'no-invitation'}"><div class="project-paper">${slide(r.live)}${content ? `<div class="projection-layer"><section class="project-overlay">${content}</section></div>` : ''}</div>${r.qr ? `<footer><strong>Phòng #${escape(r.code || '1024')}</strong><span>Quét để tham gia ${qrImage(r)}</span></footer>` : ''}</main>`
}
function statusScreen(s) {
  const m = {
    loading: ['Đang vào phòng', 'Đang lấy trạng thái của phiên.'],
    error: ['Không thể mở phòng', 'Kiểm tra kết nối rồi thử lại.'],
    ended: ['Phiên đã kết thúc', 'Bạn có thể đóng trang này.'],
    left: [
      'Bạn đã thoát phòng',
      'Danh tính trên trình duyệt này vẫn được giữ.'
    ],
    empty: ['Chưa có bài giảng', 'Thư viện mẫu hiện đang trống.']
  }[s.status]
  return /* HTML */ `<main class="status-card glass">
    ${mark()}
    <h1>${m[0]}</h1>
    <p>${m[1]}</p>
    ${s.status === 'ended' && s.view === 'presenter'
      ? '<a class="btn primary" href="?view=sessions">Xem lịch sử phiên</a>'
      : s.view === 'projector' && s.status === 'ended'
        ? ''
        : s.status === 'error'
          ? act('retry', 'Thử lại', 'arrow', 'btn primary')
          : s.status === 'left'
            ? act('rejoin', 'Vào lại phòng', 'arrow', 'btn primary')
            : s.status === 'empty'
              ? act('dashboard', 'Về thư viện', 'book', 'btn')
              : '<a href="review.html">Về danh mục bản mẫu</a>'}
  </main>`
}
export { join, presenter, projector, statusScreen }
