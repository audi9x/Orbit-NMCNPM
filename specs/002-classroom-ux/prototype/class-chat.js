import { icon } from './icons.js'
import {
  get,
  put,
  scope,
  id,
  identityId,
  myIdentity,
  escape,
  questions,
  myQuestions,
  sampleThread,
  room,
  changeRoom,
  addQuestion,
  review,
  lock
} from './model.js'
const seedMessages = [
  {
    id: 'room-welcome',
    owner: 'host',
    name: 'Minh Anh',
    text: 'Các em có thể đặt câu hỏi ở đây khi theo dõi bài giảng.',
    time: '09:40',
    pinned: true,
    reactions: { '👍': ['sample-1', 'sample-2'] }
  },
  {
    id: 'room-hello',
    owner: 'sample-1',
    name: 'Khánh Linh',
    text: 'Em đã vào phòng và nhìn thấy slide rồi ạ.',
    time: '09:42',
    pinned: false,
    reactions: { '👍': ['sample-2'] }
  }
]
const messages = () => get(localStorage, scope('messages'), seedMessages)
const currentId = (teacher) => (teacher ? 'host' : identityId())
const unread = (teacher = false) =>
  messages().filter(
    (m) =>
      m.owner !== currentId(teacher) &&
      !get(sessionStorage, scope('chat-seen-' + currentId(teacher)), [
        'room-welcome'
      ]).includes(m.id)
  ).length
function chatPanel(s, teacher = false) {
  const mine = currentId(teacher),
    privateTab = s.chatTab === 'private',
    locked = room().chatLocked
  const rows = messages()
  if (!privateTab)
    put(
      sessionStorage,
      scope('chat-seen-' + mine),
      rows.map((x) => x.id)
    )
  const btn = (action, text, id = '', cls = '') =>
    `<button type="button" class="${cls}" data-action="${action}" data-id="${escape(id)}">${text}</button>`
  const publicRows = [...rows]
    .sort((a, b) => Number(b.pinned) - Number(a.pinned))
    .map(
      (m) =>
        `<article class="chat-row"><div><b>${escape(m.name)}</b><time>${escape(m.time)}</time>${m.pinned ? '<small>Đã ghim</small>' : ''}</div><p>${escape(m.text)}</p><footer>${['👍', '💡'].map((emoji, j) => `<button type="button" aria-label="Thả ${emoji}" aria-pressed="${(m.reactions?.[emoji] || []).includes(mine)}" data-action="msg-react" data-id="${escape(m.id)}" data-emoji="${j}">${emoji} ${m.reactions?.[emoji]?.length || 0}</button>`).join('')}${teacher ? btn('msg-pin', m.pinned ? 'Bỏ ghim' : 'Ghim', m.id) : ''}${teacher || m.owner === mine ? btn('msg-delete', 'Xóa', m.id) : ''}</footer></article>`
    )
    .join('')
  const qs = teacher ? [sampleThread, ...questions()] : myQuestions()
  const privateRows =
    `<p class="privacy-hint">${icon('lock')} Chỉ người gửi và giảng viên xem được.</p>` +
    qs
      .map(
        (q) =>
          `<article class="chat-row"><div><b>${teacher ? escape(q.id === 'example' ? 'Người học mẫu' : q.name) : 'Bạn'}</b><time>${escape(q.time)}</time></div><p>${escape(q.text)}</p>${q.reply ? `<p class="private-reply"><b>Minh Anh</b> · ${escape(q.reply)}</p>` : ''}${teacher ? `<footer>${btn('reply', 'Trả lời riêng', q.id)}${btn('share-question', 'Chiếu ẩn danh', q.id)}</footer>` : ''}</article>`
      )
      .join('')
  return `<aside class="qa-panel live-chat ${teacher ? 'host-chat' : ''}" aria-label="Chat tương tác" ${!teacher && s.small ? 'role="dialog" aria-modal="true"' : ''}><div class="side-title"><div class="panel-icon">${icon('chat')}</div><h2>Chat</h2>${teacher ? '' : '<button type="button" class="iconbtn" data-action="close-panel" aria-label="Đóng Chat">' + icon('close') + '</button>'}</div><div class="chat-tabs">${btn('chat-public', 'Chat phòng', '', 'tab ' + (!privateTab ? 'active' : ''))}${btn('chat-private', 'Hỏi riêng', '', 'tab ' + (privateTab ? 'active' : ''))}</div>${teacher && !privateTab ? btn('msg-lock', locked ? 'Mở lại Chat' : 'Tạm khóa Chat phòng', '', 'lock-chat') : ''}<div class="chat-log" role="log">${privateTab ? privateRows : publicRows || '<p>Chưa có tin nhắn.</p>'}</div>${privateTab && teacher ? '' : `<form id="chat-form" class="chat-compose"><label for="chat-text">${privateTab ? 'Câu hỏi riêng' : locked && !teacher ? 'Chat phòng đang tạm khóa' : 'Tin nhắn cho phòng'}</label><div><textarea id="chat-text" name="message" rows="1" maxlength="400" required ${!privateTab && locked && !teacher ? 'disabled' : ''} placeholder="Nhập ${privateTab ? 'câu hỏi' : 'tin nhắn'}…">${escape((privateTab ? s.privateDraft : s.publicDraft) || '')}</textarea><button class="btn primary" aria-label="${privateTab ? 'Gửi riêng' : 'Gửi tin nhắn'}" ${!privateTab && locked && !teacher ? 'disabled' : ''}>${icon('send')}</button></div></form>`}</aside>`
}
async function chatAction(action, button, s, teacher) {
  if (action === 'chat-private' || action === 'chat-public') {
    s.chatTab = action.slice(5)
    return true
  }
  if (action === 'msg-lock' && teacher) {
    changeRoom({ chatLocked: !room().chatLocked })
    return true
  }
  if (!['msg-react', 'msg-pin', 'msg-delete'].includes(action)) return false
  await lock(scope('chat-write'), () => {
    const rows = messages(),
      at = rows.findIndex((m) => m.id === button.dataset.id)
    if (at < 0) return
    const m = rows[at],
      who = currentId(teacher)
    if (action === 'msg-react') {
      const emoji = ['👍', '💡'][Number(button.dataset.emoji)]
      if (!emoji) return
      const set = new Set(m.reactions?.[emoji] || [])
      if (set.has(who)) set.delete(who)
      else set.add(who)
      m.reactions = { ...m.reactions, [emoji]: [...set] }
    } else if (action === 'msg-pin' && teacher) m.pinned = !m.pinned
    else if (action === 'msg-delete' && (teacher || m.owner === who))
      rows.splice(at, 1)
    put(localStorage, scope('messages'), rows)
  })
  return true
}
async function sendChat(s, teacher, text) {
  if (!text || s.status === 'offline') return false
  if (s.chatTab === 'private') {
    if (teacher) return false
    addQuestion(text, review() || room().live)
    s.privateDraft = ''
    return true
  }
  return lock(scope('chat-write'), () => {
    if (room().chatLocked && !teacher) return false
    put(localStorage, scope('messages'), [
      ...messages(),
      {
        id: id(),
        owner: currentId(teacher),
        name: teacher ? 'Minh Anh' : myIdentity()?.name || 'Người học mẫu',
        text,
        time: new Date().toLocaleTimeString('vi', {
          hour: '2-digit',
          minute: '2-digit'
        }),
        pinned: false,
        reactions: {}
      }
    ])
    s.publicDraft = ''
    return true
  })
}
export { chatPanel, chatAction, sendChat, unread }
