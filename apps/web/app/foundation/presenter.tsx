'use client'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import {quickEmojis,type Snapshot} from '@classroom/slides'
import {ChatPanel, DiscussionFeedback} from './chat'
import {useHostQuiz,HostQuizTools,HostQuizDialogs} from '../quiz/host'
import {useDiscussion} from './use-discussion'
import {useSessionNotes} from './session-notes'
import { Icon } from './icons'
import {
  Brand,
  Button,
  Invite,
  loopbackHostname,
  Nav,
  Overlay,
  Stage,
  State,
  Status,
} from './ui'
import {
  Splitter,
  usePresenterLayout,
  useWorkspaceSizes,
  type Preset,
} from './presenter-layout'

type Props = {
  view: Snapshot
  discussionEpoch:number
  quizEpoch:number
  deckTitle: string
  busy: boolean
  status: string
  error: string
  ticket: string
  onSelect: (id: string) => void
  onScreen: () => void
  onQR: () => void
  onEnd: () => void
}
const modes: [Preset, string][] = [
  ['standard', 'Tiêu chuẩn'],
  ['focus', 'Tập trung'],
  ['prepare', 'Chuẩn bị'],
]
function formatDuration(ms: number) {
  const sec = Math.max(0, Math.floor(ms / 1000)),
    h = Math.floor(sec / 3600),
    m = Math.floor((sec % 3600) / 60),
    s = sec % 60
  const mm = String(m).padStart(2, '0'),
    ss = String(s).padStart(2, '0')
  return h > 0 ? `${String(h).padStart(2, '0')}:${mm}:${ss}` : `${mm}:${ss}`
}
function useElapsedSession(opened?: string) {
  const fallback = useRef(Date.now())
  const [text, setText] = useState('00:00')
  useEffect(() => {
    const parsed = opened ? new Date(opened).getTime() : NaN
    const base = Number.isFinite(parsed) ? parsed : fallback.current
    const tick = () => setText(formatDuration(Date.now() - base))
    tick()
    const id = window.setInterval(tick, 1000)
    return () => clearInterval(id)
  }, [opened])
  return text
}
export function PresenterWorkspace({
  view: v,
  discussionEpoch,
  quizEpoch,
  deckTitle,
  busy,
  status,
  error,
  ticket,
  onSelect,
  onScreen,
  onQR,
  onEnd,
}: Props) {
  const { layout, preset, patch, defaults } = usePresenterLayout()
  const quiz=useHostQuiz(v.sid,quizEpoch,v.controlVersion)
  const notes=useSessionNotes(v.sid,v.currentSlideId,v.notes??'')
  const [tab, setTab] = useState('Phiên')
  const chat=useDiscussion(v.sid,'presenter',discussionEpoch)
  const [seenChat, setSeenChat] = useState<Set<string>>(() => new Set())
  const [overlay, setOverlay] = useState<
    'preview' | 'notes' | 'end' | 'invite' | null
  >(null)
  const elapsed = useElapsedSession(quiz.report.data?.session.opened)
  const outline = v.outline || []
  const index = outline.findIndex((s) => s.slideId === v.currentSlideId)
  useEffect(() => {
    if (tab === 'Chat' && chat.view) {
      const visibleIds = chat.view.messages
        .filter((m) => m.private === (chat.tab === 'private'))
        .map((m) => m.id)
      if (visibleIds.some((msgId) => !seenChat.has(msgId)))
        setSeenChat((old) => new Set([...old, ...visibleIds]))
    }
  }, [tab, chat.view, chat.tab, seenChat])
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (
        busy ||
        overlay ||
        quiz.editing ||
        quiz.stats ||
        chat.replyTo ||
        e.defaultPrevented ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        e.shiftKey ||
        e.isComposing ||
        e.keyCode === 229 ||
        document.querySelector('dialog[open]')
      )
        return
      const target = e.target as Element | null
      if (
        target?.closest(
          'input, textarea, select, [contenteditable="true"], [role="separator"], dialog'
        )
      )
        return
      if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        if (index >= 0 && index + 1 < outline.length) {
          e.preventDefault()
          onSelect(outline[index + 1].slideId)
        }
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        if (index > 0) {
          e.preventDefault()
          onSelect(outline[index - 1].slideId)
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [busy, overlay, quiz.editing, quiz.stats, chat.replyTo, index, outline, onSelect])
  const unreadRoom =
    chat.view?.messages.filter((m) => !m.private && !m.mine && !seenChat.has(m.id))
      .length || 0
  const unreadPrivate =
    chat.view?.messages.filter((m) => m.private && !m.mine && !seenChat.has(m.id))
      .length || 0
  const unreadTotal = unreadRoom + unreadPrivate
  const slideQuick = chat.view?.quick?.[v.currentSlideId] || {},
    understoodCount = slideQuick['👍'] || 0,
    confusedCount = slideQuick['😮'] || 0,
    extraQuick = (['❤️', '👏', '😂'] as const).filter(
      (e) => (slideQuick[e] || 0) > 0
    ),
    isConfused =
      confusedCount >= 2 || (confusedCount >= 1 && confusedCount > understoodCount)
  const loopbackHost = loopbackHostname(v.joinUrl)
  const { grid, sizes } = useWorkspaceSizes(layout, defaults)
  const style = {
    ...sizes.css,
    '--outline-size': layout.outline ? 'clamp(156px, 13.8vw, 240px)' : '0px',
    '--rail-size': layout.rail + '%',
    '--preview-size': layout.preview + '%',
    '--notes-size': layout.notes ? layout.noteSize + '%' : '38px',
    '--notes-gap': layout.notes ? '12px' : '6px',
  } as CSSProperties
  return (
    <div className="uf">
      <main
        className="uf-presenter presenter-room"
        data-host-outline={layout.outline}
        style={style}
      >
        <header className="uf-top room-header">
          <div className="head-inner">
            <div className="room-id">
              <span className="uf-mark">
                <Icon name="room" />
              </span>
              <strong>Phiên trình chiếu</strong>
            </div>
            <i className="head-line" aria-hidden="true" />
            <span className="people" title="Số người học trực tuyến, mỗi người được tính một lần">
              <Icon name="people" />
              Trực tuyến {quiz.report.data?.online??'—'}
            </span>
            <Status text={status} />
            <span className="host-timer" title="Thời lượng phiên học">
              <Icon name="clock" />
              {elapsed}
            </span>
            <div
              className={'host-pulse' + (isConfused ? ' is-confused' : '')}
              role="status"
              aria-label="Biểu cảm trên slide hiện tại"
            >
              <span className="host-pulse-stat" title="Sinh viên hiểu bài">
                👍 {understoodCount}
              </span>
              <span
                className={
                  'host-pulse-stat' + (confusedCount > 0 ? ' has-confused' : '')
                }
                title="Sinh viên chưa rõ"
              >
                😮 {confusedCount}
              </span>
              {extraQuick.map((e) => (
                <span key={e} className="host-pulse-stat">
                  {e} {slideQuick[e]}
                </span>
              ))}
              {isConfused && (
                <strong className="host-pulse-alert">
                  Chưa rõ: {confusedCount}
                  <span className="host-pulse-hint"> · Giải thích thêm?</span>
                </strong>
              )}
            </div>
            <div className="uf-actions">
              <Button
                tone="danger"
                icon="exit"
                onClick={() => setOverlay('end')}
                disabled={busy}
              >
                Kết thúc phiên
              </Button>
            </div>
          </div>
        </header>
        <div className="workspace presenter host-studio">
          <div className="uf-host-title lesson-top">
            <div className="uf-host-name">
              {!layout.outline && (
                <Button
                  icon="panel"
                  label="Hiện dàn ý"
                  aria-expanded={false}
                  onClick={() => patch({ outline: true })}
                >
                  Dàn ý
                </Button>
              )}
              <h1>{deckTitle || 'Bàn giảng viên'}</h1>
              {v.className && <small>{v.className}</small>}
            </div>
            <div className="uf-actions">
              <div
                className="uf-segment host-presets"
                role="group"
                aria-label="Bố cục Presenter"
              >
                {modes.map(([key, title]) => (
                  <Button
                    key={key}
                    aria-pressed={layout.preset === key}
                    onClick={() => preset(key)}
                  >
                    {title}
                  </Button>
                ))}
              </div>
              <Button
                tone="primary"
                icon="slides"
                disabled={busy}
                onClick={onScreen}
              >
                Mở màn chiếu
              </Button>
            </div>
          </div>
          {error && (
            <p className="uf-notice" role="alert">
              {error}
            </p>
          )}
          {ticket && (
            <a
              className="uf-ticket"
              href={ticket}
              target="_blank"
              rel="noopener noreferrer"
            >
              Đi tới màn chiếu ↗
            </a>
          )}
          <div ref={grid} className="uf-host-grid host-grid">
            <aside
              className="uf-outline uf-card host-outline glass"
              hidden={!layout.outline}
            >
              <div className="uf-panel-head host-panel-heading">
                <h2>
                  <Icon name="layers" />
                  Dàn ý <small>{outline.length}</small>
                </h2>
                <Button
                  tone="quiet"
                  icon="left"
                  label="Ẩn dàn ý"
                  aria-expanded={true}
                  onClick={() => patch({ outline: false })}
                />
              </div>
              <Nav label="Dàn ý">
                {outline.map((s, i) => (
                  <Button
                    key={s.slideId}
                    className={
                      s.slideId === v.currentSlideId
                        ? 'outline-row on'
                        : 'outline-row'
                    }
                    aria-current={
                      s.slideId === v.currentSlideId ? 'step' : undefined
                    }
                    disabled={busy}
                    onClick={() => onSelect(s.slideId)}
                  >
                    <span className="uf-number">
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    <span className="outline-title">{s.title}</span>
                  </Button>
                ))}
              </Nav>
            </aside>
            <section className="uf-host-center host-center">
              <div className="uf-now uf-card host-frame glass">
                <div className="uf-panel-head host-panel-heading">
                  <h2>
                    <Icon name="slides" />
                    Slide hiện tại{' '}
                    <small>
                      {String(index + 1).padStart(2, '0')} /{' '}
                      {String(outline.length).padStart(2, '0')}
                    </small>
                  </h2>
                  <div className="uf-step host-step">
                    <span
                      className="host-kbd-group"
                      aria-hidden="true"
                      title="Phím tắt hoặc bút trình chiếu: ← / →, PageUp / PageDown"
                    >
                      <span className="host-kbd-label">Phím</span>
                      <kbd className="host-kbd">
                        <Icon name="left" />
                      </kbd>
                      <kbd className="host-kbd">
                        <Icon name="right" />
                      </kbd>
                    </span>
                    <Button
                      icon="left"
                      label="Slide trước"
                      disabled={busy || index <= 0}
                      onClick={() => onSelect(outline[index - 1].slideId)}
                    >
                      Trước
                    </Button>
                    <Button
                      icon="right"
                      label="Slide tiếp"
                      disabled={
                        busy || index < 0 || index + 1 >= outline.length
                      }
                      onClick={() => onSelect(outline[index + 1].slideId)}
                    >
                      Tiếp
                    </Button>
                  </div>
                </div>
                <Stage
                  className="host-stage"
                  label="Slide hiện tại"
                  media={{ sid: v.sid, role: 'presenter' }}
                  slide={v.slide}
                />
              </div>
              {layout.notes ? (
                <Splitter
                  label="Chiều cao ghi chú"
                  axis="y"
                  reversed
                  value={sizes.notes}
                  bounds={sizes.notesBounds}
                  reset={() => patch({ noteSize: defaults.noteSize })}
                  onChange={(noteSize) => patch({ noteSize })}
                />
              ) : (
                <div />
              )}
              <section className="uf-card uf-notes host-notes glass">
                <div className="uf-panel-head host-panel-heading">
                  <h2>
                    <Icon name="notes" />
                    Ghi chú giảng viên
                  </h2>
                  <div>
                    <Button
                      tone="quiet"
                      icon="full"
                      label="Mở rộng ghi chú"
                      onClick={() => setOverlay('notes')}
                    />
                    <Button
                      tone="quiet"
                      icon="down"
                      label={layout.notes ? 'Thu gọn ghi chú' : 'Hiện ghi chú'}
                      aria-expanded={layout.notes}
                      onClick={() => patch({ notes: !layout.notes })}
                    />
                  </div>
                </div>
                {layout.notes && notes}
              </section>
            </section>
            <Splitter
              label="Chiều rộng cột phải"
              axis="x"
              reversed
              value={sizes.rail}
              bounds={sizes.railBounds}
              reset={() =>
                patch({ rail: defaults.rail, preview: defaults.preview })
              }
              onChange={(rail) => patch(sizes.resizeRail(rail))}
            />
            <aside className="uf-rail host-rail">
              <section className="uf-card uf-session host-controls glass">
                <div
                  className="uf-tabs host-tabs"
                  role="group"
                  aria-label="Công cụ phòng"
                >
                  {(['Phiên', 'Chat', 'Quiz'] as const).map((x) => (
                    <Button
                      key={x}
                      label={x}
                      icon={
                        x === 'Phiên'
                          ? 'slides'
                          : x === 'Chat'
                            ? 'chat'
                            : 'quiz'
                      }
                      aria-pressed={tab === x}
                      onClick={() => setTab(x)}
                    >
                      {x}
                      {x === 'Chat' && unreadTotal > 0 && (
                        <span
                          className={
                            'uf-unread-dot' +
                            (unreadPrivate > 0 ? ' is-urgent' : '')
                          }
                          aria-hidden="true"
                        >
                          {unreadTotal}
                        </span>
                      )}
                    </Button>
                  ))}
                </div>
                {tab==='Chat'?<ChatPanel teacher chat={chat} slideId={v.currentSlideId} unreadRoom={unreadRoom} unreadPrivate={unreadPrivate}/>:<div className="uf-session-body host-tools">
                  {tab === 'Phiên' ? (
                    <>
                      {v.joinUrl && (
                        <div className="host-invite">
                          <div className="host-room-name">
                            <a
                              href={v.joinUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label="Link tham gia"
                            >
                              {v.className || 'Phòng mở'}
                            </a>
                          </div>
                          <div className="host-invite-actions">
                            <Button
                              icon="qr"
                              onClick={() => setOverlay('invite')}
                            >
                              Xem mã QR
                            </Button>
                            <Invite url={v.joinUrl} compact />
                          </div>
                          {loopbackHost && (
                            <small className="host-lan-warning">
                              Lưu ý LAN: Link mời đang dùng {loopbackHost} — điện thoại ngoài cần cấu hình CLASS_ORIGIN theo IP Wi-Fi cùng mạng.
                            </small>
                          )}
                        </div>
                      )}
                      <div className="host-project-options">
                        <h3>
                          <Icon name="slides" />
                          Trên Projector
                        </h3>
                        <Button icon="qr" disabled={quiz.action.busy||!quiz.report.data} onClick={()=>quiz.scene(quiz.report.data?.scene==='qr'?'slide':'qr')}>
                          {quiz.report.data?.scene==='qr'?'Trở lại slide':'Chiếu QR lớn'}
                        </Button>
                        <button
                          type="button"
                          className="host-qr-switch"
                          aria-pressed={!!v.qrVisible}
                          aria-label={
                            v.qrVisible
                              ? 'Ẩn QR trên màn chiếu'
                              : 'Hiện QR trên màn chiếu'
                          }
                          disabled={busy}
                          onClick={onQR}
                        >
                          <span>QR ở chân slide</span>
                          <i aria-hidden="true" />
                        </button>
                      </div>
                      <div className="uf-pending-folds">
                        <details className="fold glass"><summary>Người tham gia</summary>
                          {chat.view?.members?.map(p=><div key={p.id} className="chat-member"><span>{p.name}</span><button type="button" disabled={chat.busy} onClick={()=>chat.act({kind:'mute',id:p.id,on:!p.muted})}>{p.muted?'Bỏ tắt tiếng':'Tắt tiếng'}</button></div>)}
                          {!chat.view?.members?.length&&<p>Chưa có người tham gia.</p>}
                          <DiscussionFeedback chat={chat} scope="moderation" />
                        </details>
                        {quickEmojis.some(e => chat.view?.quick?.[v.currentSlideId]?.[e]) && (
                          <details className="fold glass"><summary>Phản hồi đã ghi nhận trên slide</summary>
                            <div className="host-emoji-counts">{quickEmojis.filter(e => chat.view?.quick?.[v.currentSlideId]?.[e]).map(e =>
                              <span key={e}>{e} {chat.view?.quick?.[v.currentSlideId]?.[e]}</span>)}</div>
                          </details>
                        )}
                      </div>
                    </>
                  ) : (
                    <HostQuizTools quiz={quiz}/>
                  )}
                </div>}
              </section>
              <Splitter
                label="Chiều cao preview"
                axis="y"
                reversed
                value={sizes.preview}
                bounds={sizes.previewBounds}
                reset={() => patch({ preview: defaults.preview })}
                onChange={(preview) => patch({ preview })}
              />
              <section className="uf-card uf-next host-next glass">
                <div className="uf-panel-head host-panel-heading">
                  <h2>
                    <Icon name="slides" />
                    Slide kế tiếp{' '}
                    {v.nextSlide && (
                      <small>{String(index + 2).padStart(2, '0')}</small>
                    )}
                  </h2>
                  <Button
                    tone="quiet"
                    icon="full"
                    label="Xem lớn slide kế tiếp"
                    disabled={!v.nextSlide}
                    onClick={() => setOverlay('preview')}
                  >
                    Xem lớn
                  </Button>
                </div>
                <Stage
                  className="host-stage"
                  label="Bản xem trước"
                  media={{ sid: v.sid, role: 'presenter' }}
                  slide={v.nextSlide}
                >
                  <State title="Đã hết bài" />
                </Stage>
              </section>
            </aside>
          </div>
        </div>
        <div className="uf-host-small">
          <Brand />
          <State
            title="Mở Presenter trên máy tính"
            detail="Bàn điều khiển cần màn hình rộng để xem đồng thời slide, ghi chú và công cụ phiên."
          />
        </div>
        {overlay === 'invite' && v.joinUrl && (
          <Overlay title="QR tham gia phiên" onClose={() => setOverlay(null)}>
            <Invite url={v.joinUrl} showLanHint />
          </Overlay>
        )}
        {overlay === 'preview' && v.nextSlide && (
          <Overlay
            kind="slide-preview"
            title="Slide kế tiếp"
            onClose={() => setOverlay(null)}
          >
            <Stage
              label="Xem trước riêng của giảng viên"
              slide={v.nextSlide}
              media={{ sid: v.sid, role: 'presenter' }}
            />
          </Overlay>
        )}
        {overlay === 'notes' && (
          <Overlay title="Ghi chú giảng viên" onClose={() => setOverlay(null)}>
            {notes}
          </Overlay>
        )}
      <HostQuizDialogs quiz={quiz} source={v.currentSlideId}/>
      {overlay === 'end' && (
          <Overlay
            title="Kết thúc phiên cho cả lớp?"
            onClose={() => setOverlay(null)}
          >
            <p>Guest và màn chiếu sẽ rời phiên trình chiếu.</p>
            <div className="uf-dialog-actions">
              <Button onClick={() => setOverlay(null)}>Tiếp tục giảng</Button>
              <Button
                tone="danger"
                onClick={() => {
                  setOverlay(null)
                  onEnd()
                }}
              >
                Xác nhận kết thúc
              </Button>
            </div>
          </Overlay>
        )}
      </main>
    </div>
  )
}
