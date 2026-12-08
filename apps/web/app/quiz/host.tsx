'use client'
import { useRef, useState } from 'react'
import type { HostReport, QuizDefinition, QuizLibrary } from '@classroom/slides'
import { Button, Overlay } from '../foundation/ui'
import { ReportPanel } from './report'
import { Library } from './library'
import { useQuizAction, useQuizData, dateText } from './data'
export function useHostQuiz(sid: string, epoch: number, liveControlVersion?: number) {
  const report = useQuizData<HostReport>(sid ? '/quiz/sessions/' + sid + '/report' : '', epoch)
  const library = useQuizData<QuizLibrary>(
    report.data ? '/quiz/library/' + encodeURIComponent(report.data.session.rid) : ''
  )
  const trackedVersion = useRef({ sid: '', v: 0 })
  if (trackedVersion.current.sid !== sid) trackedVersion.current = { sid, v: 0 }
  trackedVersion.current.v = Math.max(
    trackedVersion.current.v,
    report.data?.controlVersion ?? 0,
    liveControlVersion ?? 0
  )
  const action = useQuizAction('/quiz/sessions/' + sid + '/commands?role=presenter', (ack) => {
    if (typeof ack?.controlVersion === 'number')
      trackedVersion.current.v = Math.max(trackedVersion.current.v, ack.controlVersion)
    report.reload()
  })
  const [editing, setEditing] = useState(false),
    [stats, setStats] = useState(false),
    [choice, setChoice] = useState(''),
    [question, setQuestion] = useState(0),
    [seedClone, setSeedClone] = useState<QuizDefinition | null>(null),
    [seedVariant, setSeedVariant] = useState<QuizDefinition | null>(null)
  const options = library.data?.definitions || [],
    rounds = report.data?.rounds || []
  const active = rounds.find((r) => r.state === 'Open')
  const selected =
    options.find((d) => d.id === choice) ||
    options.find((d) => d.id === active?.qid) ||
    options.find((d) => d.id === rounds.at(-1)?.qid) ||
    options[0]
  const round = rounds.find((r) => r.qid === selected?.id),
    room = report.data
  function control(kind: string, extras: Record<string, unknown> = {}) {
    if (room)
      void action.send({
        kind,
        controlVersion: Math.max(room.controlVersion, trackedVersion.current.v),
        ...extras,
      })
  }
  function scene(mode: string, top = 3) {
    control('scene', { mode, run: round?.id, question, top })
  }
  function openClone(d: QuizDefinition) {
    setSeedClone(d)
    setSeedVariant(null)
    setEditing(true)
  }
  function openVariant(d: QuizDefinition) {
    setSeedVariant(d)
    setSeedClone(null)
    setEditing(true)
  }
  function closeLibrary() {
    setEditing(false)
    setSeedClone(null)
    setSeedVariant(null)
  }
  return {
    report,
    library,
    action,
    editing,
    setEditing,
    seedClone,
    setSeedClone,
    seedVariant,
    setSeedVariant,
    openClone,
    openVariant,
    closeLibrary,
    stats,
    setStats,
    options,
    selected,
    round,
    active,
    choice,
    setChoice,
    question,
    setQuestion,
    control,
    scene,
  }
}
type Host = ReturnType<typeof useHostQuiz>
export function HostQuizTools({ quiz: h }: { quiz: Host }) {
  const { round: r, selected: d, report, action } = h,
    questions = r?.questions || d?.questions || []
  return (
    <div className="quiz-tools">
      <div className="row-between">
        <b className="section-cap">Quiz của bài giảng</b>
        <Button
          icon="plus"
          onClick={() => {
            h.setSeedClone(null)
            h.setSeedVariant(null)
            h.setEditing(true)
          }}
          disabled={!report.data}
        >
          Quản lý Quiz
        </Button>
      </div>
      {h.options.length > 0 && (
        <label className="p-label">
          Chọn Quiz
          <select
            value={d?.id}
            onChange={(e) => {
              h.setChoice(e.target.value)
              h.setQuestion(0)
            }}
          >
            {h.options.map((o) => (
              <option key={o.id} value={o.id}>
                {o.title}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="quiz-round-meta">
        <h3>
          {r
            ? { Open: 'Đang nhận bài', Closed: 'Đã đóng Quiz', Published: 'Đã chốt kết quả' }[r.state]
            : d
              ? d.approved
                ? 'Quiz sẵn sàng'
                : 'Quiz đang soạn'
              : 'Chưa có Quiz'}
        </h3>
        {d && (
          <small>
            {r?.title || d.title} · {questions.length} câu
            {r?.deadline ? ' · Hạn ' + dateText(r.deadline) : ''}
          </small>
        )}
      </div>
      {!r && (
        <Button
          tone="primary"
          icon="quiz"
          disabled={!d?.approved || !!h.active || action.busy}
          onClick={() => h.control('open', { qid: d!.id, version: d!.version })}
        >
          Mở Quiz
        </Button>
      )}
      {r?.state === 'Open' && (
        <>
          <p>
            {r.stats.submitted}/{r.stats.eligible} đã nộp
          </p>
          <Button
            tone="primary"
            disabled={action.busy}
            onClick={() => h.control('close', { run: r.id })}
          >
            Đóng Quiz
          </Button>
        </>
      )}
      {r && r.state !== 'Open' && (
        <Button
          tone="primary"
          disabled={action.busy}
          onClick={() => h.control('publish', { run: r.id, on: !r.personal })}
        >
          {r.personal ? 'Thu quyền xem cá nhân' : 'Công bố đáp án cho người học'}
        </Button>
      )}
      {r && r.state !== 'Open' && d && (
        <div className="quiz-followup-bar">
          <small className="section-cap">Kiểm tra lại sau giải thích</small>
          <Button disabled={action.busy} onClick={() => h.openClone(d)}>
            Nhân bản sửa nhanh
          </Button>
          <Button icon="spark" disabled={action.busy} onClick={() => h.openVariant(d)}>
            Tạo câu tương tự (AI)
          </Button>
        </div>
      )}
      {report.data && (
        <Button icon="chart" onClick={() => h.setStats(true)}>
          Xem thống kê riêng
        </Button>
      )}
      <hr />
      <div className="quiz-projector-status">
        <h3>Nội dung trên Projector</h3>
        <p>
          {
            (
              {
                slide: 'Slide bài giảng',
                qr: 'QR tham gia',
                question: 'Câu hỏi ẩn danh',
                invite: 'Thông báo Quiz',
                prompt: 'Câu hỏi',
                answer: 'Đáp án',
                chart: 'Biểu đồ',
                top: 'Bảng xếp hạng',
              } as Record<string, string>
            )[report.data?.scene || 'slide']
          }
        </p>
      </div>
      {r && (
        <label className="p-label quiz-inline-select">
          Câu chiếu
          <select value={h.question} onChange={(e) => h.setQuestion(+e.target.value)}>
            {questions.map((q, i) => (
              <option value={i} key={q.id}>
                Câu {i + 1}
              </option>
            ))}
          </select>
        </label>
      )}
      {r?.state === 'Open' && (
        <div className="quiz-scene-grid">
          <Button disabled={action.busy} onClick={() => h.scene('invite')}>
            Chiếu thông báo Quiz
          </Button>
          <Button disabled={action.busy} onClick={() => h.scene('prompt')}>
            Chiếu câu hỏi
          </Button>
        </div>
      )}
      {r && r.state !== 'Open' && (
        <div className="quiz-scene-grid">
          {[
            ['answer', 'Chiếu đáp án'],
            ['chart', 'Chiếu biểu đồ A/B/C/D'],
            ['top', 'Chiếu Top 3'],
            ['top', 'Chiếu Top 5'],
          ].map(([mode, label]) => (
            <Button
              key={label}
              disabled={action.busy}
              onClick={() => h.scene(mode, label.endsWith('5') ? 5 : 3)}
            >
              {label}
            </Button>
          ))}
        </div>
      )}
      {report.data?.scene !== 'slide' && report.data && (
        <Button disabled={action.busy} onClick={() => h.scene('slide')}>
          Trở lại slide
        </Button>
      )}
      {(action.error || report.problem || h.library.problem) && (
        <p role="alert">{action.error || report.problem || h.library.problem}</p>
      )}
    </div>
  )
}
export function HostQuizDialogs({ quiz: h, source }: { quiz: Host; source: string }) {
  return (
    <>
      {h.editing && h.report.data && (
        <Library
          rid={h.report.data.session.rid}
          source={source}
          initialClone={h.seedClone}
          initialSuggestFrom={h.seedVariant}
          onClose={h.closeLibrary}
          onSaved={(savedId) => {
            h.library.reload()
            if (savedId) {
              h.setChoice(savedId)
              h.setQuestion(0)
            }
          }}
        />
      )}
      {h.stats && h.report.data && (
        <Overlay kind="report" title="Thống kê riêng" onClose={() => h.setStats(false)}>
          <ReportPanel report={h.report.data} initialRun={h.round?.id} reload={h.report.reload} />
        </Overlay>
      )}
    </>
  )
}
