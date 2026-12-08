'use client'
import { useEffect, useRef, useState } from 'react'
import {
  quickReactionMeta,
  type QuickEmoji,
  type SlidePublic,
  type Snapshot,
} from '@classroom/slides'
import { Button, Invite, Overlay, Stage, State, Status } from '../foundation/ui'
import {ChatPanel} from '../foundation/chat'
import {useDiscussion} from '../foundation/use-discussion'
import {useLearnerQuiz} from '../quiz/guest'

const orderedReactions: QuickEmoji[] = ['👍', '😮', '❤️', '👏', '😂']
const mobileQuery =
  '(max-width: 790px), (max-height: 540px) and (max-width: 950px)'
type SafariDocument = Document & {
  webkitFullscreenElement?: Element
  webkitFullscreenEnabled?: boolean
  webkitExitFullscreen?: () => void
}
function nativeFocus() {
  return document.fullscreenElement || (document as SafariDocument).webkitFullscreenElement
}
function numberOf(id: string) {
  const m = /^S(\d+)$/i.exec(id)
  return m ? m[1].padStart(2, '0') : id
}
export function GuestRoom({
  view,
  discussionEpoch,
  quizEpoch,
  slide,
  review,
  select,
  status,
  error,
  notice,
  invite,
}: {
  view: Snapshot
  discussionEpoch:number
  quizEpoch:number
  slide: SlidePublic | null
  review: string
  select: (id: string) => void
  status: string
  error: string
  notice?: string
  invite: string
}) {
  const root = useRef<HTMLElement>(null),
    focusButton = useRef<HTMLButtonElement | null>(null)
  const [mobile, setMobile] = useState(false),
    [focus, setFocus] = useState(false)
  const [zoom, setZoom] = useState(false),
    [arrows, setArrows] = useState(false)
  const hideArrows = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined
  )
  function reveal() {
    setArrows(true)
    clearTimeout(hideArrows.current)
    hideArrows.current = setTimeout(() => setArrows(false), 1800)
  }
  useEffect(() => {
    if (focus) {
      reveal()
      root.current
        ?.querySelector<HTMLButtonElement>('[data-exit-focus]')
        ?.focus()
    } else setZoom(false)
    return () => clearTimeout(hideArrows.current)
  }, [focus])
  const [overlay, setOverlay] = useState<'settings' | 'exit' | null>(null)
  const chat=useDiscussion(view.sid,'guest',discussionEpoch)
  const [chatOpen,setChatOpen]=useState(false),[seen,setSeen]=useState<Set<string>>(()=>new Set())
  const [recentQuick, setRecentQuick] = useState<QuickEmoji | null>(null),
    [reactOpen, setReactOpen] = useState(false),
    quickTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined),
    reactMenu = useRef<HTMLDivElement>(null)
  const quiz=useLearnerQuiz(view.sid,quizEpoch,!!review||focus||chatOpen||!!overlay)
  useEffect(() => () => clearTimeout(quickTimer.current), [])
  useEffect(() => {
    if (!reactOpen) return
    const outside = (e: PointerEvent) => {
      if (!reactMenu.current?.contains(e.target as Node)) setReactOpen(false)
    }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [reactOpen])
  useEffect(()=>{
    if(chatOpen&&chat.view){
      const visibleIds=chat.view.messages.filter(m=>m.private===(chat.tab==='private')).map(m=>m.id)
      if(visibleIds.some(msgId=>!seen.has(msgId)))
        setSeen(old=>new Set([...old,...visibleIds]))
    }
  },[chatOpen,chat.view,chat.tab,seen])
  const unreadRoom=chat.view?.messages.filter(m=>!m.private&&!m.mine&&!seen.has(m.id)).length||0
  const unreadPrivate=chat.view?.messages.filter(m=>m.private&&!m.mine&&!seen.has(m.id)).length||0
  const unread=unreadRoom+unreadPrivate
  function closeChat(){
    setChatOpen(false)
    requestAnimationFrame(()=>root.current?.querySelector<HTMLButtonElement>(mobile?'[aria-label="Cài đặt phòng"]':'.chat-toggle')?.focus({preventScroll:true}))
  }
  const all = view.published || [],
    id = review || view.currentSlideId
  function displayId(id: string) {
    const published = all.find((slide) => slide.slideId === id)
    return published?.position ? 'S' + published.position : id
  }
  const displayed = displayId(id)
  const index = all.findIndex((s) => s.slideId === id),
    width = mobile ? 3 : 5
  const start = Math.max(
    0,
    Math.min(index - Math.floor(width / 2), all.length - width)
  )
  const title =
    view.presentationTitle ||
    slide?.title ||
    all.find((s) => s.slideId === id)?.title ||
    'Phòng học trực tiếp'
  useEffect(() => {
    const q = matchMedia(mobileQuery)
    const update = () => setMobile(q.matches)
    update()
    q.addEventListener('change', update)
    return () => q.removeEventListener('change', update)
  }, [])
  useEffect(() => {
    function changed() {
      if (!nativeFocus()) {
        setFocus(false)
        requestAnimationFrame(() => focusButton.current?.focus())
      }
    }
    document.addEventListener('fullscreenchange', changed)
    document.addEventListener('webkitfullscreenchange', changed)
    return () => {
      document.removeEventListener('fullscreenchange', changed)
      document.removeEventListener('webkitfullscreenchange', changed)
    }
  }, [])
  function move(step: number) {
    const next = all[index + step]
    if (next) select(next.slideId)
  }
  function leaveFocus() {
    setFocus(false)
    if (nativeFocus() === root.current) {
      if (document.exitFullscreen) void document.exitFullscreen().catch(() => {})
      else (document as SafariDocument).webkitExitFullscreen?.()
    }
    requestAnimationFrame(() => focusButton.current?.focus())
  }
  function enterFocus(trigger: HTMLButtonElement) {
    focusButton.current = trigger
    setFocus(true)
    const el = root.current as (HTMLElement & { webkitRequestFullscreen?: () => void }) | null
    // Focus layout also works when the native request is unavailable or declined.
    try {
      if (document.fullscreenEnabled && el?.requestFullscreen) void el.requestFullscreen().catch(() => {})
      else if ((document as SafariDocument).webkitFullscreenEnabled) el?.webkitRequestFullscreen?.()
    } catch { /* Remain in the in-page Focus view. */ }
  }
  useEffect(() => {
    if (!focus || overlay || quiz.active || quiz.history) return
    function key(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault()
        leaveFocus()
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault()
        move(e.key === 'ArrowLeft' ? -1 : 1)
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  const syncing = !review && status !== 'Trực tiếp'
  const quickWait = chat.wait('quick'),
    quickFailure =
      chat.failures.room?.pending.cmd.kind === 'quick'
        ? chat.failures.room.reason
        : '',
    quickDisabled = !id || chat.busy || quickWait > 0 || Boolean(chat.view?.muted)
  function sendQuick(emoji: QuickEmoji) {
    if (quickDisabled) return
    setReactOpen(false)
    chat.act({ kind: 'quick', slideId: id, emoji }, () => {
      setRecentQuick(emoji)
      clearTimeout(quickTimer.current)
      quickTimer.current = setTimeout(() => setRecentQuick(null), 2200)
    })
  }
  const quickFeedback = chat.view?.muted
    ? 'Giảng viên đã tạm tắt tương tác của bạn.'
    : quickWait > 0
      ? 'Thử lại biểu cảm sau ' + quickWait + ' giây.'
      : quickFailure
        ? quickFailure
        : recentQuick
          ? 'Đã gửi ' + recentQuick + ' ' + quickReactionMeta[recentQuick].short
          : ''
  const resumeChip = quiz.resumeAvailable ? (
    <Button
      icon="quiz"
      className="quiz-resume-chip"
      label="Làm tiếp Quiz đang mở"
      onClick={quiz.enter}
    >
      Làm tiếp Quiz
      {quiz.remainingSeconds !== null ? ' · Còn ' + quiz.remainingSeconds + 's' : ''}
    </Button>
  ) : null
  const liveButton = (
    <Button
      aria-describedby={focus ? undefined : 'guest-position'}
      className={
        'uf-follow live-btn' +
        (review ? ' reviewing return' : syncing ? ' is-syncing' : '')
      }
      icon={review ? 'arrow' : undefined}
      label={review ? 'Về bài giảng' : syncing ? status : 'Đang theo giảng viên'}
      onClick={() => select('')}
    >
      {review ? (
        <>
          Về LIVE <b>{numberOf(displayId(view.currentSlideId))}</b>
        </>
      ) : (
        'LIVE'
      )}
    </Button>
  )
  const stage = (
    <Stage
      className={focus ? '' : 'lesson-surface'}
      label="Slide đang xem"
      media={{ sid: view.sid, role: 'guest' }}
      slide={slide}
      overlay={quiz.layer}
    >
      {error ? (
        <State title={error} kind="error" />
      ) : (
        <State title="Đang tải slide…" kind="loading" />
      )}
    </Stage>
  )
  return (
    <main
      ref={root}
      className={'uf uf-guest guest-shell' + (focus ? ' is-focus' : '')}
    >
      <header className="uf-guest-head guest-header" inert={mobile&&chatOpen&&!focus}>
        <h1>{title}</h1>
        {view.self && <small title={view.self.className+' · '+view.self.code+' · '+view.self.name}>{view.self.code} · {view.self.name}</small>}
        <Button
          icon="exit"
          tone="quiet"
          label="Rời phòng"
          onClick={() => setOverlay('exit')}
        />
      </header>
      <div className={'guest-workspace uf-guest-body'+(chatOpen?' qa-open':'')+(quiz.panelOpen?' taking-quiz':'')} hidden={focus}>
        <section className="lesson-viewer" aria-label="Trình chiếu" inert={mobile&&chatOpen&&!focus}>
          {status !== 'Trực tiếp' && <Status text={status} />}
          {notice && status === 'Trực tiếp' && (
            <span className="uf-status" role="status">
              {notice}
            </span>
          )}
          {focus ? null : stage}
          {error && slide && <p role="alert">{error}</p>}
          <div
            className="uf-toolbar class-controls"
            role="group"
            aria-label="Điều khiển trình chiếu"
          >
            <span className="uf-view-id slide-id" title="Slide đang xem">
              {/^S\d+$/i.test(displayed)
                ? 'S' + numberOf(displayed)
                : displayed}
            </span>
            <span className="uf-sr" id="guest-position">
              {review ? 'Đang xem lại' : 'Theo giảng trực tiếp'} · Đang giảng ·{' '}
              {displayId(view.currentSlideId)}
            </span>
            <div
              className="uf-page-buttons numbers"
              role="group"
              aria-label="Slide đã công bố"
            >
              <Button
                icon="left"
                label="Slide đã công bố trước"
                disabled={index <= 0}
                onClick={() => move(-1)}
              />
              {all.slice(start, start + width).map((s) => (
                <Button
                  key={s.slideId}
                  className={
                    'uf-page number' + (s.slideId === id ? ' current' : '')
                  }
                  aria-current={s.slideId === id ? 'step' : undefined}
                  label={'Slide ' + displayId(s.slideId) + ' · ' + s.title}
                  onClick={() => select(s.slideId)}
                >
                  {numberOf(displayId(s.slideId))}
                </Button>
              ))}
              <Button
                icon="right"
                label="Slide đã công bố tiếp"
                disabled={index < 0 || index + 1 >= all.length}
                onClick={() => move(1)}
              />
            </div>
            <div className="uf-toolbar-end class-actions">
              {!mobile && resumeChip}
              {liveButton}
              {!mobile && (
                <div
                  ref={reactMenu}
                  className="slide-react-menu"
                  onKeyDown={(e) => {
                    if (e.key === 'Escape' && reactOpen) {
                      e.stopPropagation()
                      setReactOpen(false)
                    }
                  }}
                >
                  <button
                    type="button"
                    className={
                      'uf-btn iconbtn uf-icon-btn slide-react-trigger' +
                      (recentQuick ? ' is-sent' : '')
                    }
                    aria-label="Biểu cảm trên slide"
                    title="Biểu cảm trên slide"
                    aria-expanded={reactOpen}
                    disabled={Boolean(chat.view?.muted)}
                    onClick={() => setReactOpen((v) => !v)}
                  >
                    <span aria-hidden="true">{recentQuick || '👍'}</span>
                  </button>
                  {reactOpen && (
                    <div
                      className="slide-react-popover"
                      role="group"
                      aria-label="Biểu cảm trên slide"
                    >
                      {orderedReactions.map((emoji) => (
                        <button
                          type="button"
                          key={emoji}
                          className={
                            'guest-react-btn' + (recentQuick === emoji ? ' is-sent' : '')
                          }
                          data-tone={quickReactionMeta[emoji].tone}
                          aria-label={quickReactionMeta[emoji].aria}
                          disabled={quickDisabled}
                          onClick={() => sendQuick(emoji)}
                        >
                          <span className="reaction-emoji" aria-hidden="true">
                            {emoji}
                          </span>
                          <span className="reaction-label">
                            {quickReactionMeta[emoji].short}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
              {!mobile && (
                <Button icon="chat" className="chat-toggle" label={chatOpen?'Đóng Chat bên cạnh slide':'Mở Chat'} aria-expanded={chatOpen} data-unread={!chatOpen&&unread?unread:undefined} onClick={()=>setChatOpen(!chatOpen)} />
              )}
              <i className="control-divider" />
              <Button
                icon="settings"
                label="Cài đặt phòng"
                onClick={() => {chat.reload();setOverlay('settings')}}
              />
              <Button
                icon={focus ? 'shrink' : 'full'}
                label={focus ? 'Thoát Focus' : 'Mở Focus toàn màn hình'}
                onClick={(e) =>
                  focus ? leaveFocus() : enterFocus(e.currentTarget)
                }
              />
            </div>
          </div>
          {!mobile && quickFeedback && (
            <p className="guest-quick-toast" role="status">
              {quickFeedback}
            </p>
          )}
          {!focus && !quiz.panelOpen && !chatOpen && (
            <div className="guest-mobile-dock">
              <div
                className="guest-reaction-bar"
                role="group"
                aria-label="Biểu cảm trên slide"
              >
                {orderedReactions.map((emoji) => (
                  <button
                    type="button"
                    key={emoji}
                    className={
                      'guest-react-btn' + (recentQuick === emoji ? ' is-sent' : '')
                    }
                    data-tone={quickReactionMeta[emoji].tone}
                    aria-label={quickReactionMeta[emoji].aria}
                    disabled={quickDisabled}
                    onClick={() => sendQuick(emoji)}
                  >
                    <span className="reaction-emoji" aria-hidden="true">
                      {emoji}
                    </span>
                    <span className="reaction-label">
                      {quickReactionMeta[emoji].short}
                    </span>
                  </button>
                ))}
              </div>
              <div className="guest-dock-actions">
                <Button
                  icon="lock"
                  className="guest-dock-btn"
                  label="Hỏi riêng giảng viên"
                  onClick={() => {
                    chat.setTab('private')
                    setChatOpen(true)
                  }}
                >
                  Hỏi riêng
                  {unreadPrivate > 0 && (
                    <span className="uf-unread-dot is-urgent" aria-hidden="true">
                      {unreadPrivate}
                    </span>
                  )}
                </Button>
                <Button
                  icon="chat"
                  className="guest-dock-btn chat-toggle"
                  label="Mở Chat lớp"
                  data-unread={unreadRoom > 0 ? unreadRoom : undefined}
                  onClick={() => {
                    chat.setTab('room')
                    setChatOpen(true)
                  }}
                >
                  Chat lớp
                </Button>
                {resumeChip}
              </div>
              {quickFeedback && (
                <p className="guest-quick-status" role="status">
                  {quickFeedback}
                </p>
              )}
            </div>
          )}
        </section>
        {chatOpen&&!focus&&<>{mobile&&<div className="qa-shade" onClick={closeChat}/>}<ChatPanel chat={chat} mobile={mobile} onClose={closeChat} slideId={id} unreadRoom={unreadRoom} unreadPrivate={unreadPrivate}/></>}
      </div>
      {focus && (
        <div className="uf-focus-view">
          <div
            className={'uf-focus-scroll' + (zoom ? ' is-zoomed' : '')}
            onClick={reveal}
          >
            <div className="uf-focus-paper">{stage}</div>
          </div>
          <div className="uf-focus-actions">
            <Button
              icon="eye"
              label={zoom ? 'Thu nhỏ slide' : 'Phóng to slide'}
              aria-pressed={zoom}
              onClick={() => setZoom(!zoom)}
            />
            <Button
              icon="shrink"
              label="Thoát Focus"
              data-exit-focus
              onClick={leaveFocus}
            />
          </div>
          {arrows && (
            <div className="uf-focus-arrows">
              <Button
                icon="left"
                label="Slide đã công bố trước"
                disabled={index <= 0}
                onClick={() => {
                  move(-1)
                  reveal()
                }}
              />
              <Button
                icon="right"
                label="Slide đã công bố tiếp"
                disabled={index < 0 || index + 1 >= all.length}
                onClick={() => {
                  move(1)
                  reveal()
                }}
              />
            </div>
          )}
          <div className="uf-focus-follow">
            {resumeChip}
            {liveButton}
            {status !== 'Trực tiếp' && <Status text={status} />}
          </div>
          <p className="uf-rotate-hint">
            Xoay ngang điện thoại để xem slide lớn hơn.
          </p>
        </div>
      )}
      {overlay === 'settings' && (
        <Overlay
          kind="settings"
          title="Cài đặt phòng"
          onClose={() => setOverlay(null)}
        >
          <div className="room-settings-actions">
            <Button icon="chat" onClick={()=>{setOverlay(null);setChatOpen(true)}}>Chat{unread?' ('+unread+')':''}</Button>
            {quiz.open&&<Button icon="quiz" onClick={()=>{setOverlay(null);quiz.enter()}}>Tham gia Quiz</Button>}
            {['Lịch sử Quiz','Kết quả cá nhân'].map((name,i)=><Button key={name} icon={i?'chart':'clock'} onClick={()=>{setOverlay(null);quiz.setHistory(name)}}>{name}</Button>)}
          </div>
          <section className="room-settings-members"><h3>Thành viên</h3>
            {chat.view?.memberCount!=null ? <span>{chat.view.memberCount} người đã tham gia</span>
              : chat.readError ? <button onClick={chat.reload}>Tải lại số người tham gia</button>
              : <span>Đang tải…</span>}
            {view.self && <small>{view.self.className} · {view.self.code} · {view.self.name}</small>}
          </section>
          <h3>QR và link tham gia</h3>
          {invite ? (
            <Invite url={invite} />
          ) : (
            <p>
              Tab này chưa lưu lời mời. Bạn có thể lấy link hoặc quét QR từ
              giảng viên.
            </p>
          )}
        </Overlay>
      )}
      {quiz.dialog}
      {overlay === 'exit' && (
        <Overlay title="Rời phòng học?" onClose={() => setOverlay(null)}>
          <p>Bạn có thể mở lại lớp bằng lời mời khi phiên còn hoạt động.</p>
          <div className="uf-dialog-actions">
            <Button onClick={() => setOverlay(null)}>Ở lại</Button>
            <Button
              tone="danger"
              onClick={() => location.assign(invite || '/join/')}
            >
              Rời phòng
            </Button>
          </div>
        </Overlay>
      )}
    </main>
  )
}
