'use client'
import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type RefObject } from 'react'
import {
  CanvasItem,
  SlideRenderer,
  type CanvasObject,
  type DraftSlide,
  type Frame,
  type ShapeKind,
} from '@classroom/slides'
import { mediaFor } from '../foundation/media'
import {
  hasBulletList,
  moveObjectLayer,
  nativeValue,
  nudgeFrame,
  objectChange,
  resizeFrame,
  setFrame,
  setImageFit,
  slideContrastSwatches,
  snapFrame,
  stepTextSize,
  toggleBulletList,
  toggleTextStyle,
  type ResizeDir,
  type SnapGuides,
} from './model'

type Props = {
  slide: DraftSlide
  deck: string
  selected: string
  select: (id: string) => void
  writable: boolean
  popoverOpen?: boolean
  change: (fn: (s: DraftSlide) => DraftSlide, group?: string) => void
  finish: () => void
  remove: () => void
  duplicate: () => void
  upload: () => void
}

const RESIZE_HANDLES: { dir: ResizeDir; label: string }[] = [
  { dir: 'nw', label: 'Kéo góc trên trái' },
  { dir: 'n', label: 'Kéo cạnh trên' },
  { dir: 'ne', label: 'Kéo góc trên phải' },
  { dir: 'e', label: 'Kéo cạnh phải' },
  { dir: 'se', label: 'Thay đổi kích thước' },
  { dir: 's', label: 'Kéo cạnh dưới' },
  { dir: 'sw', label: 'Kéo góc dưới trái' },
  { dir: 'w', label: 'Kéo cạnh trái' },
]

function InlineInput({
  value,
  onChange,
  offset,
  maxLength = 32000,
  onDone,
}: {
  value: string
  onChange: (s: string) => void
  offset: number
  maxLength?: number
  onDone: () => void
}) {
  const input = useRef<HTMLTextAreaElement>(null),
    composition = useRef(false)
  useLayoutEffect(() => {
    input.current?.focus({ preventScroll: true })
    input.current?.setSelectionRange(offset, offset)
  }, [])
  return (
    <textarea
      ref={input}
      aria-label="Nội dung văn bản trên slide"
      spellCheck={false}
      maxLength={maxLength}
      className="canvas-text-input"
      style={{ fontStyle: 'inherit', fontWeight: 'inherit' }}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onCompositionStart={() => {
        composition.current = true
      }}
      onCompositionEnd={() => {
        composition.current = false
      }}
      onBlur={onDone}
      onKeyDown={(e) => {
        if (
          e.key === 'Escape' &&
          !composition.current &&
          !e.nativeEvent.isComposing &&
          e.nativeEvent.keyCode !== 229
        ) {
          e.preventDefault()
          e.stopPropagation()
          onDone()
        }
      }}
    />
  )
}

function hitOffset(target: Node, x: number, y: number, last: number) {
  const doc = document as Document & {
    caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null
  }
  const hit = doc.caretPositionFromPoint?.(x, y)
  return hit && target.contains(hit.offsetNode) ? hit.offset : last
}

function EditableObject({
  item,
  p,
  setGuides,
  setInlineEditing,
}: {
  item: CanvasObject
  p: Props
  setGuides: (g: SnapGuides) => void
  setInlineEditing: (on: boolean) => void
}) {
  const [offset, setOffset] = useState<number | null>(null)
  const drag = useRef<{
    id: number
    x: number
    y: number
    width: number
    height: number
    start: Frame
    resizeDir: ResizeDir | null
    moved: boolean
  } | null>(null)
  const suppress = useRef(0),
    box = useRef<HTMLDivElement | null>(null)
  const active = p.selected === item.id,
    editing = active && offset !== null && item.type === 'text'

  function openInline(at: number) {
    setOffset(at)
    setInlineEditing(true)
  }

  function closeInline() {
    setOffset(null)
    setInlineEditing(false)
  }

  function begin(e: PointerEvent<HTMLDivElement>) {
    if (!p.writable || !e.isPrimary || e.button !== 0 || editing) return
    const node = e.currentTarget,
      stage = node.parentElement!.getBoundingClientRect()
    const handleEl = (e.target as Element).closest<HTMLElement>('.resize-handle')
    const resizeDir = (handleEl?.dataset.handle as ResizeDir | undefined) ?? null
    p.select(item.id)
    node.focus({ preventScroll: true })
    box.current = node
    drag.current = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      width: stage.width,
      height: stage.height,
      start: item.frame,
      resizeDir,
      moved: false,
    }
    node.setPointerCapture(e.pointerId)
    e.preventDefault()
  }

  function move(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    const dx = e.clientX - d.x,
      dy = e.clientY - d.y
    if (!d.moved && Math.hypot(dx, dy) < 4) return
    d.moved = true
    const dxPct = (dx * 100) / d.width,
      dyPct = (dy * 100) / d.height
    const raw = d.resizeDir
      ? resizeFrame(d.start, d.resizeDir, dxPct, dyPct)
      : setFrame(setFrame(d.start, 'x', d.start.x + dxPct), 'y', d.start.y + dyPct)
    if (e.altKey) {
      setGuides({})
      p.change((s) => objectChange(s, item.id, (o) => ({ ...o, frame: raw })), 'drag:' + item.id)
    } else {
      const snapped = snapFrame(raw, d.resizeDir ?? 'move')
      setGuides(snapped.guides)
      p.change(
        (s) => objectChange(s, item.id, (o) => ({ ...o, frame: snapped.frame })),
        'drag:' + item.id
      )
    }
  }

  function release() {
    if (!drag.current) return
    if (drag.current?.moved) suppress.current = performance.now() + 350
    drag.current = null
    setGuides({})
    p.finish()
  }

  return (
    <CanvasItem
      item={item}
      image={mediaFor({ deck: p.deck }, p.slide.slideId)}
      data-object={item.id}
      tabIndex={0}
      className={(active ? 'is-selected ' : '') + (editing ? 'is-editing' : '')}
      onPointerDown={begin}
      onPointerMove={move}
      onPointerUp={release}
      onPointerCancel={release}
      onDoubleClick={(e) => {
        if (
          !p.writable ||
          item.type !== 'text' ||
          performance.now() < suppress.current ||
          (e.target as Element).closest('button,textarea')
        )
          return
        const label = e.currentTarget.querySelector('.canvas-text')!
        openInline(hitOffset(label, e.clientX, e.clientY, item.text.length))
        p.select(item.id)
      }}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget || !p.writable) return
        if (e.key === 'Enter' && item.type === 'text') {
          e.preventDefault()
          p.select(item.id)
          openInline(item.text.length)
          return
        }
        if (active && (e.key === 'Delete' || e.key === 'Backspace')) {
          e.preventDefault()
          p.remove()
          return
        }
        if (
          active &&
          !e.altKey &&
          !e.ctrlKey &&
          !e.metaKey &&
          (e.key === 'ArrowLeft' ||
            e.key === 'ArrowRight' ||
            e.key === 'ArrowUp' ||
            e.key === 'ArrowDown')
        ) {
          e.preventDefault()
          const step = e.shiftKey ? 0.25 : 1
          const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0
          const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0
          p.change(
            (s) => objectChange(s, item.id, (o) => ({ ...o, frame: nudgeFrame(o.frame, dx, dy) })),
            'nudge:' + item.id
          )
        }
      }}
    >
      {active &&
        p.writable &&
        !editing &&
        RESIZE_HANDLES.map((h) => (
          <button
            key={h.dir}
            type="button"
            tabIndex={-1}
            data-handle={h.dir}
            className={'resize-handle handle-' + h.dir}
            aria-label={h.label}
          />
        ))}
      {editing && (
        <InlineInput
          value={item.text}
          offset={offset!}
          onChange={(v) =>
            p.change(
              (s) => objectChange(s, item.id, (o) => (o.type === 'text' ? { ...o, text: v } : o)),
              'inline:' + item.id
            )
          }
          onDone={() => {
            closeInline()
            p.finish()
            if (document.activeElement?.classList.contains('canvas-text-input'))
              box.current?.focus({ preventScroll: true })
          }}
        />
      )}
    </CanvasItem>
  )
}

function NativeText({ field, value, p }: { field: string; value: string; p: Props }) {
  const [offset, setOffset] = useState<number | null>(null)
  const id = 'native:' + field
  const editing = offset !== null && p.selected === id
  return (
    <span
      className={'editor-native' + (p.selected === id ? ' selected-native' : '')}
      tabIndex={0}
      onFocus={() => p.select(id)}
      onClick={() => p.select(id)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && e.target === e.currentTarget) {
          e.preventDefault()
          setOffset(value.length)
        }
      }}
      onDoubleClick={(e) => {
        if (!editing) {
          p.select(id)
          setOffset(hitOffset(e.currentTarget, e.clientX, e.clientY, value.length))
        }
      }}
    >
      <span style={editing ? { visibility: 'hidden' } : undefined}>
        {value.normalize('NFC') || '\u200b'}
      </span>
      {editing && (
        <InlineInput
          value={value}
          offset={offset}
          maxLength={field === 'title' ? 300 : field.startsWith('line:') ? 150 : 32000}
          onChange={(v) => p.change((s) => nativeValue(s, field, v), 'native:' + field)}
          onDone={() => {
            setOffset(null)
            p.finish()
          }}
        />
      )}
    </span>
  )
}

const SHAPE_OPTIONS: { kind: ShapeKind; short: string; label: string }[] = [
  { kind: 'box', short: 'Vuông', label: 'Đổi kiểu hình chữ nhật' },
  { kind: 'round', short: 'Bo góc', label: 'Đổi kiểu hình bo góc' },
  { kind: 'circle', short: 'Tròn', label: 'Đổi kiểu hình tròn' },
  { kind: 'callout', short: 'Khung nhấn', label: 'Đổi kiểu khung nhấn' },
]

function FloatingSelectionBar({
  item,
  p,
  areaRef,
  stageRef,
}: {
  item: CanvasObject
  p: Props
  areaRef: RefObject<HTMLDivElement | null>
  stageRef: RefObject<HTMLElement | null>
}) {
  const barRef = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null)
  const swatches = slideContrastSwatches(p.slide)
  const layerIndex = p.slide.visual.objects.findIndex((o) => o.id === item.id)
  const objectCount = p.slide.visual.objects.length
  const setObj = (fn: (o: CanvasObject) => CanvasObject, group?: string) =>
    p.change((s) => objectChange(s, item.id, fn), group)

  useLayoutEffect(() => {
    const areaEl = areaRef.current
    const stageEl = stageRef.current
    const barEl = barRef.current
    if (!areaEl || !stageEl || !barEl) return
    const update = () => {
      const areaBox = areaEl.getBoundingClientRect()
      const stageBox = stageEl.getBoundingClientRect()
      const barW = barEl.offsetWidth
      const barH = barEl.offsetHeight
      if (!areaBox.width || !stageBox.width) return
      const relStageLeft = stageBox.left - areaBox.left
      const relStageTop = stageBox.top - areaBox.top
      const objCenterX = relStageLeft + ((item.frame.x + item.frame.w / 2) / 100) * stageBox.width
      const objTopY = relStageTop + (item.frame.y / 100) * stageBox.height
      const objBottomY = relStageTop + ((item.frame.y + item.frame.h) / 100) * stageBox.height
      const left = Math.round(
        Math.max(6, Math.min(Math.max(6, areaBox.width - barW - 6), objCenterX - barW / 2))
      )
      const preferAbove = item.frame.y >= 24 && objTopY - barH - 8 >= 4
      const rawTop = preferAbove ? objTopY - barH - 8 : objBottomY + 8
      const top = Math.round(
        Math.max(4, Math.min(Math.max(4, areaBox.height - barH - 4), rawTop))
      )
      setPos((prev) => (prev && prev.left === left && prev.top === top ? prev : { left, top }))
    }
    update()
    const ro = new ResizeObserver(update)
    ro.observe(areaEl)
    ro.observe(stageEl)
    ro.observe(barEl)
    return () => ro.disconnect()
  }, [areaRef, stageRef, item.id, item.type, item.frame.x, item.frame.y, item.frame.w, item.frame.h, objectCount])

  useEffect(() => {
    const onWinResize = () => setPos((prev) => (prev ? { ...prev } : prev))
    window.addEventListener('resize', onWinResize)
    return () => window.removeEventListener('resize', onWinResize)
  }, [])

  return (
    <div
      ref={barRef}
      className="selection-float-bar"
      role="toolbar"
      aria-label="Thanh công cụ nhanh trên đối tượng"
      style={pos ? { left: pos.left + 'px', top: pos.top + 'px' } : { left: '12px', top: '6px' }}
      onPointerDown={(e) => e.stopPropagation()}
    >
      {item.type === 'text' && (
        <>
          <button
            type="button"
            className="float-btn"
            aria-label="Chữ đậm (Ctrl+B)"
            aria-pressed={!!item.bold}
            title="Chữ đậm (Ctrl+B)"
            onClick={() => setObj((o) => toggleTextStyle(o, 'bold'))}
          >
            <strong>B</strong>
          </button>
          <button
            type="button"
            className="float-btn"
            aria-label="Chữ nghiêng (Ctrl+I)"
            aria-pressed={!!item.italic}
            title="Chữ nghiêng (Ctrl+I)"
            onClick={() => setObj((o) => toggleTextStyle(o, 'italic'))}
          >
            <em>I</em>
          </button>
          <button
            type="button"
            className="float-btn"
            aria-label="Thu nhỏ chữ"
            title="Thu nhỏ chữ"
            onClick={() => setObj((o) => stepTextSize(o, -0.4), 'float-size')}
          >
            A−
          </button>
          <button
            type="button"
            className="float-btn"
            aria-label="Phóng to chữ"
            title="Phóng to chữ"
            onClick={() => setObj((o) => stepTextSize(o, 0.4), 'float-size')}
          >
            A+
          </button>
          <button
            type="button"
            className="float-btn"
            aria-label="Bật tắt gạch đầu dòng"
            aria-pressed={hasBulletList(item.text)}
            title="Danh sách gạch đầu dòng"
            onClick={() => setObj((o) => toggleBulletList(o))}
          >
            • List
          </button>
          <span className="float-sep" aria-hidden="true" />
          {(
            [
              ['left', 'Căn lề trái', '≡‹'],
              ['center', 'Căn lề giữa', '≡'],
              ['right', 'Căn lề phải', '›≡'],
            ] as const
          ).map(([align, label, glyph]) => (
            <button
              key={align}
              type="button"
              className="float-btn"
              aria-label={label}
              aria-pressed={item.align === align}
              title={label}
              onClick={() => setObj((o) => (o.type === 'text' ? { ...o, align } : o))}
            >
              {glyph}
            </button>
          ))}
          <span className="float-sep" aria-hidden="true" />
          <div className="float-swatches" role="group" aria-label="Bảng sắc độ tương phản">
            {swatches.map((sw) => (
              <button
                key={sw.hex}
                type="button"
                className={
                  'float-swatch' +
                  (item.color.toLowerCase() === sw.hex.toLowerCase() ? ' is-current' : '')
                }
                style={{ background: sw.hex }}
                aria-label={'Đổi sắc độ ' + sw.name}
                title={sw.name}
                onClick={() => setObj((o) => (o.type === 'text' ? { ...o, color: sw.hex } : o))}
              />
            ))}
          </div>
        </>
      )}
      {item.type === 'image' && (
        <>
          <button
            type="button"
            className="float-btn"
            aria-label="Khớp vừa khung (Contain)"
            aria-pressed={(item.fit ?? 'contain') === 'contain'}
            title="Hiển thị trọn vẹn sơ đồ/ảnh trong khung"
            onClick={() => setObj((o) => setImageFit(o, 'contain'))}
          >
            Vừa khung
          </button>
          <button
            type="button"
            className="float-btn"
            aria-label="Phủ kín khung (Cover)"
            aria-pressed={item.fit === 'cover'}
            title="Lấp đầy toàn bộ khung ảnh"
            onClick={() => setObj((o) => setImageFit(o, 'cover'))}
          >
            Lấp đầy
          </button>
          <button
            type="button"
            className="float-btn"
            aria-label="Chọn tệp ảnh khác"
            title="Tải ảnh khác lên thay thế"
            onClick={p.upload}
          >
            Đổi tệp ảnh…
          </button>
        </>
      )}
      {item.type === 'shape' && (
        <>
          {SHAPE_OPTIONS.map((opt) => (
            <button
              key={opt.kind}
              type="button"
              className="float-btn"
              aria-label={opt.label}
              aria-pressed={item.shape === opt.kind}
              onClick={() => setObj((o) => (o.type === 'shape' ? { ...o, shape: opt.kind } : o))}
            >
              {opt.short}
            </button>
          ))}
          <span className="float-sep" aria-hidden="true" />
          <div className="float-swatches" role="group" aria-label="Bảng sắc độ hình khối">
            {[
              { hex: '#ac9bf0', name: 'Tím dịu' },
              { hex: '#6047c8', name: 'Tím nhấn' },
              { hex: '#7dadac', name: 'Ngọc lam' },
              { hex: '#e6a23c', name: 'Hổ phách' },
              { hex: '#343b47', name: 'Xám đậm' },
            ].map((sw) => (
              <button
                key={sw.hex}
                type="button"
                className={
                  'float-swatch' +
                  (item.color.toLowerCase() === sw.hex.toLowerCase() ? ' is-current' : '')
                }
                style={{ background: sw.hex }}
                aria-label={'Đổi sắc độ ' + sw.name}
                title={sw.name}
                onClick={() => setObj((o) => (o.type === 'shape' ? { ...o, color: sw.hex } : o))}
              />
            ))}
          </div>
        </>
      )}
      <span className="float-sep" aria-hidden="true" />
      <button
        type="button"
        className="float-btn"
        aria-label="Tạo bản sao đối tượng (Ctrl+D)"
        title="Tạo bản sao (Ctrl+D)"
        onClick={p.duplicate}
      >
        + Bản sao
      </button>
      {objectCount > 1 && (
        <>
          <button
            type="button"
            className="float-btn"
            aria-label="Hạ xuống một lớp"
            title="Hạ xuống một lớp"
            disabled={layerIndex <= 0}
            onClick={() => p.change((s) => moveObjectLayer(s, item.id, 'down'))}
          >
            ↓ Lớp
          </button>
          <button
            type="button"
            className="float-btn"
            aria-label="Nâng lên một lớp"
            title="Nâng lên một lớp"
            disabled={layerIndex < 0 || layerIndex >= objectCount - 1}
            onClick={() => p.change((s) => moveObjectLayer(s, item.id, 'up'))}
          >
            ↑ Lớp
          </button>
        </>
      )}
      <button
        type="button"
        className="float-btn float-danger"
        aria-label="Xóa đối tượng đang chọn (Delete)"
        title="Xóa đối tượng (Delete)"
        onClick={p.remove}
      >
        ✕
      </button>
    </div>
  )
}

export function EditorCanvas(p: Props) {
  const [guides, setGuides] = useState<SnapGuides>({})
  const [inlineEditing, setInlineEditing] = useState(false)
  const areaRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLElement>(null)
  const selectedItem = p.slide.visual.objects.find((o) => o.id === p.selected)

  return (
    <div className="editor-stage-area" ref={areaRef}>
      {selectedItem && p.writable && !inlineEditing && !p.popoverOpen && (
        <FloatingSelectionBar item={selectedItem} p={p} areaRef={areaRef} stageRef={stageRef} />
      )}
      <div
        className={'canvas-wrap' + (p.slide.visual.template === 'classic' ? ' classic-canvas' : '')}
        onPointerDown={(e) => {
          if (!(e.target as Element).closest('[data-object],.editor-native')) p.select('')
        }}
      >
        <section className="uf-stage" aria-label="Canvas slide" ref={stageRef}>
          <SlideRenderer
            slide={p.slide}
            tools={{
              image: mediaFor({ deck: p.deck }, p.slide.slideId),
              ...(p.writable
                ? {
                    object: (item: CanvasObject) => (
                      <EditableObject
                        key={item.id}
                        item={item}
                        p={p}
                        setGuides={setGuides}
                        setInlineEditing={setInlineEditing}
                      />
                    ),
                    nativeText: (key: string, value: string) => (
                      <NativeText key={key} field={key} value={value} p={p} />
                    ),
                  }
                : {}),
            }}
          />
          {guides.x !== undefined && (
            <i
              aria-hidden="true"
              className={'snap-guide snap-guide-x' + (guides.x === 50 ? ' is-center' : '')}
              style={{ left: guides.x + '%' }}
            />
          )}
          {guides.y !== undefined && (
            <i
              aria-hidden="true"
              className={'snap-guide snap-guide-y' + (guides.y === 50 ? ' is-center' : '')}
              style={{ top: guides.y + '%' }}
            />
          )}
        </section>
      </div>
    </div>
  )
}
