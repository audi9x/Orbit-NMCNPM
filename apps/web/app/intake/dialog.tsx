'use client'
import { useEffect, useRef, useState } from 'react'
import {
  SlideRenderer,
  outlineBody,
  slideBodyText,
  type SlidePublic,
  type DesignId,
  withOutline,
  type DocumentContent,
  type IntakePreview,
  type IntakeTarget,
  type OutlineEdit,
} from '@classroom/slides'
import { Button, Overlay } from '../foundation/ui'
import { Icon } from '../foundation/icons'
import {
  TemplatePicker,
  type AiInputMode,
  type AiSourceStyle,
} from './template-picker'
import { api, ApiError, message } from '../lib'
import './intake.css'

type Kind = 'ai' | 'pptx'
type Destination = {
  target: IntakeTarget
  source: SlidePublic
  document?: DocumentContent
  count: number
  initialDesign?: DesignId
}
const errors: Record<string, string> = {
  AI_REQUEST_COUNT_RANGE: 'Hãy yêu cầu từ 2 đến 20 slide cho mỗi bản nháp.',
  AI_INPUT: 'Kiểm tra nội dung, giới hạn độ dài và số slide.',
  PPTX_INVALID: 'Tệp không phải bản trình chiếu .pptx hợp lệ hoặc đã bị hỏng.',
  PPTX_NO_TEXT: 'Không tìm thấy văn bản có thể chỉnh sửa trong tệp.',
  PPTX_LIMIT: 'Tệp hoặc tài nguyên trong tệp vượt giới hạn nhập.',
  PPTX_UNSAFE: 'Gói PowerPoint có thành phần không an toàn.',
  PPTX_EXTERNAL: 'Tệp tham chiếu tài nguyên ngoài không được phép nhập.',
  PPTX_RUNTIME: 'Bộ đọc PowerPoint chưa sẵn sàng trên máy chủ.',
  PPTX_TIMEOUT: 'Đã hết thời gian phân tích PowerPoint.',
  STALE_REVISION:
    'Bài giảng đã thay đổi ở nơi khác. Nội dung đang sửa vẫn được giữ tại đây. Hãy đối chiếu bản mới trước khi nhập.',
  INTAKE_RATE: 'Đang có yêu cầu khác hoặc đã gửi quá nhanh. Hãy thử lại sau.',
  INTAKE_CAPACITY: 'Đã đạt giới hạn bản xem trước đang mở.',
  INTAKE_SIZE: 'Nội dung vượt giới hạn của bài giảng.',
  INTAKE_MISSING: 'Bản xem trước đã bị hủy hoặc hết hạn.',
  INTAKE_EXPIRED: 'Bản xem trước đã hết hạn. Hãy tạo lại.',
}
export function IntakeDialog({
  initial,
  destination,
  onClose,
  onCommitted,
}: {
  initial: Kind | 'source' | 'choose'
  destination?: Destination
  onClose: () => void
  onCommitted: (id: string, first: string) => void | Promise<void>
}) {
  const [kind, setKind] = useState<Kind | 'choose'>(initial === 'source' ? 'ai' : initial),
    [inputMode, setInputMode] = useState<AiInputMode>(
      initial === 'source' ? 'source' : 'instruction'
    ),
    [useSource, setUseSource] = useState(false),
    [busy, setBusy] = useState<'' | 'read' | 'commit'>(''),
    [error, setError] = useState(''),
    [draft, setDraft] = useState<IntakePreview | null>(null),
    [edits, setEdits] = useState<OutlineEdit[]>([]),
    [index, setIndex] = useState(0),
    [file, setFile] = useState<File | null>(null),
    [design, setDesign] = useState<DesignId>(destination?.initialDesign ?? 'minimal'),
    [instruction, setInstruction] = useState(''),
    [sourceText, setSourceText] = useState(() =>
      initial === 'source' && destination
        ? [destination.source.title, slideBodyText(destination.source)].filter(Boolean).join('\n\n')
        : ''
    ),
    [sourceStyle, setSourceStyle] = useState<AiSourceStyle>('giải thích'),
    [slideCount, setSlideCount] = useState(5),
    [audience, setAudience] = useState('')
  const request = useRef<AbortController | null>(null),
    previewId = useRef(''),
    chooser = useRef<HTMLInputElement>(null),
    inFlight = useRef(false),
    aiRequest = useRef({ signature: '', id: '' })
  const discard = () => {
    const id = previewId.current
    previewId.current = ''
    aiRequest.current = { id: '', signature: '' }
    if (id) void api('/intake/' + id + '/cancel', {}).catch(() => {})
  }
  useEffect(
    () => () => {
      request.current?.abort()
      discard()
    },
    []
  )
  function close() {
    if (busy === 'commit') return
    request.current?.abort()
    discard()
    onClose()
  }
  const err = (e: unknown) => setError((e instanceof ApiError && errors[e.message]) || message(e))
  function choose(f?: File) {
    if (!f) return
    if (!/\.pptx$/i.test(f.name) || f.size > 20 * 1024 * 1024) {
      setError(f.size > 20 * 1024 * 1024 ? errors.PPTX_LIMIT : errors.PPTX_INVALID)
      setFile(null)
    } else {
      setError('')
      setFile(f)
    }
  }
  async function analyze() {
    if (inFlight.current || kind === 'choose') return
    inFlight.current = true
    setError('')
    setBusy('read')
    const c = new AbortController()
    request.current = c
    try {
      let result: IntakePreview
      if (kind === 'ai') {
        const form =
          inputMode === 'source'
            ? {
                mode: 'source' as const,
                templateId: design,
                source: sourceText.trim(),
                style: sourceStyle,
                count: slideCount,
                language: 'vi' as const,
                ...(audience.trim() ? { audience: audience.trim() } : {}),
                ...(useSource && destination ? { sourceSlide: destination.source.slideId } : {}),
              }
            : {
                templateId: design,
                instruction: instruction.trim(),
                ...(useSource && destination ? { sourceSlide: destination.source.slideId } : {}),
              }
        const signature = JSON.stringify([form, destination?.target])
        if (signature !== aiRequest.current.signature)
          aiRequest.current = { signature, id: crypto.randomUUID() }
        result = await api(
          '/intake/ai',
          {
            ...form,
            target: destination?.target,
            requestId: aiRequest.current.id,
          },
          undefined,
          c.signal
        )
      } else {
        if (!file) throw new ApiError(400, 'PPTX_INVALID')
        const q = new URLSearchParams({ name: file.name })
        if (destination)
          for (const [k, v] of Object.entries(destination.target)) q.set(k, String(v))
        const res = await fetch('/api/intake/pptx?' + q, {
          method: 'POST',
          credentials: 'same-origin',
          headers: {
            'Content-Type':
              'application/vnd.openxmlformats-officedocument.presentationml.presentation',
          },
          body: file,
          signal: c.signal,
        })
        const data = await res.json().catch(() => ({}))
        if (!res.ok) throw new ApiError(res.status, data.message || 'PPTX_INVALID')
        result = data
      }
      if (c.signal.aborted) return
      previewId.current = result.id
      setDraft(result)
      setIndex(0)
      if (kind === 'ai')
        setEdits(
          result.slides.map((s) => ({
            title: s.title,
            body: outlineBody(s)?.text || '',
            notes: s.notes || '',
          }))
        )
    } catch (e) {
      if (!c.signal.aborted) err(e)
    } finally {
      inFlight.current = false
      if (!c.signal.aborted) setBusy('')
    }
  }
  async function confirm() {
    if (!draft || inFlight.current) return
    inFlight.current = true
    setBusy('commit')
    setError('')
    try {
      const ack = await api<{ deck: string }>('/intake/' + draft.id + '/confirm', {
        reviewed: true,
        document: destination?.document,
        outline: kind === 'ai' ? edits : undefined,
      })
      previewId.current = ''
      await onCommitted(ack.deck, draft.slides[0].slideId)
    } catch (e) {
      err(e)
    } finally {
      inFlight.current = false
      setBusy('')
    }
  }
  const ai = kind === 'ai',
    steps = ai ? ['Yêu cầu', 'Bản nháp', 'Editor'] : ['Chọn tệp', 'Xem trước', 'Editor']
  const list = draft ? (ai ? withOutline(draft.slides, edits) : draft.slides) : [],
    slide = list[index]
  const displayed =
    slide && destination && slide.visual.template === 'sheet'
      ? { ...slide, visual: { ...slide.visual, number: destination.count + index + 1 } }
      : slide
  const countWarning = draft?.warnings.find(w => 'kind' in w)
  const importWarnings = draft?.warnings.filter(w => 'slide' in w) ?? []
  function edit(field: 'title' | 'body' | 'notes', value: string) {
    setEdits((old) => old.map((v, i) => (i === index ? { ...v, [field]: value } : v)))
  }
  return (
    <Overlay
      title={
        kind === 'choose' ? 'Nhập nội dung' : ai ? (destination ? 'Tạo thêm slide bằng AI' : 'Tạo bài giảng bằng AI') : 'Import PowerPoint'
      }
      onClose={close}
    >
      <div className={ai ? "intake-flow ai-intake" : "intake-flow"}>
        {kind === 'choose' ? (
          <>
            <p>Slide đã duyệt sẽ được thêm vào cuối bài giảng đang mở.</p>
            <div className="p-actions">
              <Button
                icon="spark"
                onClick={() => {
                  setInputMode('instruction')
                  setKind('ai')
                }}
              >
                Tạo bằng AI
              </Button>
              <Button
                icon="notes"
                onClick={() => {
                  setInputMode('source')
                  setKind('ai')
                }}
              >
                Dán nội dung có sẵn
              </Button>
              <Button icon="layers" onClick={() => setKind('pptx')}>
                Import PowerPoint
              </Button>
              {destination && <Button icon="slides" onClick={()=>{
                setInstruction(['Tạo thêm slide dựa trên nội dung sau.',destination.source.title,slideBodyText(destination.source)].filter(Boolean).join('\n\n'))
                setInputMode('instruction')
                setUseSource(true)
                setKind('ai')
              }}>Dùng nội dung slide đang chọn</Button>}
            </div>
          </>
        ) : (
          <>
            {(!ai || busy || draft) && <ol className="flow-stages">
              {steps.map((s, i) => (
                <li
                  key={s}
                  className={i === (draft ? 1 : 0) ? 'now' : draft && i === 0 ? 'complete' : ''}
                >
                  <b>{draft && i === 0 ? '✓' : i + 1}</b>
                  {s}
                </li>
              ))}
            </ol>}
            {busy === 'read' ? (
              <div className="flow-card p-state" role="status">
                <i className="spinner" />
                <h3>{ai ? 'Đang tạo bản nháp…' : 'Đang tải lên và phân tích…'}</h3>
                <Button onClick={close}>Hủy</Button>
              </div>
            ) : draft ? (
              <div className="flow-card">
                <div className="row-between">
                  <h3>{ai ? 'Bản nháp đề xuất' : 'Xem trước PowerPoint'}</h3>
                  <span className="p-badge working">{list.length} slide</span>
                </div>
                {countWarning && (
                  <p role="alert">
                    {countWarning.defaulted ? 'Số slide mặc định' : 'Số slide yêu cầu'} là {countWarning.expected}.
                    {' '}Gemini đã trả về {countWarning.actual} slide. Bạn có thể chấp nhận bản nháp này hoặc sửa yêu cầu.
                  </p>
                )}
                {!ai && (
                  <>
                    <p>
                      {draft.title} · {file?.name}
                    </p>
                    <div className="import-previews intake-thumbs">
                      {list
                        .slice(Math.floor(index / 4) * 4, Math.floor(index / 4) * 4 + 4)
                        .map((s, j) => {
                          const pos = Math.floor(index / 4) * 4 + j
                          return (
                            <button
                              type="button"
                              key={s.slideId}
                              aria-pressed={index === pos}
                              aria-label={'Xem slide ' + (pos + 1)}
                              onClick={() => setIndex(pos)}
                            >
                              <SlideRenderer
                                slide={s}
                                tools={{
                                  image: (id, alt) => (
                                    <img
                                      loading="lazy"
                                      alt={alt}
                                      src={'/api/intake/' + draft.id + '/media/' + id}
                                    />
                                  ),
                                }}
                              />
                              <strong>Slide {pos + 1}</strong>
                            </button>
                          )
                        })}
                    </div>
                  </>
                )}
                <label className="p-label">
                  Slide xem trước
                  <select value={index} onChange={(e) => setIndex(+e.target.value)}>
                    {list.map((s, i) => (
                      <option key={s.slideId} value={i}>
                        {i + 1} · {s.title}
                      </option>
                    ))}
                  </select>
                </label>
                {displayed && (
                  <div className="intake-paper uf-stage">
                    <SlideRenderer
                      slide={displayed}
                      tools={{
                        image: (asset, alt) => (
                          <img src={'/api/intake/' + draft.id + '/media/' + asset} alt={alt} />
                        ),
                      }}
                    />
                  </div>
                )}
                {ai && edits[index] && (
                  <div className="ai-outline">
                    <div>
                      <b>{index + 1}</b>
                      <label>
                        Tiêu đề slide
                        <input
                          maxLength={75}
                          value={edits[index].title}
                          onChange={(e) => edit('title', e.target.value)}
                        />
                      </label>
                      <label>
                        Nội dung
                        <textarea
                          aria-label="Nội dung"
                          rows={3}
                          maxLength={1200}
                          value={edits[index].body}
                          onChange={(e) => edit('body', e.target.value)}
                        />
                      </label>
                      <label>
                        Ghi chú giảng viên
                        <textarea
                          aria-label="Ghi chú giảng viên"
                          rows={3}
                          maxLength={3000}
                          value={edits[index].notes ?? ''}
                          onChange={(e) => edit('notes', e.target.value)}
                          placeholder="Ghi chú riêng chỉ hiển thị trên màn hình giảng viên…"
                        />
                      </label>
                    </div>
                  </div>
                )}
                {!ai && slide?.notes && (
                  <details>
                    <summary>Ghi chú giảng viên</summary>
                    <p>{slide.notes}</p>
                  </details>
                )}
                {importWarnings.length > 0 && (
                  <details open>
                    <summary>Cảnh báo tương thích ({importWarnings.length})</summary>
                    <ul>
                      {importWarnings.map((w, i) => (
                        <li key={i}>
                          Slide {w.slide} · {w.object} — {w.message}
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
                <div className="p-actions intake-sticky-actions">
                  <Button
                    disabled={!!busy}
                    onClick={() => {
                      discard()
                      setDraft(null)
                      setError('')
                    }}
                  >
                    {ai ? 'Sửa yêu cầu' : 'Chọn tệp khác'}
                  </Button>
                  <Button tone="primary" disabled={!!busy} onClick={confirm}>
                    {busy === 'commit'
                      ? 'Đang lưu…'
                      : destination
                        ? 'Chấp nhận và thêm slide'
                        : 'Chấp nhận và mở Editor'}
                  </Button>
                </div>
              </div>
            ) : ai ? (
              <TemplatePicker
                selected={design}
                inputMode={inputMode}
                setInputMode={setInputMode}
                instruction={instruction}
                setInstruction={setInstruction}
                sourceText={sourceText}
                setSourceText={setSourceText}
                sourceStyle={sourceStyle}
                setSourceStyle={setSourceStyle}
                slideCount={slideCount}
                setSlideCount={setSlideCount}
                audience={audience}
                setAudience={setAudience}
                append={!!destination}
                error={error}
                setSelected={setDesign}
                onClose={close}
                onGenerate={analyze}
              />
            ) : (
              <div className="flow-card">
                <h3>Tệp PowerPoint</h3>
                <div
                  className="drop-zone"
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault()
                    choose(e.dataTransfer.files[0])
                  }}
                >
                  <Icon name="layers" />
                  <h3>{file ? file.name : 'Kéo và thả tệp vào đây'}</h3>
                  <p>.pptx · Tối đa 20 MiB</p>
                  <Button onClick={() => chooser.current?.click()}>Chọn tệp</Button>
                  <input
                    ref={chooser}
                    aria-label="Tệp PowerPoint"
                    type="file"
                    accept=".pptx"
                    hidden
                    onChange={(e) => choose(e.target.files?.[0])}
                  />
                </div>
                <Button tone="primary" disabled={!file} onClick={analyze}>
                  Tải lên và phân tích
                </Button>
              </div>
            )}
            {error && (!ai || draft) && <p role="alert">{error}</p>}
          </>
        )}
      </div>
    </Overlay>
  )
}
