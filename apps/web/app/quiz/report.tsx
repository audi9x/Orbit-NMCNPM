'use client'
import { useEffect, useState } from 'react'
import type { HostReport, ResultRow, SessionItem } from '@classroom/slides'
import { Button, Overlay } from '../foundation/ui'
import { useView } from '../lib'
import { dateText, percentage, secondsText, useQuizAction, useQuizData } from './data'
export function Chart({
  title,
  options,
  counts,
  total,
}: {
  title: string
  options: string[]
  counts: number[]
  total: number
}) {
  return (
    <section className="report-chart">
      <div className="section-cap">{total} bài nộp hợp lệ</div>
      <h3>{title}</h3>
      {options.map((v, i) => (
        <div className="answer-row" key={i}>
          <span>
            <b>{'ABCD'[i]}</b> {v}
          </span>
          <strong>
            {counts[i]} · {percentage(counts[i], total)}
          </strong>
          <i>
            <em style={{ width: (total ? (100 * counts[i]) / total : 0) + '%' }} />
          </i>
        </div>
      ))}
    </section>
  )
}
export function Leaders({
  rows,
}: {
  rows: { name: string; score: number; elapsedMs: number | null }[]
}) {
  return (
    <div className="leader-grid">
      {rows.length ? (
        rows.map((r, i) => (
          <article key={i}>
            <span className="rank-medal">#{i + 1}</span>
            <b>{r.name}</b>
            <small>
              {r.score} điểm · {secondsText(r.elapsedMs)}
            </small>
          </article>
        ))
      ) : (
        <p>Chưa có bài nộp hợp lệ.</p>
      )}
    </div>
  )
}
export function ReportPanel({
  report,
  reload,
  initialRun = '',
  allowClassExport = false,
}: {
  report: HostReport
  reload: () => void
  initialRun?: string
  allowClassExport?: boolean
}) {
  const [all, setAll] = useState(false),
    [runId, setRun] = useState(initialRun),
    [index, setIndex] = useState(0),
    [top, setTop] = useState(3),
    [search, setSearch] = useState(''),
    [person, setPerson] = useState(''),
    [bonus, setBonus] = useState(1),
    [exporting, setExport] = useState(false)
  const selected = report.rounds.find((r) => r.id === runId) || report.rounds.at(-1),
    q = selected?.questions[index] || selected?.questions[0],
    rows = all ? report.rows : selected?.rows ?? [],
    current = rows.find((r) => r.id === person),
    s = report.session
  const action = useQuizAction('/quiz/sessions/' + s.sid + '/commands?role=presenter', reload)
  const filtered = rows.filter((r) =>
    (r.name + ' ' + (r.code || 'Guest'))
      .toLocaleLowerCase('vi')
      .includes(search.toLocaleLowerCase('vi'))
  )
  const stat = selected?.stats
  const eligiblePeople = new Set(report.rounds.flatMap(r => r.rows.map(person => person.id)))
  const metrics =
    all
      ? [
          ['Sĩ số lớp', s.classId ? report.roster : 'Không gắn lớp'],
          ['Đã vào phiên', s.people],
          ['Đủ điều kiện', report.rounds.length ? eligiblePeople.size : null],
          ['Đã tham gia Quiz', report.rows.filter((r) => r.entered).length],
          ['Có bài nộp', report.rows.filter((r) => r.submitted).length],
          ['Chưa nộp Quiz nào', report.rounds.length ? report.rows.filter(r => eligiblePeople.has(r.id) && !r.submitted).length : null],
          ['Câu đúng', rows.reduce((n, r) => n + r.right, 0)],
          ['Câu sai', rows.reduce((n, r) => n + r.wrong, 0)],
        ]
      : !stat ? [['Sĩ số lớp', s.classId ? report.roster : 'Không gắn lớp']] : [
          ['Sĩ số lớp', s.classId ? stat.roster : 'Không gắn lớp'],
          ['Đủ điều kiện', stat.eligible],
          ['Đã tham gia Quiz', stat.started],
          ['Đã nộp', stat.submitted],
          ['Chưa nộp', stat.unsubmitted],
          ['Hoàn thành', stat.eligible ? percentage(stat.submitted, stat.eligible) : null],
          ['Câu đúng', stat.right],
          ['Câu sai', stat.wrong],
        ]
  const showAnswers = (r: ResultRow, round: NonNullable<typeof selected>) => (
    <div className="report-block" key={round.id}>
      <h3>
        {round.title} · {r.status}
      </h3>
      {r.answers ? (
        round.questions.map((item, i) => (
          <p key={item.id}>
            <b>{item.stem}</b>
            <br />
            Đã chọn {'ABCD'[r.answers![i]]} · {r.answers![i] === item.correct ? 'Đúng' : 'Sai'} ·
            Đáp án {'ABCD'[item.correct!]}
            <br />
            {item.explanation}
          </p>
        ))
      ) : (
        <p>{r.status}</p>
      )}
    </div>
  )
  return (
    <div className="report-body">
      <div className="p-tabs">
        <Button aria-pressed={!all} onClick={() => setAll(false)}>
          Theo Quiz
        </Button>
        <Button aria-pressed={all} onClick={() => setAll(true)}>
          Tổng hợp cả buổi
        </Button>
        <Button icon="layers" onClick={() => setExport(true)}>
          Xuất Excel
        </Button>
      </div>
      <div className="report-scroll">
      {!selected && <p className="report-empty">Chưa mở Quiz trong phiên này.</p>}
      {(all || selected) && <div className="report-filters">
        {!all && report.rounds.length > 0 && (
          <label>
            Quiz
            <select
              value={selected?.id}
              onChange={(e) => {
                setRun(e.target.value)
                setIndex(0)
              }}
            >
              {report.rounds.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.title}
                </option>
              ))}
            </select>
          </label>
        )}
        <label>
          Tìm sinh viên
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="MSSV hoặc họ tên"
          />
        </label>
      </div>}
      <div className="measure-grid">
        {[
          ...metrics,
          [
            s.status === 'Active' && (!selected || all || selected.state === 'Open')
              ? 'Người học trực tuyến'
              : 'Trực tuyến khi đóng',
            all || !stat ? report.online : stat.online,
          ],
        ].map(([k, v]) => (
          <div key={String(k)}>
            <small>{k}</small>
            <b>{v ?? 'Chưa ghi nhận'}</b>
          </div>
        ))}
      </div>
      <div className="report-results">
      {!all && selected && q && (
        <div className="report-block">
          <label className="inline-field">
            Phân bố lựa chọn
            <select value={index} onChange={(e) => setIndex(+e.target.value)}>
              {selected.questions.map((item, i) => (
                <option key={item.id} value={i}>
                  Câu {i + 1}
                </option>
              ))}
            </select>
          </label>
          <Chart
            title={q.stem}
            counts={selected.counts[index] || selected.counts[0]}
            total={selected.stats.submitted}
            options={q.options}
          />
          <small>
            Đáp án {'ABCD'[q.correct!]} · {q.explanation}
          </small>
        </div>
      )}
      {(all || selected) && <section className="report-block">
        <div className="row-between">
          <h3>Bảng xếp hạng</h3>
          <select
            aria-label="Số hạng nổi bật"
            value={top}
            onChange={(e) => setTop(+e.target.value)}
          >
            <option value={3}>Top 3</option>
            <option value={5}>Top 5</option>
          </select>
        </div>
        <Leaders rows={rows.filter((r) => r.rank !== null).slice(0, top)} />
      </section>}
      </div>
      {(all || selected) && <div className="table-scroll report-table">
          <table className="p-table" aria-label="Kết quả người học">
            <thead>
              <tr>
                {[
                  'Hạng',
                  'MSSV',
                  'Họ tên',
                  'Trạng thái',
                  'Đã nộp',
                  'Câu đúng',
                  'Câu sai',
                  'Điểm Quiz',
                  'Điểm thưởng',
                  'Thời gian',
                  ...(all ? report.rounds.map((r) => r.title) : []),
                ].map((k, i) => (
                  <th key={i}>{k}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => (
                <tr key={r.id}>
                  <td>{r.rank ?? '—'}</td>
                  <td>{r.code ?? 'Guest'}</td>
                  <td>
                    <button className="textbtn" onClick={() => setPerson(r.id)}>
                      {r.name}
                    </button>
                  </td>
                  <td>{r.status}</td>
                  <td>{r.submitted}</td>
                  <td>{r.submitted ? r.right : '—'}</td>
                  <td>{r.submitted ? r.wrong : '—'}</td>
                  <td>{r.submitted ? r.score : '—'}</td>
                  <td>{r.bonus}</td>
                  <td>{secondsText(r.elapsedMs)}</td>
                  {all && r.per.map((x, i) => <td key={i}>{x ?? '—'}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>}
      </div>
      {current && (
        <Overlay title={'Kết quả · ' + current.name} onClose={() => setPerson('')}>
          <p>
            {current.code ?? 'Guest'} · Điểm thưởng: {current.bonus}
          </p>
          {(all ? report.rounds : selected ? [selected] : []).map((round) => {
            const row = round.rows.find((r) => r.id === person)
            return row && showAnswers(row, round)
          })}
          {current.participant && (
            <form
              className="p-actions"
              onSubmit={(e) => {
                e.preventDefault()
                void action.send({ kind: 'award', participant: current.participant, points: bonus })
              }}
            >
              <label>
                Điểm thưởng
                <input
                  type="number"
                  min={1}
                  max={1000}
                  required
                  value={bonus}
                  onChange={(e) => setBonus(+e.target.value)}
                />
              </label>
              <Button type="submit" disabled={action.busy}>
                Cấp điểm thưởng
              </Button>
            </form>
          )}
          {action.error && <p role="alert">{action.error}</p>}
          {report.bonuses
            .filter((b) => b.participant === current.participant)
            .map((b, i) => (
              <p key={i}>
                +{b.points} điểm · {dateText(b.at)}
              </p>
            ))}
        </Overlay>
      )}
      {exporting && (
        <Overlay title="Xuất kết quả Excel" onClose={() => setExport(false)}>
          <p>
            {s.className || 'Phòng mở'} · {s.title} · {dateText(s.opened)}
          </p>
          <div className="p-actions">
            {selected && (
              <a
                className="btn"
                download
                href={'/api/quiz/export?sid=' + s.sid + '&run=' + selected.id}
              >
                Tải Quiz đang chọn
              </a>
            )}
            <a className="btn primary" download href={'/api/quiz/export?sid=' + s.sid}>
              Tải cả buổi
            </a>
            {allowClassExport && s.classId && (
              <a className="btn" download href={'/api/quiz/export?classId=' + s.classId}>
                Tải cả lớp
              </a>
            )}
          </div>
        </Overlay>
      )}
    </div>
  )
}
export function ReportWorkspace({
  history,
  openResults,
  initialSid,
}: {
  history: boolean
  openResults: (id: string) => void
  initialSid: string
}) {
  const [group, setGroup] = useState(''),
    [sid, setSid] = useState(initialSid),
    [search, setSearch] = useState('')
  const list = useQuizData<SessionItem[]>('/quiz/sessions'),
    items = list.data || []
  const groups = new Map(
    items.filter((s) => s.classId).map((s) => [s.classId!, s.className || 'Lớp học'])
  )
  const shown = items.filter(
    (s) =>
      (!group || s.classId === group) &&
      (s.title + ' ' + (s.className || 'Phòng mở') + ' ' + s.sid)
        .toLocaleLowerCase('vi')
        .includes(search.toLocaleLowerCase('vi'))
  )
  const selected = shown.find((s) => s.sid === sid) || shown[0]
  const live = useView(!history && selected?.status === 'Active' ? selected.sid : '', 'presenter')
  const details = useQuizData<HostReport>(
    selected && !history ? '/quiz/sessions/' + selected.sid + '/report' : '',
    live.quizEpoch
  )
  useEffect(() => {
    if (live.end) {
      list.reload()
      details.reload()
    }
  }, [live.end, list.reload, details.reload])
  return (
    <div className="quiz-report-workspace">
      <div className="report-filters">
        <label>
          Lớp học
          <select value={group} onChange={(e) => setGroup(e.target.value)}>
            <option value="">Tất cả lớp</option>
            {Array.from(groups, ([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Tìm buổi học
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} />
        </label>
        {!history && selected && (
          <label>
            Buổi học
            <select value={selected.sid} onChange={(e) => setSid(e.target.value)}>
              {shown.map((s) => (
                <option value={s.sid} key={s.sid}>
                  {s.title} · {s.className || 'Phòng mở'} · {dateText(s.opened)}
                </option>
              ))}
            </select>
          </label>
        )}
        <Button
          onClick={() => {
            list.reload()
            details.reload()
          }}
        >
          Làm mới
        </Button>
      </div>
      {(list.problem || details.problem) && <p role="alert">{list.problem || details.problem}</p>}
      {history ? (
        <div className="report-block history-card">
          <div className="table-scroll">
            <table className="p-table history-table">
              <thead>
                <tr>
                  {[
                    'Bài giảng',
                    'Lớp',
                    'Bắt đầu',
                    'Kết thúc',
                    'Người tham gia',
                    'Quiz',
                    'Trạng thái',
                    '',
                  ].map((k) => (
                    <th key={k}>{k}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {shown.map((s) => (
                  <tr key={s.sid}>
                    <td>{s.title}</td>
                    <td>{s.className || 'Phòng mở'}</td>
                    <td>{dateText(s.opened)}</td>
                    <td>{s.status === 'Active' ? '—' : dateText(s.ended)}</td>
                    <td>{s.people}</td>
                    <td>{s.roundCount}</td>
                    <td>{s.status === 'Active' ? 'Đang diễn ra' : 'Đã kết thúc'}</td>
                    <td>
                      <Button onClick={() => openResults(s.sid)}>Xem chi tiết</Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : details.data ? (
        <>
          <p>
            {selected.status === 'Active' ? 'Phiên đang diễn ra' : 'Lịch sử phiên đã kết thúc'} ·{' '}
            {selected.className || 'Phòng mở'}
          </p>
          <ReportPanel
            key={selected.sid}
            report={details.data}
            reload={details.reload}
            allowClassExport
          />
        </>
      ) : null}
      {list.data && !shown.length && <p>Chưa có phiên phù hợp.</p>}
    </div>
  )
}
