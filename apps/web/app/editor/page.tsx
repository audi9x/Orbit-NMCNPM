'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import { SessionLaunch } from '../foundation/session-launch'
import type { StartClass } from '../../../../shared/roster'
import {
  defaultSlideTextColor,
  designOf,
  newObject,
  newSlide,
  outlineBody,
  slideBodyText,
  type CanvasObject,
  type DraftSlide,
  type EditorDocument,
  type SlideAiAction,
  type SlideAiRequest,
  type SlideAiResult,
  type SlideWarningItem,
} from '@classroom/slides'
import { api, ApiError, message } from '../lib'
import { Brand, Button, Overlay, RoomState, Stage } from '../foundation/ui'
import { Icon } from '../foundation/icons'
import { EditorCanvas } from './canvas'
import { Properties } from './properties'
import { Library } from '../quiz/library'
import { IntakeDialog } from '../intake/dialog'
import {
  applyPedagogicalLayout,
  applySlideAi,
  bodyOf,
  duplicateObject,
  hasChanges,
  modify,
  nudgeFrame,
  objectChange,
  pedagogicalLayouts,
  renumber,
  toggleTextStyle,
  upgradeClassicSlideToCanvas,
  useHistory,
  type PedagogicalLayoutId,
} from './model'
import './editor.css'

function editorMessage(e: unknown) {
  if (e instanceof ApiError) {
    if (e.status === 409)
      return 'Bài giảng đã được cập nhật ở nơi khác. Nội dung bạn đang sửa vẫn còn. Mở lại bản trên máy chủ để đối chiếu.'
    if (e.message === 'INVALID_IMAGE') return 'Chọn một ảnh PNG, JPEG hoặc WebP có thể mở được.'
    if (e.message === 'IMAGE_LIMIT') return 'Ảnh vượt giới hạn 4 MB. Hãy chọn ảnh nhỏ hơn.'
    if (e.status === 413) return 'Nội dung vượt dung lượng cho phép.'
    if (e.status === 422)
      return 'Slide có thuộc tính chưa thể chuyển sang Editor. Bản gốc vẫn được lưu đầy đủ.'
    if (e.status === 400)
      return 'Không thể lưu nội dung. Kiểm tra tên bài, tiêu đề slide, ảnh và thuộc tính.'
  }
  return message(e)
}
const slideAiErrors: Record<string, string> = {
  AI_NOT_CONFIGURED: 'Gemini chưa được cấu hình trên máy chủ.',
  AI_CREDENTIAL: 'Khóa Gemini trên máy chủ không hợp lệ.',
  AI_MODEL: 'Mô hình AI chưa khả dụng.',
  AI_QUOTA: 'Đã chạm hạn mức Gemini. Vui lòng thử lại sau ít phút.',
  AI_TIMEOUT: 'Yêu cầu AI đã hết thời gian chờ. Hãy thử lại.',
  AI_BLOCKED: 'Nội dung bị bộ lọc an toàn của AI từ chối.',
  AI_INVALID_OUTPUT: 'Phản hồi từ AI chưa đúng định dạng. Hãy thử tạo lại.',
  AI_INPUT: 'Kiểm tra tiêu đề và nội dung slide (tối đa 12.000 ký tự).',
  INTAKE_RATE: 'Đang có yêu cầu AI khác hoặc thao tác quá nhanh. Hãy thử lại sau.',
}

const slideAiActions: { id: SlideAiAction; label: string; hint: string }[] = [
  {
    id: 'notes',
    label: 'Gợi ý ghi chú thuyết trình',
    hint: 'Tạo lời giảng, ví dụ minh họa và câu hỏi gợi mở riêng cho giảng viên (giữ nguyên mặt slide).',
  },
  {
    id: 'shorten',
    label: 'Rút gọn chữ trên slide',
    hint: 'Cô đọng đoạn dài thành 2–4 ý chính dễ đọc trên màn chiếu, bảo toàn ảnh và bố cục.',
  },
  {
    id: 'rewrite',
    label: 'Viết lại rõ hơn',
    hint: 'Diễn đạt lại tiêu đề và nội dung trên slide mạch lạc, súc tích hơn cho buổi giảng.',
  },
]

function SlideAiModal({
  deck,
  rid,
  slide,
  selectedId,
  onClose,
  onSplitDeck,
  onApply,
}: {
  deck: string
  rid: string
  slide: DraftSlide
  selectedId: string
  onClose: () => void
  onSplitDeck: () => void
  onApply: (patch: { action: SlideAiAction; title: string; body: string; notes?: string }) => void
}) {
  const [action, setAction] = useState<SlideAiAction>('notes')
  const [instruction, setInstruction] = useState('')
  const [saveDetailsToNotes, setSaveDetailsToNotes] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<SlideAiResult | null>(null)
  const [draftTitle, setDraftTitle] = useState(slide.title)
  const [draftBody, setDraftBody] = useState('')
  const [draftNotes, setDraftNotes] = useState(slide.notes)
  const abortRef = useRef<AbortController | null>(null)
  const reqRef = useRef({ sig: '', id: '' })

  useEffect(() => () => abortRef.current?.abort(), [])

  const titleObjId = slide.visual.template === 'sheet' ? slide.visual.titleObject : undefined
  const selectedObj = slide.visual.objects.find(
    (o) => o.id === selectedId && o.type === 'text' && o.id !== titleObjId
  )
  const sourceBody = (
    (selectedObj?.type === 'text' ? selectedObj.text : slideBodyText(slide)) || slide.title
  ).slice(0, 12000)

  async function generate() {
    if (busy || (!slide.title.trim() && !sourceBody.trim())) return
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    setBusy(true)
    setError('')
    try {
      const payload: SlideAiRequest = {
        action,
        deck,
        rid,
        slideId: slide.slideId,
        title: slide.title.slice(0, 300) || 'Slide bài giảng',
        body: sourceBody,
        ...(slide.notes.trim() ? { notes: slide.notes.slice(0, 4000) } : {}),
        ...(instruction.trim() ? { instruction: instruction.trim() } : {}),
      }
      const sig = JSON.stringify(payload)
      if (reqRef.current.sig !== sig) reqRef.current = { sig, id: crypto.randomUUID() }
      const out = await api<SlideAiResult>(
        '/intake/slide-ai',
        { ...payload, requestId: reqRef.current.id },
        undefined,
        controller.signal
      )
      if (controller.signal.aborted) return
      setResult(out)
      setDraftTitle(out.title || slide.title)
      setDraftBody(out.body || out.points.join('\n'))
      if (action === 'notes') {
        setDraftNotes(out.notes)
      } else if (action === 'shorten') {
        setDraftNotes(
          saveDetailsToNotes
            ? [slide.notes.trim(), out.notes.trim()].filter(Boolean).join('\n\n')
            : slide.notes
        )
      } else {
        setDraftNotes(out.notes.trim() || slide.notes)
      }
    } catch (e) {
      if (!controller.signal.aborted) {
        setError((e instanceof ApiError && slideAiErrors[e.message]) || message(e))
      }
    } finally {
      if (!controller.signal.aborted) setBusy(false)
    }
  }

  function close() {
    abortRef.current?.abort()
    onClose()
  }

  const activeMeta = slideAiActions.find((a) => a.id === action)!

  return (
    <Overlay title="Hỗ trợ AI trên slide" onClose={close}>
      <div className="slide-ai-dialog">
        <div className="slide-ai-modes" role="group" aria-label="Tác vụ AI trên slide">
          {slideAiActions.map((item) => (
            <button
              key={item.id}
              type="button"
              className={'slide-ai-mode' + (action === item.id ? ' is-active' : '')}
              aria-pressed={action === item.id}
              disabled={busy}
              onClick={() => {
                setAction(item.id)
                setResult(null)
                setError('')
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
        <p className="slide-ai-hint">{activeMeta.hint}</p>
        {action === 'shorten' && (
          <label className="check-line">
            <input
              type="checkbox"
              checked={saveDetailsToNotes}
              disabled={busy}
              onChange={(e) => {
                const next = e.target.checked
                setSaveDetailsToNotes(next)
                if (result) {
                  setDraftNotes(
                    next
                      ? [slide.notes.trim(), result.notes.trim()].filter(Boolean).join('\n\n')
                      : slide.notes
                  )
                }
              }}
            />{' '}
            Lưu chi tiết lược bỏ vào Ghi chú giảng viên
          </label>
        )}
        <label className="slide-ai-field">
          Yêu cầu bổ sung (tùy chọn)
          <input
            maxLength={600}
            disabled={busy}
            value={instruction}
            onChange={(e) => setInstruction(e.target.value)}
            placeholder="VD: Dành cho sinh viên năm nhất, thêm câu hỏi thảo luận tình huống…"
          />
        </label>
        <div className="slide-ai-bar">
          <Button
            icon="spark"
            tone={result ? undefined : 'primary'}
            disabled={busy || (!slide.title.trim() && !sourceBody.trim())}
            onClick={() => void generate()}
          >
            {busy ? 'Đang xử lý bằng AI…' : result ? 'Tạo lại đề xuất' : 'Tạo đề xuất AI'}
          </Button>
          <Button
            tone="quiet"
            icon="layers"
            disabled={busy}
            onClick={() => {
              abortRef.current?.abort()
              onSplitDeck()
            }}
          >
            Chia đoạn dài thành nhiều slide…
          </Button>
        </div>
        {error && <p role="alert">{error}</p>}
        {result && (
          <div className="slide-ai-preview">
            <h3>Đề xuất của AI (có thể chỉnh sửa trước khi áp dụng)</h3>
            {action !== 'notes' && (
              <>
                <label className="slide-ai-field">
                  Tiêu đề đề xuất
                  <input
                    maxLength={300}
                    value={draftTitle}
                    onChange={(e) => setDraftTitle(e.target.value)}
                  />
                </label>
                <label className="slide-ai-field">
                  Nội dung trên slide đề xuất
                  <textarea
                    rows={4}
                    maxLength={8000}
                    value={draftBody}
                    onChange={(e) => setDraftBody(e.target.value)}
                  />
                </label>
              </>
            )}
            <label className="slide-ai-field">
              Ghi chú thuyết trình đề xuất
              <textarea
                rows={4}
                maxLength={15000}
                value={draftNotes}
                onChange={(e) => setDraftNotes(e.target.value)}
              />
            </label>
            <div className="uf-dialog-actions">
              <Button disabled={busy} onClick={close}>
                Hủy
              </Button>
              <Button
                tone="primary"
                disabled={busy}
                onClick={() =>
                  onApply({
                    action,
                    title: draftTitle,
                    body: draftBody,
                    notes: draftNotes,
                  })
                }
              >
                Áp dụng vào slide
              </Button>
            </div>
          </div>
        )}
      </div>
    </Overlay>
  )
}

export default function EditorPage() {
  const [initial, setInitial] = useState<EditorDocument | null>(null),
    [error, setError] = useState('')
  useEffect(() => {
    const id = new URLSearchParams(location.search).get('deck')
    if (!id) {
      setError('Chọn một bài giảng trong thư viện.')
      return
    }
    let active = true
    void api<EditorDocument>('/presentations/' + encodeURIComponent(id) + '/editor')
      .then((d) => {
        if (active) setInitial(d)
      })
      .catch((e) => {
        if (active) setError(editorMessage(e))
      })
    return () => {
      active = false
    }
  }, [])
  if (!initial)
    return (
      <RoomState title={error || 'Đang mở Editor'} kind={error ? 'error' : 'loading'}>
        {error && <a href="/">Về thư viện</a>}
      </RoomState>
    )
  return <Workspace initial={initial} />
}

function defaultSelectableId(slide: DraftSlide): string {
  return outlineBody(slide)?.id || slide.visual.objects[0]?.id || ''
}

function Workspace({ initial }: { initial: EditorDocument }) {
  const [meta, setMeta] = useState(initial),
    [state, dispatch] = useHistory(bodyOf(initial))
  const [saved, setSaved] = useState(() => bodyOf(initial))
  const [slideId, setSlideId] = useState(initial.slides[0].slideId)
  const [selected, select] = useState(() => defaultSelectableId(initial.slides[0]))
  const [left, setLeft] = useState(true),
    [right, setRight] = useState(true),
    [modal, setModal] = useState<'' | 'preview' | 'leave' | 'launch'>('')
  const [preview, setPreview] = useState(0),
    [quizOpen, setQuizOpen] = useState(false),
    [intake, setIntake] = useState<'' | 'choose' | 'source'>(''),
    [slideAiOpen, setSlideAiOpen] = useState(false),
    [layoutMenuOpen, setLayoutMenuOpen] = useState(false),
    [dragFromIdx, setDragFromIdx] = useState<number | null>(null),
    [dragOverIdx, setDragOverIdx] = useState<number | null>(null),
    [aiTouched, setAiTouched] = useState<string[]>(() => initial.aiPending ?? []),
    [invalidatedNotice, setInvalidatedNotice] = useState<string[]>([]),
    [task, setTask] = useState(''),
    [failedTask, setFailedTask] = useState(''),
    [problem, setProblem] = useState(''),
    [conflict, setConflict] = useState(false)
  const busy = useRef(false),
    saveRequest = useRef({ document: null as typeof state.doc | null, base: '', id: '' }),
    leave = useRef(false),
    file = useRef<HTMLInputElement>(null),
    replace = useRef(''),
    layoutAnchorRef = useRef<HTMLDivElement>(null),
    startRequest = useRef({ signature: '', id: '' })

  useEffect(() => {
    const bandOf = (w: number) => (w < 780 ? 0 : w < 980 ? 1 : 2)
    let prevBand = bandOf(window.innerWidth)
    const applyBand = (band: number) => {
      if (band === 0) {
        setLeft(false)
        setRight(false)
      } else if (band === 1) {
        setLeft(true)
        setRight(false)
      } else {
        setLeft(true)
        setRight(true)
      }
    }
    if (prevBand < 2) applyBand(prevBand)
    const onResize = () => {
      const nextBand = bandOf(window.innerWidth)
      if (nextBand !== prevBand) {
        prevBand = nextBand
        applyBand(nextBand)
      }
    }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  function openLeft() {
    setLeft(true)
    if (window.innerWidth < 880) setRight(false)
  }
  function openRight() {
    setRight(true)
    if (window.innerWidth < 880) setLeft(false)
  }

  useEffect(() => {
    if (!layoutMenuOpen) return
    const onPointerDown = (e: MouseEvent) => {
      if (!layoutAnchorRef.current?.contains(e.target as Node)) setLayoutMenuOpen(false)
    }
    const onEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLayoutMenuOpen(false)
    }
    window.addEventListener('mousedown', onPointerDown)
    window.addEventListener('keydown', onEscape)
    return () => {
      window.removeEventListener('mousedown', onPointerDown)
      window.removeEventListener('keydown', onEscape)
    }
  }, [layoutMenuOpen])

  const { doc } = state,
    at = Math.max(
      0,
      doc.slides.findIndex((s) => s.slideId === slideId)
    ),
    s = doc.slides[at],
    item = s.visual.objects.find((o) => o.id === selected)
  const dirty = useMemo(() => hasChanges(doc, saved), [doc, saved]),
    needsSave = dirty || meta.status === 'Working',
    canEdit = !task,
    base = '/presentations/' + encodeURIComponent(meta.id)
  const currentSlideWarnings = meta.slideWarnings?.[s.slideId] ?? []
  const isAiPending = !!(meta.aiPending?.includes(s.slideId) || aiTouched.includes(s.slideId))
  const isAiSlide = !!(meta.aiSlides?.includes(s.slideId) || isAiPending)

  const finish = () => dispatch({ kind: 'finish' })
  function edit(fn: (d: typeof doc) => typeof doc, group?: string) {
    if (canEdit) dispatch({ kind: 'change', fn, group })
  }
  function change(fn: (old: DraftSlide) => DraftSlide, group?: string) {
    edit((d) => modify(d, s.slideId, fn), group)
  }
  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => {
      if (!leave.current) {
        e.preventDefault()
        e.returnValue = ''
      }
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])
  async function run(label: string, work: () => Promise<void>) {
    if (busy.current) return
    busy.current = true
    setTask(label)
    setFailedTask('')
    setProblem('')
    setConflict(false)
    finish()
    try {
      await work()
    } catch (e) {
      setFailedTask(label)
      setProblem(editorMessage(e))
      setConflict(e instanceof ApiError && e.status === 409)
    } finally {
      busy.current = false
      setTask('')
    }
  }
  function accept(next: EditorDocument, reset = false) {
    setMeta(next)
    setAiTouched(next.aiPending ?? [])
    const body = bodyOf(next)
    setSaved(body)
    dispatch({ kind: reset ? 'reset' : 'saved', doc: body })
  }
  async function save() {
    const key = meta.rid + ':' + meta.editVersion
    if (saveRequest.current.document !== doc || saveRequest.current.base !== key)
      saveRequest.current = { document: doc, base: key, id: crypto.randomUUID() }
    const validSlideIds = new Set(doc.slides.map((x) => x.slideId))
    const touched = aiTouched.filter((id) => validSlideIds.has(id))
    const next = await api<EditorDocument>(base + '/save', {
      publish: true,
      requestId: saveRequest.current.id,
      rid: meta.rid,
      editVersion: meta.editVersion,
      document: doc,
      ...(touched.length ? { aiTouchedSlides: touched } : {}),
    })
    setInvalidatedNotice(next.invalidatedQuizzes?.length ? next.invalidatedQuizzes : [])
    accept(next)
  }
  function present(selection: StartClass) {
    setModal('')
    void run('Đang mở phiên…', async () => {
      const signature = JSON.stringify([meta.rid, selection])
      if (startRequest.current.signature !== signature)
        startRequest.current = { signature, id: crypto.randomUUID() }
      const { sid } = await api<{ sid: string }>(base + '/sessions', {
        requestId: startRequest.current.id,
        ...selection,
      })
      leave.current = true
      location.assign('/?s=' + encodeURIComponent(sid))
    })
  }
  function library() {
    if (dirty) {
      setModal('leave')
      return
    }
    location.assign('/')
  }
  function choose(next: DraftSlide) {
    finish()
    setSlideId(next.slideId)
    select(defaultSelectableId(next))
  }
  function arrange(cmd: 'add' | 'copy' | 'remove' | 'up' | 'down', to?: number) {
    const slides = [...doc.slides]
    let index = at
    if (cmd === 'add' || cmd === 'copy') {
      const inheritedDesign = designOf(s) ?? doc.slides.map(designOf).find(Boolean)
      const next =
        cmd === 'add'
          ? newSlide(
              doc.title,
              doc.theme || 'space',
              slides.length + 1,
              crypto.randomUUID(),
              crypto.randomUUID(),
              inheritedDesign
            )
          : { ...structuredClone(s), slideId: crypto.randomUUID() }
      slides.splice(++index, 0, next)
    } else if (cmd === 'remove') {
      if (slides.length === 1) return
      slides.splice(index, 1)
      index = Math.min(index, slides.length - 1)
    } else {
      const dest = to ?? at + (cmd === 'up' ? -1 : 1)
      if (dest < 0 || dest >= slides.length || dest === at) return
      slides.splice(dest, 0, slides.splice(at, 1)[0])
      index = dest
    }
    edit((d) => ({ ...d, slides: renumber(slides) }))
    choose(slides[index])
  }
  function addObject(type: CanvasObject['type']) {
    const textColor = defaultSlideTextColor(s)
    const obj = newObject(type, crypto.randomUUID(), s.visual.objects.length, textColor)
    change((old) => ({ ...old, visual: { ...old.visual, objects: [...old.visual.objects, obj] } }))
    select(obj.id)
    requestAnimationFrame(() =>
      document
        .querySelector<HTMLElement>('.canvas-wrap .is-selected')
        ?.focus({ preventScroll: true })
    )
  }
  function duplicateSelected() {
    if (!selected) return
    const newId = crypto.randomUUID()
    const check = duplicateObject(s, selected, newId)
    if (!check) return
    change((old) => duplicateObject(old, selected, newId)?.slide ?? old)
    select(newId)
    requestAnimationFrame(() =>
      document
        .querySelector<HTMLElement>('.canvas-wrap .is-selected')
        ?.focus({ preventScroll: true })
    )
  }
  function upgradeCurrentClassic() {
    if (s.visual.template !== 'classic') return
    const upgraded = upgradeClassicSlideToCanvas(
      s,
      doc.theme || 'space',
      doc.title,
      at + 1,
      () => crypto.randomUUID()
    )
    change(() => upgraded)
    select(defaultSelectableId(upgraded))
  }
  function chooseLayout(layoutId: PedagogicalLayoutId) {
    setLayoutMenuOpen(false)
    const reflowed = applyPedagogicalLayout(
      s,
      layoutId,
      doc.title,
      doc.theme || 'space',
      at + 1,
      () => crypto.randomUUID()
    )
    change(() => reflowed)
    select(defaultSelectableId(reflowed))
  }
  function remove() {
    change((old) => ({
      ...old,
      visual: { ...old.visual, objects: old.visual.objects.filter((o) => o.id !== selected) },
    }))
    select('')
  }
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (
        e.defaultPrevented ||
        modal ||
        intake ||
        quizOpen ||
        slideAiOpen ||
        !canEdit ||
        e.isComposing ||
        e.keyCode === 229
      )
        return
      const targetEl = e.target as Element | null
      const inField = !!targetEl?.closest('input,textarea,select,[contenteditable=true]')
      if (e.ctrlKey || e.metaKey) {
        const k = e.key.toLowerCase()
        if (k === 's') {
          e.preventDefault()
          if (needsSave)
            void run('Đang lưu…', async () => {
              await save()
            })
          return
        }
        if ((k === 'z' || k === 'y') && !inField) {
          e.preventDefault()
          dispatch({ kind: k === 'y' || e.shiftKey ? 'redo' : 'undo' })
          return
        }
        if ((k === 'b' || k === 'i') && !inField && item?.type === 'text') {
          e.preventDefault()
          change((old) =>
            objectChange(old, item.id, (o) => toggleTextStyle(o, k === 'b' ? 'bold' : 'italic'))
          )
          return
        }
        if (k === 'd' && !inField && item) {
          e.preventDefault()
          duplicateSelected()
          return
        }
        return
      }
      if (e.altKey && !inField) {
        if (e.key === 'ArrowUp') {
          e.preventDefault()
          arrange('up')
          return
        }
        if (e.key === 'ArrowDown') {
          e.preventDefault()
          arrange('down')
          return
        }
        return
      }
      const inInteractive =
        !!targetEl?.closest('button,a,summary,[role="dialog"]') &&
        !targetEl?.closest('[data-object]')
      if (inField || inInteractive || !item) return
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault()
        remove()
        return
      }
      if (
        e.key === 'ArrowLeft' ||
        e.key === 'ArrowRight' ||
        e.key === 'ArrowUp' ||
        e.key === 'ArrowDown'
      ) {
        e.preventDefault()
        const step = e.shiftKey ? 0.25 : 1
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0
        change(
          (old) => objectChange(old, item.id, (o) => ({ ...o, frame: nudgeFrame(o.frame, dx, dy) })),
          'nudge:' + item.id
        )
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  function pick() {
    replace.current = selected
    file.current?.click()
  }
  function upload(f: File) {
    const target = replace.current,
      active = s.slideId
    void run('Đang lưu ảnh…', async () => {
      if (f.size > 4 * 1024 * 1024) throw new ApiError(413, 'IMAGE_LIMIT')
      if (!['image/png', 'image/jpeg', 'image/webp'].includes(f.type))
        throw new ApiError(400, 'INVALID_IMAGE')
      const local = URL.createObjectURL(f)
      try {
        const decoded = new Image()
        decoded.src = local
        await decoded.decode()
      } catch {
        throw new ApiError(400, 'INVALID_IMAGE')
      } finally {
        URL.revokeObjectURL(local)
      }
      const response = await fetch('/api' + base + '/media?rid=' + encodeURIComponent(meta.rid), {
        method: 'POST',
        headers: { 'Content-Type': f.type },
        body: f,
        credentials: 'same-origin',
      })
      if (!response.ok) throw new ApiError(response.status, 'UPLOAD_FAILED')
      const { asset } = await response.json()
      const alt = f.name.slice(0, 300)
      dispatch({
        kind: 'change',
        fn: (d) =>
          modify(d, active, (old) =>
            objectChange(old, target, (v) => (v.type === 'image' ? { ...v, asset, alt } : v))
          ),
      })
      select(target)
    })
  }
  const stateLabel =
    task ||
    (problem
      ? failedTask === 'Đang lưu…'
        ? 'Lưu thất bại'
        : 'Thao tác thất bại'
      : dirty
        ? 'Có thay đổi chưa lưu'
        : needsSave
          ? 'Chưa lưu'
          : 'Đã lưu bài giảng')
  return (
    <div className="uf">
      <main className="editor-shell">
        <header className="editor-header">
          <Button icon="left" onClick={library} disabled={!!task}>
            Thư viện
          </Button>
          <div className="editor-title">
            <b title={doc.title}>{doc.title}</b>
            <small role="status">{stateLabel}</small>
          </div>
          <span className="spacer" />
          <div className="editor-header-actions">
            <Button
              icon="left"
              disabled={!canEdit || !state.past.length}
              onClick={() => dispatch({ kind: 'undo' })}
            >
              Hoàn tác
            </Button>
            <Button
              icon="arrow"
              disabled={!canEdit || !state.future.length}
              onClick={() => dispatch({ kind: 'redo' })}
            >
              Làm lại
            </Button>
            <Button
              icon="eye"
              disabled={!!task}
              onClick={() => {
                setPreview(at)
                setModal('preview')
              }}
            >
              Xem trước
            </Button>
            <Button
              icon="notes"
              disabled={!canEdit || !needsSave}
              title="Lưu nội dung đã kiểm tra, bao gồm các slide do AI tạo (Ctrl+S)"
              onClick={() => void run('Đang lưu…', save)}
            >
              Lưu
            </Button>
            <Button
              tone="primary"
              icon="slides"
              disabled={!!task || needsSave}
              title={needsSave ? 'Vui lòng lưu bài giảng trước khi trình chiếu' : undefined}
              onClick={() => setModal('launch')}
            >
              Trình chiếu
            </Button>
          </div>
        </header>
        {problem && (
          <p role="alert" className="editor-error">
            {problem}{' '}
            {conflict && (
              <>
                <Button
                  onClick={() =>
                    void run('Đang tải bản mới…', async () => {
                      const fresh = await api<EditorDocument>(base + '/editor')
                      accept(fresh, true)
                      choose(fresh.slides.find((x) => x.slideId === s.slideId) || fresh.slides[0])
                    })
                  }
                >
                  Tải bản mới nhất tại đây
                </Button>{' '}
                <a href={location.href} target="_blank" rel="noreferrer">
                  Mở bản trên máy chủ
                </a>
              </>
            )}
          </p>
        )}
        {invalidatedNotice.length > 0 && (
          <aside className="editor-quiz-notice" aria-label="Thông báo duyệt lại Quiz">
            <span>
              Đã lưu bài giảng. Quiz ({invalidatedNotice.join(', ')}) đã chuyển về Bản nháp do slide
              nguồn vừa thay đổi — hãy kiểm tra và duyệt lại trước buổi học.
            </span>
            <div className="uf-actions">
              <Button
                icon="quiz"
                disabled={!!task || dirty}
                onClick={() => {
                  setInvalidatedNotice([])
                  setQuizOpen(true)
                }}
              >
                Mở Quản lý Quiz
              </Button>
              <Button
                tone="quiet"
                icon="close"
                label="Đóng thông báo Quiz"
                onClick={() => setInvalidatedNotice([])}
              />
            </div>
          </aside>
        )}
        <div
          className={
            'editor-grid ' + (!left ? 'left-closed ' : '') + (!right ? 'right-closed' : '')
          }
          inert={!!task}
        >
          {left && (
            <aside className="editor-list">
              <div className="row-between">
                <h2>
                  Slide <small>{doc.slides.length}</small>
                </h2>
                <Button label="Thu gọn dàn ý" onClick={() => setLeft(false)}>
                  ‹
                </Button>
              </div>
              <div className="thumb-stack">
                {doc.slides.map((v, i) => {
                  const dropClass =
                    dragOverIdx === i && dragFromIdx !== null && dragFromIdx !== i
                      ? dragFromIdx < i
                        ? ' thumb-drop-after'
                        : ' thumb-drop-before'
                      : ''
                  return (
                    <button
                      type="button"
                      key={v.slideId}
                      className={'thumb-item ' + (at === i ? 'current' : '') + dropClass}
                      aria-label={'Slide ' + (i + 1) + ' · ' + v.title}
                      draggable={canEdit}
                      onDragStart={(e) => {
                        e.dataTransfer.setData('text/plain', v.slideId)
                        setDragFromIdx(i)
                        choose(v)
                      }}
                      onDragOver={(e) => {
                        if (canEdit) {
                          e.preventDefault()
                          if (dragOverIdx !== i) setDragOverIdx(i)
                        }
                      }}
                      onDragEnd={() => {
                        setDragFromIdx(null)
                        setDragOverIdx(null)
                      }}
                      onDrop={(e) => {
                        e.preventDefault()
                        const movedId = e.dataTransfer.getData('text/plain')
                        setDragFromIdx(null)
                        setDragOverIdx(null)
                        if (canEdit && movedId === s.slideId) arrange('down', i)
                      }}
                      onClick={() => choose(v)}
                    >
                      <span>{String(i + 1).padStart(2, '0')}</span>
                      <Stage label={'Hình thu nhỏ ' + (i + 1)} slide={v} media={{ deck: meta.id }} />
                    </button>
                  )
                })}
              </div>
              <div className="thumb-tools" title="Mẹo: Alt+↑ / Alt+↓ để đổi thứ tự slide nhanh">
                {(['add', 'copy', 'remove', 'up', 'down'] as const).map((key, i) => (
                  <Button
                    key={key}
                    disabled={
                      !canEdit ||
                      (key === 'remove' && doc.slides.length === 1) ||
                      (key === 'up' && at === 0) ||
                      (key === 'down' && at === doc.slides.length - 1)
                    }
                    onClick={() => arrange(key)}
                  >
                    {['Thêm', 'Nhân bản', 'Xóa', 'Lên', 'Xuống'][i]}
                  </Button>
                ))}
              </div>
            </aside>
          )}
          <section className="editor-work">
            <div className="editor-tools">
              {!left && (
                <Button icon="layers" onClick={openLeft}>
                  Dàn ý
                </Button>
              )}
              {!right && (
                <Button icon="panel" onClick={openRight}>
                  Thuộc tính
                </Button>
              )}
              <Button icon="notes" disabled={!canEdit} onClick={() => addObject('text')}>
                Văn bản
              </Button>
              <Button icon="eye" disabled={!canEdit} onClick={() => addObject('image')}>
                Ảnh
              </Button>
              <Button icon="grid" disabled={!canEdit} onClick={() => addObject('shape')}>
                Hình khối
              </Button>
              <div className="layout-menu-anchor" ref={layoutAnchorRef}>
                <Button
                  icon="layers"
                  aria-expanded={layoutMenuOpen}
                  disabled={!canEdit || s.visual.template === 'astronomy'}
                  onClick={() => {
                    finish()
                    setLayoutMenuOpen((open) => !open)
                  }}
                >
                  Bố cục nhanh
                </Button>
                {layoutMenuOpen && (
                  <div className="layout-popover" role="group" aria-label="Bố cục sư phạm nhanh">
                    {pedagogicalLayouts.map((l) => (
                      <button
                        key={l.id}
                        type="button"
                        className="layout-option"
                        onClick={() => chooseLayout(l.id)}
                      >
                        <strong>{l.name}</strong>
                        <small>{l.hint}</small>
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <Button
                icon="quiz"
                disabled={!!task || dirty}
                title={dirty ? 'Lưu thay đổi trước khi quản lý Quiz' : undefined}
                onClick={() => setQuizOpen(true)}
              >
                Quản lý Quiz
              </Button>
              <Button
                icon="spark"
                disabled={!canEdit}
                onClick={() => {
                  finish()
                  setSlideAiOpen(true)
                }}
              >
                Hỗ trợ AI
              </Button>
              <Button
                icon="layers"
                disabled={!canEdit}
                onClick={() => {
                  finish()
                  setIntake('choose')
                }}
              >
                Nhập nội dung
              </Button>
              <span className="aspect-pill">16:9</span>
              <input
                type="file"
                hidden
                accept="image/png,image/jpeg,image/webp"
                aria-label="Tệp ảnh"
                ref={file}
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  e.target.value = ''
                  if (f) upload(f)
                }}
              />
            </div>
            {s.visual.template === 'classic' && canEdit && (
              <div className="slide-classic-strip">
                <span>Slide này đang ở chế độ dòng chảy cổ điển (v1).</span>
                <Button onClick={upgradeCurrentClassic}>
                  Chuyển sang bố cục trực quan (Canvas)
                </Button>
              </div>
            )}
            {currentSlideWarnings.length > 0 && !right && (
              <details className="pptx-warning-strip">
                <summary>
                  Lưu ý nhập PowerPoint trên slide này ({currentSlideWarnings.length})
                </summary>
                <ul>
                  {currentSlideWarnings.map((w: SlideWarningItem, idx: number) => (
                    <li key={idx}>
                      <strong>{w.object}:</strong> {w.message}
                    </li>
                  ))}
                </ul>
              </details>
            )}
            <EditorCanvas
              key={s.slideId}
              slide={s}
              deck={meta.id}
              writable={canEdit}
              popoverOpen={layoutMenuOpen}
              selected={selected}
              select={select}
              change={change}
              finish={finish}
              remove={remove}
              duplicate={duplicateSelected}
              upload={pick}
            />
            <label className="speaker-notes">
              <Icon name="notes" /> Ghi chú giảng viên
              <textarea
                aria-label="Ghi chú giảng viên"
                rows={2}
                readOnly={!canEdit}
                placeholder="Thêm ghi chú riêng cho slide này…"
                value={s.notes}
                maxLength={32000}
                onBlur={finish}
                onChange={(e) =>
                  change((old) => ({ ...old, notes: e.target.value }), 'notes:' + s.slideId)
                }
              />
            </label>
          </section>
          {right && (
            <Properties
              doc={doc}
              s={s}
              slideNumber={at + 1}
              isAiSlide={isAiSlide}
              isAiPending={isAiPending}
              slideWarnings={currentSlideWarnings}
              item={item}
              selected={selected}
              select={select}
              edit={edit}
              change={change}
              disabled={!canEdit}
              close={() => setRight(false)}
              remove={remove}
              duplicate={duplicateSelected}
              upload={pick}
              finish={finish}
            />
          )}
        </div>
        {modal === 'launch' && (
          <SessionLaunch
            title={doc.title}
            version={meta.version}
            onClose={() => setModal('')}
            onStart={present}
          />
        )}
        {modal === 'preview' && (
          <Overlay kind="preview" title={doc.title} onClose={() => setModal('')}>
            <Stage
              label="Xem trước bài giảng"
              slide={doc.slides[preview]}
              media={{ deck: meta.id }}
            />
            <div className="uf-preview-nav">
              <Button
                label="Slide trước"
                icon="left"
                disabled={!preview}
                onClick={() => setPreview(preview - 1)}
              />
              <span>
                {preview + 1} / {doc.slides.length}
              </span>
              <Button
                label="Slide tiếp"
                icon="right"
                disabled={preview === doc.slides.length - 1}
                onClick={() => setPreview(preview + 1)}
              />
            </div>
          </Overlay>
        )}
        {slideAiOpen && (
          <SlideAiModal
            deck={meta.id}
            rid={meta.rid}
            slide={s}
            selectedId={selected}
            onClose={() => setSlideAiOpen(false)}
            onSplitDeck={() => {
              setSlideAiOpen(false)
              setIntake('source')
            }}
            onApply={(patch) => {
              finish()
              change((old) => applySlideAi(old, patch, selected))
              setAiTouched((old) => (old.includes(s.slideId) ? old : [...old, s.slideId]))
              setSlideAiOpen(false)
            }}
          />
        )}
        {intake && (
          <IntakeDialog
            initial={intake}
            destination={{
              target: { deck: meta.id, rid: meta.rid, editVersion: meta.editVersion },
              document: dirty ? doc : undefined,
              source: s,
              count: doc.slides.length,
              initialDesign: designOf(s) ?? doc.slides.map(designOf).find(Boolean),
            }}
            onClose={() => setIntake('')}
            onCommitted={async (id, first) => {
              const next = await api<EditorDocument>(
                '/presentations/' + encodeURIComponent(id) + '/editor'
              )
              dispatch({ kind: 'change', fn: () => bodyOf(next) })
              accept(next)
              choose(next.slides.find((s) => s.slideId === first) || next.slides[0])
              setIntake('')
            }}
          />
        )}
        {quizOpen && (
          <Library rid={meta.rid} source={s.slideId} onClose={() => setQuizOpen(false)} />
        )}
        {modal === 'leave' && (
          <Overlay title="Rời Editor?" onClose={() => setModal('')}>
            <p>Bài giảng có thay đổi chưa lưu.</p>
            <Button onClick={() => setModal('')}>Tiếp tục sửa</Button>
            <Button
              onClick={() => {
                leave.current = true
                location.assign('/')
              }}
            >
              Bỏ thay đổi và rời
            </Button>
          </Overlay>
        )}
      </main>
      <div className="uf-host-small editor-mobile-guard">
        <Brand />
        <h1>Mở Editor trên máy tính</h1>
        <p>
          Trình soạn thảo slide 16:9 cần màn hình Laptop, Desktop hoặc máy tính bảng ngang để căn
          chỉnh bố cục chính xác.
        </p>
        <a className="uf-btn btn" href="/">
          Về thư viện
        </a>
      </div>
    </div>
  )
}
