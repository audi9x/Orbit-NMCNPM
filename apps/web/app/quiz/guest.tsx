'use client'
import { useEffect, useRef, useState } from 'react'
import type { GuestQuizzes, PersonalRound } from '@classroom/slides'
import { Button, Overlay } from '../foundation/ui'
import { Icon } from '../foundation/icons'
import { dateText, useQuizAction, useQuizData } from './data'

function Answer({ round, index }: { round: PersonalRound; index: number }) {
  const q = round.questions[index],
    r = round.result?.answers[index]
  if (!q || !r || !round.result) return null
  return (
    <section className="read-only">
      <small>
        Điểm cá nhân · {round.result.score}/{round.result.maximum}
      </small>
      <h3>{q.stem}</h3>
      <p>
        Bạn đã chọn{' '}
        <b>
          {'ABCD'[r.choice]} · {q.options[r.choice]}
        </b>{' '}
        · {r.choice === r.correct ? 'Đúng' : 'Sai'}
      </p>
      <p>
        Đáp án đúng{' '}
        <b>
          {'ABCD'[r.correct]} · {q.options[r.correct]}
        </b>
      </p>
      <p>{r.explanation}</p>
    </section>
  )
}
export function PersonalHistory({
  data,
  title,
  onClose,
  problem,
}: {
  data: GuestQuizzes | null
  title: string
  onClose: () => void
  problem?: string
}) {
  const rounds = data?.rounds.filter((r) => r.started || r.receipt) || []
  const [selected, setSelected] = useState(''),
    round = rounds.find((r) => r.id === selected)
  return (
    <Overlay title={title} onClose={onClose}>
      <div className="learning-history">
        {problem && <p role="alert">{problem}</p>}
        {!data && !problem && <p>Đang tải kết quả…</p>}
        {data && !rounds.length && <p>Chưa tham gia Quiz nào trong buổi học.</p>}
        {round ? (
          <>
            <Button onClick={() => setSelected('')}>Danh sách Quiz</Button>
            <h3>{round.title}</h3>
            {round.receipt && (
              <p>
                Đã nộp lúc {dateText(round.receipt.accepted)}
              </p>
            )}
            {round.result ? (
              round.questions.map((q, i) => <Answer key={q.id} round={round} index={i} />)
            ) : (
              <p>
                {round.receipt
                  ? 'Đã nộp · Chờ công bố kết quả'
                  : round.closer === 'deadline'
                    ? 'Hết thời gian · Chưa nộp'
                    : 'Chưa nộp'}
              </p>
            )}
          </>
        ) : (
          rounds.map((r) => (
            <article className="report-block" key={r.id}>
              <b>{r.title}</b>
              <p>
                {r.receipt ? 'Đã nộp' : 'Chưa nộp'} ·{' '}
                {r.result
                  ? r.result.score + '/' + r.result.maximum + ' điểm'
                  : r.state === 'Open'
                    ? 'Đang mở'
                    : 'Chờ công bố'}
              </p>
              <Button onClick={() => setSelected(r.id)}>Xem bài của tôi</Button>
            </article>
          ))
        )}
      </div>
    </Overlay>
  )
}
export function EndedHistory({ sid }: { sid: string }) {
  const mine = useQuizData<GuestQuizzes>('/quiz/sessions/' + sid + '/mine'),
    [open, setOpen] = useState(false)
  return (
    <>
      <Button onClick={() => setOpen(true)}>Lịch sử Quiz của tôi</Button>
      {open && (
        <PersonalHistory
          data={mine.data}
          problem={mine.problem}
          title="Lịch sử Quiz"
          onClose={() => setOpen(false)}
        />
      )}
    </>
  )
}
function useCountdown(deadline: string | null, serverNow: string, receivedAt: number) {
  const [seconds, setSeconds] = useState<number | null>(null)
  useEffect(() => {
    if (!deadline) {
      setSeconds(null)
      return
    }
    const start = receivedAt > 0 ? receivedAt : performance.now(),
      remaining = new Date(deadline).getTime() - new Date(serverNow).getTime()
    const tick = () =>
      setSeconds(Math.max(0, Math.ceil((remaining - (performance.now() - start)) / 1000)))
    tick()
    const id = setInterval(tick, 250)
    return () => clearInterval(id)
  }, [deadline, serverNow, receivedAt])
  return seconds
}
function QuizTaking({
  round: r,
  serverNow,
  receivedAt,
  sid,
  command,
  accepted,
  initialIndex = 0,
  onIndexChange,
  onAccepted,
  onMinimize,
  onClose,
}: {
  round: PersonalRound
  serverNow: string
  receivedAt: number
  sid: string
  command: ReturnType<typeof useQuizAction>
  accepted: boolean
  initialIndex?: number
  onIndexChange?: (index: number) => void
  onAccepted: () => void
  onMinimize: () => void
  onClose: () => void
}) {
  const storage = 'orbit:quiz:' + sid + ':' + r.id,
    contentRef = useRef<HTMLDivElement>(null)
  const [choices, setChoices] = useState<Record<string, number>>(() => {
      try {
        return JSON.parse(sessionStorage.getItem(storage) || '{}')
      } catch {
        return {}
      }
    }),
    [index, setIndexState] = useState(() =>
      initialIndex >= 0 && initialIndex < r.questions.length ? initialIndex : 0
    )
  const setIndex = (next: number) => {
    setIndexState(next)
    onIndexChange?.(next)
    contentRef.current?.scrollTo?.(0, 0)
  }
  const q = r.questions[index],
    submitted = !!r.receipt || accepted,
    time = useCountdown(!submitted && r.state === 'Open' ? r.deadline : null, serverNow, receivedAt)
  useEffect(() => {
    if (submitted || r.state !== 'Open') sessionStorage.removeItem(storage)
    else sessionStorage.setItem(storage, JSON.stringify(choices))
  }, [choices, submitted, r.state, storage])
  const next = (
    <div className="result-head">
      <strong>
        Câu {index + 1} / {r.questions.length}
      </strong>
      <Button label="Câu trước" icon="left" disabled={!index} onClick={() => setIndex(index - 1)} />
    </div>
  )
  return (
    <div className="on-slide-quiz">
      <section
        className="quiz-panel quiz-surface"
        role="region"
        aria-label="Quiz trên vùng trình chiếu"
      >
        <div className="side-title">
          <div className="panel-icon">
            <Icon name="quiz" />
          </div>
          <h2>{r.result ? 'Kết quả Quiz' : 'Quiz'}</h2>
          {!submitted && !r.result && r.state === 'Open' && time !== 0 && (
            <Button tone="quiet" className="quiz-peek-btn" onClick={onMinimize}>
              Thu gọn xem slide
            </Button>
          )}
          <Button label="Đóng Quiz" icon="close" onClick={onClose} />
        </div>
        <div ref={contentRef} className="quiz-content">
          <small>
            {r.title}
            {time !== null ? ' · Còn ' + time + ' giây' : ''}
            {!submitted && !r.result && r.state === 'Open' && time !== 0
              ? ' · Đáp án chọn được giữ khi xem slide'
              : ''}
          </small>
          {r.result ? (
            <>
              {next}
              <Answer round={r} index={index} />
              {index + 1 < r.questions.length && (
                <Button onClick={() => setIndex(index + 1)}>Câu sau</Button>
              )}
            </>
          ) : submitted ? (
            <div className="quiz-receipt" role="status">
              <h3>Đã nộp bài thành công</h3>
              <p>Chờ giảng viên công bố kết quả.</p>
              <Button onClick={onClose}>Trở về slide</Button>
            </div>
          ) : r.state !== 'Open' || time === 0 ? (
            <div className="empty large">
              <h3>{r.closer === 'deadline' || time === 0 ? 'Hết thời gian' : 'Quiz đã đóng'}</h3>
              <p>
                {command.pendingRun === r.id
                  ? 'Chưa nhận được phản hồi xác nhận cho lần nộp vừa rồi.'
                  : 'Chưa nộp bài.'}
              </p>
              {command.pendingRun === r.id && (
                <Button
                  tone="primary"
                  disabled={command.busy}
                  onClick={() => void command.retry(onAccepted)}
                >
                  Gửi lại bài nộp
                </Button>
              )}
            </div>
          ) : (
            q && (
              <>
                {next}
                <h3>{q.stem}</h3>
                <div className="options">
                  {q.options.map((v, i) => (
                    <button
                      key={i}
                      aria-pressed={choices[q.id] === i}
                      className={choices[q.id] === i ? 'chosen' : ''}
                      onClick={() => {
                        setChoices({ ...choices, [q.id]: i })
                        if (!r.started && !command.busy)
                          void command.send({ kind: 'begin', run: r.id })
                      }}
                    >
                      <b>{'ABCD'[i]}</b>
                      {v}
                    </button>
                  ))}
                </div>
                {index + 1 < r.questions.length ? (
                  <Button
                    tone="primary"
                    disabled={choices[q.id] === undefined}
                    onClick={() => setIndex(index + 1)}
                  >
                    Câu tiếp theo
                  </Button>
                ) : (
                  <Button
                    tone="primary"
                    disabled={
                      command.busy || !r.questions.every((q) => Number.isInteger(choices[q.id]))
                    }
                    onClick={() =>
                      void command.send({
                        kind: 'submit',
                        run: r.id,
                        answers: r.questions.map((q) => ({
                          question: q.id,
                          choice: choices[q.id],
                        })),
                      }, onAccepted)
                    }
                  >
                    Nộp bài
                  </Button>
                )}
              </>
            )
          )}
          {command.error && <p role="alert">{command.error}</p>}
        </div>
      </section>
    </div>
  )
}
export function useLearnerQuiz(sid: string, epoch: number, occupied: boolean) {
  const mine = useQuizData<GuestQuizzes>('/quiz/sessions/' + sid + '/mine', epoch)
  const command = useQuizAction('/quiz/sessions/' + sid + '/commands?role=guest', mine.reload)
  const [active, setActive] = useState(''),
    [accepted, setAccepted] = useState(''),
    [notice, setNotice] = useState(''),
    [history, setHistory] = useState('')
  const open = mine.data?.rounds.find((r) => r.state === 'Open' && r.eligible && !r.receipt && r.id !== accepted),
    shown = mine.data?.rounds.find((r) => r.id === active),
    openRemaining = useCountdown(open?.deadline ?? null, mine.data?.serverNow ?? '', mine.receivedAt),
    savedIndex = useRef<Record<string, number>>({}),
    seen = useRef('')
  useEffect(() => {
    if (!open || open.id === seen.current) return
    seen.current = open.id
    if (
      !occupied &&
      !history &&
      sessionStorage.getItem('quiz-dismiss:' + open.id) !== '1'
    )
      setActive(open.id)
    else setNotice(open.id)
  }, [open, occupied, history])
  function enter() {
    if (!open) return
    setActive(open.id)
    setNotice('')
    sessionStorage.removeItem('quiz-dismiss:' + open.id)
    if (!open.started && !open.receipt) void command.send({ kind: 'begin', run: open.id })
  }
  function minimize() {
    if (active) sessionStorage.setItem('quiz-dismiss:' + active, '1')
    setActive('')
    setNotice('')
  }
  function close() {
    if (active) sessionStorage.setItem('quiz-dismiss:' + active, '1')
    setActive('')
    setNotice(open?.id || '')
  }
  const noticeVisible = Boolean(open && notice === open.id),
    resumeAvailable = Boolean(open && !shown && !noticeVisible)
  const layer =
    shown && mine.data ? (
      <QuizTaking
        key={shown.id}
        round={shown}
        serverNow={mine.data.serverNow}
        receivedAt={mine.receivedAt}
        sid={sid}
        command={command}
        accepted={shown.id === accepted}
        initialIndex={savedIndex.current[shown.id] ?? 0}
        onIndexChange={(next) => {
          savedIndex.current[shown.id] = next
        }}
        onAccepted={() => setAccepted(shown.id)}
        onMinimize={minimize}
        onClose={close}
      />
    ) : open && noticeVisible ? (
      <aside className="quiz-invite" role="status">
        <Icon name="quiz" />
        <span>
          Quiz đang mở{openRemaining !== null ? ' · Còn ' + openRemaining + 's' : ''}
        </span>
        <Button onClick={enter}>Tham gia</Button>
        <Button icon="close" label="Ẩn lời mời" onClick={() => setNotice('')} />
      </aside>
    ) : null
  return {
    layer,
    active,
    panelOpen: Boolean(shown && mine.data),
    taking: !!shown && shown.state === 'Open' && !shown.receipt && shown.id !== accepted,
    open,
    noticeVisible,
    resumeAvailable,
    remainingSeconds: openRemaining,
    minimize,
    close,
    enter,
    history,
    setHistory,
    dialog: history && (
      <PersonalHistory
        title={history}
        data={mine.data}
        problem={mine.problem}
        onClose={() => setHistory('')}
      />
    ),
  }
}
