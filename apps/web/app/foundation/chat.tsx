'use client'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { historicalMessageEmoji, messageEmojis, type ChatMessage } from '@classroom/slides'
import type { DiscussionController } from './use-discussion'
import { Button, Overlay } from './ui'
import { Icon } from './icons'

const emojiNames = ['Thích', 'Trái tim', 'Cười', 'Ngạc nhiên', 'Vỗ tay']
const messageTime = new Intl.DateTimeFormat('vi-VN', { hour: '2-digit', minute: '2-digit' })
function Composer({
  chat,
  field,
  slideId,
  disabled,
  label,
}: {
  chat: DiscussionController
  field: string
  slideId: string
  disabled: boolean
  label: string
}) {
  const text = chat.drafts[field] || '',
    reply = field.startsWith('reply:'),
    privateTab = field === 'ask'
  const unavailable = disabled || chat.busy || !!chat.wait(reply ? 'reply' : privateTab ? 'ask' : 'post')
  const input = useRef<HTMLTextAreaElement>(null)
  const composing = useRef(false)
  return (
    <form
      className="chat-compose"
      onSubmit={(e) => {
        e.preventDefault()
        if (unavailable || composing.current || !text.trim()) return
        input.current?.focus({ preventScroll: true })
        chat.submit(
          field,
          reply
            ? { kind: 'reply', id: field.slice(6), text }
            : privateTab
              ? { kind: 'ask', slideId, text }
              : { kind: 'post', text }
        )
      }}
    >
      <label htmlFor={'write-' + field}>{label}</label>
      <div>
        <textarea
          ref={input}
          onCompositionStart={() => { composing.current = true }}
          onCompositionEnd={() => { composing.current = false }}
          onKeyDown={e => {
            const usingIME = composing.current || e.nativeEvent.isComposing || e.nativeEvent.keyCode === 229
            if (e.key !== 'Enter' || e.shiftKey || usingIME) return
            e.preventDefault()
            if (!e.repeat && !unavailable && text.trim()) e.currentTarget.form?.requestSubmit()
          }}
          id={'write-' + field}
          name="message"
          rows={reply ? 3 : 1}
          maxLength={400}
          required
          disabled={disabled}
          value={text}
          onChange={(e) => chat.edit(field, e.target.value)}
          placeholder={privateTab ? 'Nhập câu hỏi…' : 'Nhập tin nhắn…'}
        />
        <Button
          tone="primary"
          icon="send"
          type="submit"
          label={reply || privateTab ? 'Gửi riêng' : 'Gửi tin nhắn'}
          disabled={unavailable || !text.trim()}
        />
      </div>
    </form>
  )
}
export function DiscussionFeedback({ chat, scope = chat.tab }: { chat: DiscussionController; scope?: string }) {
  const failure = chat.failures[scope], kind = failure?.pending.cmd.kind, seconds = kind ? chat.wait(kind) : 0
  return (
    <>
      {chat.readError && (
        <p className="qa-error" role="alert">
          {chat.readError}{' '}
          <button type="button" onClick={chat.reload}>
            Tải lại
          </button>
        </p>
      )}
      {seconds > 0 && <p role="status" className="qa-error">Bạn gửi quá nhanh. Thử lại sau {seconds} giây.</p>}
      {kind && !seconds && (
        <p className={failure.reason ? 'qa-error' : 'retry-action'} role={failure.reason ? 'alert' : undefined}>
          {failure.reason}{' '}
          <button type="button" disabled={chat.busy} onClick={() => chat.retry(scope)}>
            {failure.reason ? 'Thử lại' : kind === 'react' || kind === 'quick' ? 'Thử lại biểu cảm' : kind === 'ask' || kind === 'reply' ? 'Gửi lại trao đổi riêng' : 'Gửi lại tin nhắn'}
          </button>
        </p>
      )}
    </>
  )
}
function MessageRow({
  m,
  chat,
  teacher,
  replies = [],
}: {
  m: ChatMessage
  chat: DiscussionController
  teacher: boolean
  replies?: ChatMessage[]
}) {
  const isQuestion = m.private && !m.parentId,
    view = chat.view!
  const [picking, setPicking] = useState<'hover' | 'open' | null>(null)
  const picker = useRef<HTMLSpanElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const disabled = chat.busy || !!chat.wait('react') || view.muted || (!teacher && !m.private && view.locked)
  useEffect(() => {
    if (!picking) return
    const outside = (e: PointerEvent) => {
      if (!picker.current?.contains(e.target as Node)) setPicking(null)
    }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [picking])
  const react = (emoji: string) => chat.act({ kind: 'react', id: m.id, emoji, on: !m.reactions[emoji]?.mine })
  return (
    <article className={m.parentId ? 'chat-row private-reply' : 'chat-row'} data-message={m.id}>
      <div>
        <b>{m.private && m.mine && !teacher ? 'Bạn' : m.name}</b>
        <time dateTime={m.at}>{messageTime.format(new Date(m.at))}</time>
        {m.pinned && <small>Đã ghim</small>}
      </div>
      <p>{m.text}</p>
      <footer>
        <span className="message-reactions" ref={picker}
          onPointerLeave={e => { if (e.pointerType === 'mouse' && picking === 'hover') setPicking(null) }}
          onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setPicking(null) }}
          onKeyDown={e => { if (e.key === 'Escape' && picking) { e.stopPropagation(); setPicking(null); trigger.current?.focus() } }}>
          <button type="button" className="reaction-trigger" ref={trigger} aria-label="Thêm biểu cảm" aria-expanded={!!picking}
            onPointerEnter={e => { if (e.pointerType === 'mouse' && !disabled && !picking) setPicking('hover') }}
            disabled={disabled} onClick={() => setPicking(picking === 'open' ? null : 'open')}>☺<span aria-hidden="true">+</span></button>
          {picking && <span role="group" aria-label="Chọn biểu cảm" className="reaction-picker">
            {messageEmojis.map((emoji, i) => <button type="button" key={emoji} aria-label={emojiNames[i]}
              aria-pressed={!!m.reactions[emoji]?.mine} disabled={disabled} onClick={() => {
                react(emoji); setPicking(null); trigger.current?.focus()
              }}>{emoji}</button>)}
          </span>}
        </span>
        {[...messageEmojis,historicalMessageEmoji].filter(emoji => m.reactions[emoji]?.count > 0).map((emoji) => (
          <button
            type="button"
            key={emoji}
            aria-label={'Thả ' + emoji}
            aria-pressed={!!m.reactions[emoji]?.mine}
            disabled={disabled || (emoji === historicalMessageEmoji && !m.reactions[emoji].mine)}
            onClick={() => react(emoji)}
          >
            {emoji} {m.reactions[emoji]?.count || 0}
          </button>
        ))}
        {teacher && !m.private && (
          <button
            type="button"
            disabled={chat.busy}
            onClick={() => chat.act({ kind: 'pin', id: m.id, on: !m.pinned })}
          >
            {m.pinned ? 'Bỏ ghim' : 'Ghim'}
          </button>
        )}
        {teacher && isQuestion && (
          <>
            <button type="button" onClick={() => chat.setReplyTo(m.id)}>
              Trả lời riêng
            </button>
            <button
              type="button"
              disabled={chat.busy}
              onClick={() =>
                chat.act(
                  view.projected === m.id ? { kind: 'unproject' } : { kind: 'project', id: m.id }
                )
              }
            >
              {view.projected === m.id ? 'Ngừng chiếu' : 'Chiếu ẩn danh'}
            </button>
          </>
        )}
        {(teacher || m.mine) && (
          <button
            type="button"
            disabled={chat.busy}
            onClick={() => chat.act({ kind: 'delete', id: m.id })}
          >
            Xóa
          </button>
        )}
      </footer>
      {replies.map((r) => (
        <MessageRow key={r.id} m={r} chat={chat} teacher={teacher} />
      ))}
    </article>
  )
}
export function ChatPanel({
  chat,
  teacher = false,
  mobile = false,
  onClose,
  slideId,
  unreadRoom = 0,
  unreadPrivate = 0,
}: {
  chat: DiscussionController
  teacher?: boolean
  mobile?: boolean
  onClose?: () => void
  slideId: string
  unreadRoom?: number
  unreadPrivate?: number
}) {
  const panel = useRef<HTMLElement>(null),
    log = useRef<HTMLDivElement>(null),
    atBottom = useRef(true),
    composing = useRef(false)
  const view = chat.view,
    privateTab = chat.tab === 'private'
  const messages = (view?.messages || []).filter((m) => m.private === privateTab),
    threads = new Map<string, ChatMessage[]>()
  for (const m of messages)
    if (m.parentId) {
      const list = threads.get(m.parentId) || []
      list.push(m)
      threads.set(m.parentId, list)
    }
  useLayoutEffect(() => {
    const el = log.current
    if (el && atBottom.current) el.scrollTop = el.scrollHeight
  }, [view, privateTab])
  useLayoutEffect(() => {
    if (!mobile) return
    panel.current?.querySelector<HTMLButtonElement>('[aria-label="Đóng Chat"]')?.focus({ preventScroll: true })
  }, [mobile])
  useEffect(() => {
    atBottom.current = true
    if (log.current) log.current.scrollTop = log.current.scrollHeight
  }, [privateTab])
  return (
    <aside
      className={'qa-panel live-chat' + (teacher ? ' host-chat' : '')}
      aria-label="Chat tương tác"
      role={mobile ? 'dialog' : undefined}
      aria-modal={mobile || undefined}
      ref={panel}
      onCompositionStart={() => {
        composing.current = true
      }}
      onCompositionEnd={() => {
        composing.current = false
      }}
      onKeyDown={(e) => {
        if (!mobile || composing.current || e.nativeEvent.isComposing) return
        if (e.key === 'Escape') {
          e.preventDefault()
          onClose?.()
        }
        if (e.key === 'Tab') {
          const items = panel.current!.querySelectorAll<HTMLElement>(
            'button:not(:disabled),textarea:not(:disabled)'
          )
          if (e.shiftKey && document.activeElement === items[0]) {
            e.preventDefault()
            items[items.length - 1]?.focus()
          } else if (!e.shiftKey && document.activeElement === items[items.length - 1]) {
            e.preventDefault()
            items[0]?.focus()
          }
        }
      }}
    >
      <div className="side-title">
        <div className="panel-icon">
          <Icon name="chat" />
        </div>
        <h2>Chat</h2>
        {!teacher && <Button icon="close" label="Đóng Chat" onClick={onClose} />}
      </div>
      <div className="chat-tabs">
        {(['room', 'private'] as const).map((t) => {
          const text = t === 'room' ? 'Chat phòng' : 'Hỏi riêng'
          const count = t === 'room' ? unreadRoom : unreadPrivate
          return (
            <button
              type="button"
              key={t}
              aria-label={text}
              className={'tab ' + (chat.tab === t ? 'active' : '')}
              aria-pressed={chat.tab === t}
              onClick={() => chat.setTab(t)}
            >
              {text}
              {count > 0 && chat.tab !== t && (
                <span
                  className={'uf-unread-dot' + (t === 'private' ? ' is-urgent' : '')}
                  aria-hidden="true"
                >
                  {count}
                </span>
              )}
            </button>
          )
        })}
      </div>
      {teacher && !privateTab && view && (
        <button
          type="button"
          className="lock-chat"
          disabled={chat.busy}
          onClick={() => chat.act({ kind: 'lock', on: !view.locked })}
        >
          {view.locked ? 'Mở lại Chat' : 'Tạm khóa Chat phòng'}
        </button>
      )}
      <div
        className="chat-log"
        role="log"
        ref={log}
        onScroll={(e) => {
          const n = e.currentTarget
          atBottom.current = n.scrollHeight - n.clientHeight - n.scrollTop < 24
        }}
      >
        {privateTab && (
          <p className="privacy-hint">
            <Icon name="lock" /> Trao đổi riêng với giảng viên. Giảng viên có thể chọn chiếu nội
            dung câu hỏi ẩn danh.
          </p>
        )}
        {!view ? (
          <p>Đang tải trao đổi…</p>
        ) : !messages.length ? (
          <p>{privateTab ? 'Chưa có câu hỏi riêng.' : 'Chưa có tin nhắn.'}</p>
        ) : (
          messages
            .filter((m) => !m.parentId)
            .map((m) => (
              <MessageRow
                key={m.id}
                m={m}
                chat={chat}
                teacher={teacher}
                replies={threads.get(m.id)}
              />
            ))
        )}
      </div>
      <DiscussionFeedback chat={chat} />
      {!(teacher && privateTab) && (
        <Composer
          chat={chat}
          field={privateTab ? 'ask' : 'post'}
          slideId={slideId}
          disabled={!view || view.muted || (!teacher && !privateTab && view.locked)}
          label={
            view?.muted
              ? 'Giảng viên đã tạm tắt tương tác của bạn'
              : !teacher && !privateTab && view?.locked
                ? 'Chat phòng đang tạm khóa'
                : privateTab
                  ? 'Câu hỏi riêng'
                  : 'Tin nhắn cho phòng'
          }
        />
      )}
      {teacher && privateTab && chat.replyTo && messages.some((m) => m.id === chat.replyTo) && (
        <Overlay title="Trả lời người học" onClose={() => chat.setReplyTo('')}>
          <p>{messages.find((m) => m.id === chat.replyTo)?.text}</p>
          <Composer
            chat={chat}
            field={'reply:' + chat.replyTo}
            slideId={slideId}
            disabled={false}
            label="Phản hồi riêng"
          />
          <DiscussionFeedback chat={chat} scope={'reply:' + chat.replyTo} />
        </Overlay>
      )}
    </aside>
  )
}
