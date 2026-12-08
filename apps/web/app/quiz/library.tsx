'use client'
import { useState, useEffect, useRef } from 'react'
import type { QuizDefinition, QuizLibrary, QuizQuestion } from '@classroom/slides'
import { Button, Overlay } from '../foundation/ui'
import { quizError, useQuizData, useQuizAction } from './data'
import { api, ApiError } from '../lib'
type QuizSuggestion = { draft: QuizDefinition; sourceVersion: number; sources: {id:string;title:string;text:string}[] }
function explainSuggestError(e: unknown) {
  if (e instanceof ApiError) {
    if (e.message === 'QUIZ_AI_RATE')
      return `Đã đạt giới hạn tạo Quiz AI. Thử lại sau ${e.retryAfterSeconds || 5} giây.`
    if (e.message === 'AI_PROCESSING')
      return 'Yêu cầu AI trước đó đang được xử lý. Vui lòng đợi giây lát.'
  }
  return quizError(e)
}
const newQuestion = (source: string): QuizQuestion => ({
  id: crypto.randomUUID(),
  stem: '',
  options: ['', '', '', ''],
  correct: null,
  explanation: '',
  sources: source ? [source] : [],
  points: 1,
})
export function Library({
  rid,
  onClose,
  onSaved,
  source,
  initialClone = null,
  initialSuggestFrom = null,
}: {
  rid: string
  onClose: () => void
  onSaved?: (savedId?: string) => void
  source?: string
  initialClone?: QuizDefinition | null
  initialSuggestFrom?: QuizDefinition | null
}) {
  const resource = useQuizData<QuizLibrary>('/quiz/library/' + encodeURIComponent(rid))
  const [draft, setDraft] = useState<QuizDefinition | null>(null),
    [preview, setPreview] = useState(false),
    [selected, setSelected] = useState(0)
  const [picking,setPicking] = useState(false)
  const [sourceIds,setSourceIds] = useState<string[]>([])
  const [count,setCount] = useState(2)
  const [generating,setGenerating] = useState(false)
  const [suggestError,setSuggestError] = useState('')
  const [sourceVersion,setSourceVersion] = useState(0)
  const [evidence,setEvidence] = useState<QuizSuggestion['sources']>([])
  const flight = useRef<AbortController | null>(null),
    lastSavedId = useRef<string | undefined>(undefined),
    seeded = useRef(false)
  useEffect(()=>()=>flight.current?.abort(),[])
  const action = useQuizAction('/quiz/library/' + encodeURIComponent(rid), () => {
    resource.reload()
    const savedId = lastSavedId.current
    lastSavedId.current = undefined
    onSaved?.(savedId)
  })
  function edit(d: QuizDefinition, version = resource.data?.sourceVersion ?? 0, sources: QuizSuggestion['sources'] = []) {
    setDraft(structuredClone(d))
    setSelected(0)
    setPreview(false)
    setSourceVersion(version)
    setEvidence(sources)
    setPicking(false)
  }
  const q = draft?.questions[selected],
    first = source || resource.data?.slides[0]?.id || ''
  function cloneDefinition(d: QuizDefinition) {
    setSuggestError('')
    edit({
      id: crypto.randomUUID(),
      title: (d.title.trim() + ' (Bản sao)').slice(0, 160),
      seconds: d.seconds,
      version: 0,
      approved: false,
      questions: d.questions.map((item) => ({
        ...structuredClone(item),
        id: crypto.randomUUID(),
      })),
    })
  }
  async function suggest() {
    if (!resource.data || flight.current || !sourceIds.length) return
    const controller = new AbortController()
    flight.current = controller
    setGenerating(true)
    setSuggestError('')
    try {
      const result = await api<QuizSuggestion>('/quiz/library/'+encodeURIComponent(rid)+'/suggest',
        {sources:sourceIds, count, sourceVersion:resource.data.sourceVersion, requestId: crypto.randomUUID()}, undefined, controller.signal)
      if (!controller.signal.aborted) edit(result.draft,result.sourceVersion,result.sources)
    } catch (e) {
      if (!controller.signal.aborted) setSuggestError(explainSuggestError(e))
    } finally {
      flight.current = null
      if (!controller.signal.aborted) setGenerating(false)
    }
  }
  async function suggestVariant(d: QuizDefinition) {
    if (!resource.data || flight.current) return
    const validSlides = new Set(resource.data.slides.map((s) => s.id))
    const fromQuestions = [...new Set(d.questions.flatMap((x) => x.sources))]
      .filter((id) => validSlides.has(id))
      .slice(0, 50)
    const chosenSources = fromQuestions.length ? fromQuestions : first ? [first] : []
    if (!chosenSources.length) return
    const avoidStems = d.questions
      .map((x) => x.stem.trim())
      .filter(Boolean)
      .slice(0, 20)
    const variantCount = Math.min(10, Math.max(1, d.questions.length || 2))
    const baseTitle = (d.title.trim() + ' (Tương tự)').slice(0, 160)
    const controller = new AbortController()
    flight.current = controller
    setGenerating(true)
    setSuggestError('')
    try {
      const result = await api<QuizSuggestion>(
        '/quiz/library/' + encodeURIComponent(rid) + '/suggest',
        {
          sources: chosenSources,
          count: variantCount,
          sourceVersion: resource.data.sourceVersion,
          avoidStems,
          baseTitle,
          requestId: crypto.randomUUID(),
        },
        undefined,
        controller.signal
      )
      if (!controller.signal.aborted) {
        const nextDraft = result.draft.title?.trim()
          ? result.draft
          : { ...result.draft, title: baseTitle }
        edit(nextDraft, result.sourceVersion, result.sources)
      }
    } catch (e) {
      if (!controller.signal.aborted) setSuggestError(explainSuggestError(e))
    } finally {
      flight.current = null
      if (!controller.signal.aborted) setGenerating(false)
    }
  }
  useEffect(() => {
    if (seeded.current || !resource.data) return
    if (initialClone) {
      seeded.current = true
      cloneDefinition(initialClone)
    } else if (initialSuggestFrom) {
      seeded.current = true
      void suggestVariant(initialSuggestFrom)
    }
  }, [resource.data, initialClone, initialSuggestFrom])
  function patch(values: Partial<QuizDefinition>) {
    setDraft((d) => d && { ...d, ...values })
  }
  function change(q: Partial<QuizQuestion>) {
    if (draft)
      patch({ questions: draft.questions.map((x, i) => (i === selected ? { ...x, ...q } : x)) })
  }
  function save(approve: boolean) {
    if (draft) {
      lastSavedId.current = draft.id
      void action.send(
        {
          id: draft.id,
          expectedVersion: draft.version,
          sourceVersion: sourceVersion || resource.data?.sourceVersion || 0,
          title: draft.title,
          seconds: draft.seconds,
          questions: draft.questions,
          approve,
        },
        () => setDraft(null)
      )
    }
  }
  const activeSourceIds = new Set(
    preview
      ? draft?.questions.flatMap((item) => item.sources) || []
      : q?.sources || []
  )
  const mergedSlides: { id: string; title: string; text: string }[] = (
    resource.data?.slides || []
  ).map((s) => ({
    id: s.id,
    title: s.title,
    text: evidence.find((e) => e.id === s.id)?.text ?? s.text ?? '',
  }))
  for (const e of evidence)
    if (!mergedSlides.some((s) => s.id === e.id)) mergedSlides.push(e)
  const visibleSources = mergedSlides.filter(
    (s) => activeSourceIds.has(s.id) && (s.text || s.title)
  )
  return (
    <Overlay
      title={draft ? (preview ? 'Xem trước Quiz' : 'Soạn Quiz') : picking ? 'Tạo Quiz từ slide' : 'Quản lý Quiz'}
      onClose={onClose}
    >
      {resource.problem && (
        <p role="alert">
          {resource.problem} <button onClick={resource.reload}>Tải lại</button>
        </p>
      )}
      {action.error && <p role="alert">{action.error}</p>}
      {picking && resource.data ? (
        <div className="quiz-author">
          <fieldset disabled={generating}>
            <legend>Slide làm căn cứ</legend>
            {resource.data.slides.map((s,i)=><label key={s.id} className="quiz-source-choice">
              <input type="checkbox" checked={sourceIds.includes(s.id)} onChange={e=>
                setSourceIds(e.target.checked?[...sourceIds,s.id]:sourceIds.filter(id=>id!==s.id))}/>
              {i+1}. {s.title}
            </label>)}
          </fieldset>
          <label>Số câu hỏi<input type="number" min={1} max={10} value={count} disabled={generating} onChange={e=>setCount(Number(e.target.value))}/></label>
          {suggestError && <p role="alert">{suggestError}</p>}
          <div className="p-actions">
            <Button disabled={generating} onClick={()=>setPicking(false)}>Quay lại</Button>
            <Button icon="spark" tone="primary" disabled={generating || !sourceIds.length || sourceIds.length>50 || !Number.isInteger(count) || count<1 || count>10} onClick={suggest}>
              {generating?'Đang tạo câu hỏi…':'Tạo bản nháp Quiz'}
            </Button>
          </div>
        </div>
      ) : !draft ? (
        <div className="report-block quiz-library">
          <Button
            icon="plus"
            tone="primary"
            disabled={!resource.data || generating}
            onClick={() =>
              edit({
                id: crypto.randomUUID(),
                title: '',
                seconds: 0,
                version: 0,
                approved: false,
                questions: [newQuestion(first)],
              })
            }
          >
            Tạo Quiz thủ công
          </Button>
          <Button icon="spark" disabled={!resource.data?.slides.length || generating} onClick={()=>{
            setSourceIds(first?[first]:[]); setSuggestError(''); setPicking(true)
          }}>Tạo Quiz từ slide bằng AI</Button>
          {generating && <p role="status">Đang tạo câu hỏi tương tự bằng AI…</p>}
          {suggestError && <p role="alert">{suggestError}</p>}
          {resource.data?.definitions.map((d) => (
            <article className="row-between" key={d.id}>
              <div>
                <b>{d.title}</b>
                <small>
                  {d.approved ? 'Đã duyệt' : 'Bản nháp'} · {d.questions.length} câu · v{d.version}
                </small>
              </div>
              <div className="quiz-row-actions">
                <Button disabled={generating} onClick={() => edit(d)}>
                  Sửa Quiz
                </Button>
                <Button disabled={generating} onClick={() => cloneDefinition(d)}>
                  Nhân bản
                </Button>
                <Button
                  icon="spark"
                  disabled={generating || !resource.data?.slides.length}
                  onClick={() => void suggestVariant(d)}
                >
                  Tạo câu tương tự (AI)
                </Button>
              </div>
            </article>
          ))}
          {resource.data && !resource.data.definitions.length && (
            <p>Chưa có Quiz cho phiên bản bài giảng này.</p>
          )}
        </div>
      ) : (
        <div className="quiz-author">
          <div className="p-tabs">
            <Button onClick={() => setDraft(null)}>Danh sách Quiz</Button>
            <Button onClick={() => setPreview(!preview)}>
              {preview ? 'Tiếp tục soạn' : 'Xem trước Quiz'}
            </Button>
          </div>
          {preview ? (
            <>
              <h3>{draft.title}</h3>
              {draft.questions.map((item, i) => (
                <section key={item.id} className="report-chart">
                  <h4>
                    Câu {i + 1} · {item.stem}
                  </h4>
                  {item.options.map((v, j) => (
                    <p key={j}>
                      {'ABCD'[j]}. {v}
                      {j === item.correct ? ' ✓' : ''}
                    </p>
                  ))}
                  <p>{item.explanation}</p>
                </section>
              ))}
            </>
          ) : (
            <>
              <label>
                Tên Quiz
                <input
                  value={draft.title}
                  maxLength={160}
                  onChange={(e) => patch({ title: e.target.value })}
                />
              </label>
              <label>
                Thời gian (giây, 0 = không giới hạn)
                <input
                  type="number"
                  min="0"
                  max="86400"
                  value={draft.seconds}
                  onChange={(e) => patch({ seconds: Number(e.target.value) })}
                />
              </label>
              <div className="row-between">
                <label>
                  Câu đang soạn
                  <select value={selected} onChange={(e) => setSelected(+e.target.value)}>
                    {draft.questions.map((item, i) => (
                      <option key={item.id} value={i}>
                        Câu {i + 1}
                      </option>
                    ))}
                  </select>
                </label>
                <Button
                  onClick={() => {
                    patch({ questions: [...draft.questions, newQuestion(first)] })
                    setSelected(draft.questions.length)
                  }}
                >
                  Thêm câu
                </Button>
                {q && (
                  <Button
                    onClick={() => {
                      patch({ questions: draft.questions.filter((_, i) => i !== selected) })
                      setSelected(Math.max(0, selected - 1))
                    }}
                  >
                    Xóa câu
                  </Button>
                )}
              </div>
              {q && (
                <fieldset>
                  <legend>Câu {selected + 1}</legend>
                  <label>
                    Nội dung câu hỏi
                    <textarea
                      value={q.stem}
                      maxLength={1000}
                      onChange={(e) => change({ stem: e.target.value })}
                    />
                  </label>
                  {q.options.map((v, i) => (
                    <div key={i} className="quiz-option-row">
                      <label>
                        Phương án {'ABCD'[i]}
                        <input
                          value={v}
                          maxLength={500}
                          onChange={(e) =>
                            change({
                              options: q.options.map((o, j) => (j === i ? e.target.value : o)),
                            })
                          }
                        />
                      </label>
                      {q.options.length > 2 && (
                        <Button
                          tone="quiet"
                          icon="close"
                          label={'Xóa lựa chọn ' + 'ABCD'[i]}
                          onClick={() => {
                            const nextOptions = q.options.filter((_, j) => j !== i)
                            const nextCorrect =
                              q.correct === null
                                ? null
                                : q.correct === i
                                  ? null
                                  : q.correct > i
                                    ? q.correct - 1
                                    : q.correct
                            change({ options: nextOptions, correct: nextCorrect })
                          }}
                        />
                      )}
                    </div>
                  ))}
                  {q.options.length < 4 && (
                    <div>
                      <Button
                        icon="plus"
                        onClick={() => change({ options: [...q.options, ''] })}
                      >
                        Thêm lựa chọn {'ABCD'[q.options.length]}
                      </Button>
                    </div>
                  )}
                  <div className="row-between">
                    <label>
                      Đáp án đúng
                      <select
                        value={q.correct !== null && q.correct < q.options.length ? q.correct : ''}
                        onChange={(e) =>
                          change({ correct: e.target.value === '' ? null : +e.target.value })
                        }
                      >
                        <option value="">Chọn đáp án</option>
                        {q.options.map((_, i) => {
                          const letter = 'ABCD'[i]
                          return (
                            <option key={letter} value={i}>
                              {letter}
                            </option>
                          )
                        })}
                      </select>
                    </label>
                    <label>
                      Điểm câu hỏi
                      <input
                        type="number"
                        min="1"
                        max="1000"
                        value={q.points}
                        onChange={(e) => change({ points: +e.target.value })}
                      />
                    </label>
                  </div>
                  <label>
                    Giải thích đáp án
                    <textarea
                      maxLength={1500}
                      value={q.explanation}
                      onChange={(e) => change({ explanation: e.target.value })}
                    />
                  </label>
                  <label>
                    Slide nguồn
                    <select
                      multiple
                      value={q.sources}
                      onChange={(e) =>
                        change({ sources: Array.from(e.target.selectedOptions, (o) => o.value) })
                      }
                    >
                      {resource.data?.slides.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.title}
                        </option>
                      ))}
                    </select>
                  </label>
                </fieldset>
              )}
            </>
          )}
          <div className="p-actions">
            {visibleSources.length > 0 && (
              <details className="quiz-source-evidence" open={evidence.length > 0}>
                <summary>Đối chiếu slide nguồn</summary>
                {visibleSources.map((s) => (
                  <section key={s.id}>
                    <b>{s.title}</b>
                    {s.text && <p style={{ whiteSpace: 'pre-line' }}>{s.text}</p>}
                  </section>
                ))}
              </details>
            )}
            <Button disabled={action.busy || !draft.title.trim()} onClick={() => save(false)}>
              Lưu nháp
            </Button>
            <Button
              tone="primary"
              disabled={action.busy || !draft.title.trim()}
              onClick={() => save(true)}
            >
              Duyệt Quiz
            </Button>
          </div>
        </div>
      )}
    </Overlay>
  )
}
