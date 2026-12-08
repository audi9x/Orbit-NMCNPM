'use client'
import { useEffect, useState } from 'react'
import {
  assetId,
  designOf,
  getSlideDesign,
  slideDesigns,
  themes,
  type CanvasObject,
  type CoverTheme,
  type DesignId,
  type DocumentContent,
  type DraftSlide,
  type Frame,
  type ShapeKind,
  type SlideWarningItem,
} from '@classroom/slides'
import { Button } from '../foundation/ui'
import {
  applyDeckDesign,
  applySlideDesign,
  hasBulletList,
  moveObjectLayer,
  nativeValue,
  objectChange,
  rename,
  setFrame,
  setImageFit,
  setTheme,
  slideContrastSwatches,
  stepTextSize,
  toggleBulletList,
  toggleTextStyle,
  type Edit,
} from './model'

function Numeric({
  label,
  value,
  min,
  max,
  change,
}: {
  label: string
  value: number
  min: number
  max: number
  change: (v: number) => void
}) {
  const [input, setInput] = useState<string | null>(null)
  return (
    <label>
      {label}
      <input
        type="number"
        min={min}
        max={max}
        step="any"
        value={input ?? Number(value.toFixed(2))}
        onFocus={() => setInput(String(Number(value.toFixed(2))))}
        onChange={(e) => {
          const v = e.target.value
          setInput(v)
          if (v !== '' && Number.isFinite(Number(v)))
            change(Math.min(max, Math.max(min, Number(v))))
        }}
        onBlur={() => setInput(null)}
      />
    </label>
  )
}

type Props = {
  doc: DocumentContent
  s: DraftSlide
  slideNumber: number
  isAiSlide: boolean
  isAiPending: boolean
  slideWarnings: SlideWarningItem[]
  item?: CanvasObject
  selected: string
  select: (id: string) => void
  edit: Edit
  change: (fn: (s: DraftSlide) => DraftSlide, group?: string) => void
  disabled: boolean
  close: () => void
  remove: () => void
  duplicate: () => void
  upload: () => void
  finish: () => void
}

export function Properties({
  doc,
  s,
  slideNumber,
  isAiSlide,
  isAiPending,
  slideWarnings,
  item,
  selected,
  select,
  edit,
  change,
  disabled,
  close,
  remove,
  duplicate,
  upload,
  finish,
}: Props) {
  const [showSampleImages, setShowSampleImages] = useState(false)
  useEffect(() => {
    setShowSampleImages(false)
  }, [item?.id, s.slideId])

  const set = (fn: (o: CanvasObject) => CanvasObject, group?: string) =>
    item && change((v) => objectChange(v, item.id, fn), group)
  const native = (key: string, val: string) =>
    change((v) => nativeValue(v, key, val), 'field:' + key)

  const activeDesign = designOf(s)
  const isPptxOrigin =
    slideWarnings.length > 0 ||
    (s.visual.template === 'sheet' &&
      !!s.visual.background &&
      !s.visual.designId &&
      s.visual.background.toLowerCase() !== '#171a2a')

  const originLabel =
    s.visual.template === 'classic'
      ? 'Bố cục cổ điển (v1)'
      : s.visual.template === 'astronomy'
        ? 'Mẫu Thiên văn học'
        : isAiSlide
          ? isAiPending
            ? 'Tạo bằng AI · Cần lưu duyệt'
            : 'Tạo bằng AI'
          : isPptxOrigin
            ? 'Nhập từ PowerPoint'
            : activeDesign
              ? 'Mẫu · ' + (getSlideDesign(activeDesign)?.name ?? activeDesign)
              : 'Bố cục trực quan (Canvas)'

  const swatches = slideContrastSwatches(s)

  return (
    <aside className="editor-properties">
      <div className="row-between">
        <h2>Thuộc tính</h2>
        <Button label="Thu gọn thuộc tính" onClick={close}>
          ›
        </Button>
      </div>
      <div className="slide-origin-row">
        <span className={'slide-origin-badge' + (isAiPending ? ' is-pending' : '')}>
          {originLabel}
        </span>
      </div>
      {slideWarnings.length > 0 && (
        <details className="pptx-warning-box" open={slideWarnings.length <= 2}>
          <summary>Lưu ý nhập PowerPoint ({slideWarnings.length})</summary>
          <ul>
            {slideWarnings.map((w, idx) => (
              <li key={idx}>
                <strong>{w.object}:</strong> {w.message}
              </li>
            ))}
          </ul>
        </details>
      )}
      <fieldset disabled={disabled} onBlur={finish}>
        {s.visual.objects.length > 0 && (
          <label>
            Đối tượng trên slide
            <select value={item?.id ?? ''} onChange={(e) => select(e.target.value)}>
              <option value="">Chọn đối tượng</option>
              {s.visual.objects.map((o, i) => (
                <option key={o.id} value={o.id}>
                  {i + 1}.{' '}
                  {o.type === 'text'
                    ? o.text.trim().slice(0, 70) || 'Văn bản trống'
                    : o.type === 'image'
                      ? o.alt || 'Hình ảnh'
                      : 'Hình khối'}
                </option>
              ))}
            </select>
          </label>
        )}
        {!disabled && (
          <small className="editor-hint">
            {selected.startsWith('native:')
              ? 'Đây là vùng chữ theo mẫu. Nhấp đúp để sửa nội dung. Vị trí và kiểu chữ do mẫu quy định.'
              : isPptxOrigin
                ? 'Chọn khung chữ hoặc ảnh đã nhập để chỉnh sửa. Chữ nằm trong hình phẳng thuộc tệp ảnh gốc; dùng Văn bản để chèn chú thích.'
                : 'Nhấp đúp vào chữ để sửa. Dùng thanh nổi hoặc phím mũi tên để căn chỉnh nhanh trên slide.'}
          </small>
        )}
        <label>
          Tên bài giảng
          <input
            maxLength={120}
            value={doc.title}
            onChange={(e) => edit((d) => rename(d, e.target.value), 'deck-title')}
          />
        </label>
        {s.visual.template === 'astronomy' ? (
          s.visual.titleLines.map((t, i) => (
            <label key={i}>
              Tiêu đề · dòng {i + 1}
              <input
                value={t}
                maxLength={150}
                onChange={(e) => native('line:' + i, e.target.value)}
              />
            </label>
          ))
        ) : (
          <label>
            Tiêu đề slide
            <input
              value={s.title}
              maxLength={300}
              onChange={(e) => native('title', e.target.value)}
            />
          </label>
        )}
        <div className="prop-pair">
          <label>
            Bố cục
            <select
              value={s.layout}
              disabled={s.visual.template === 'sheet' && !!s.visual.background && !activeDesign}
              onChange={(e) =>
                change((v) => ({ ...v, layout: e.target.value as DraftSlide['layout'] }))
              }
            >
              <option value="title">Tiêu đề</option>
              <option value="content">Nội dung</option>
              {s.layout === 'quiz' && <option value="quiz">Quiz</option>}
            </select>
          </label>
          {s.visual.template !== 'astronomy' && (
            <label>
              Mẫu thiết kế
              <select
                value={activeDesign ?? ''}
                onChange={(e) => {
                  const nextDesign = e.target.value as DesignId | ''
                  change((old) =>
                    applySlideDesign(
                      old,
                      nextDesign,
                      doc.theme ?? 'space',
                      doc.title,
                      slideNumber,
                      () => crypto.randomUUID()
                    )
                  )
                }}
              >
                <option value="">Theo chủ đề</option>
                {slideDesigns.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
        {!activeDesign && s.visual.template !== 'astronomy' && (
          <label>
            Chủ đề
            <select
              value={doc.theme ?? ''}
              disabled={s.visual.template !== 'sheet' || !!s.visual.background}
              onChange={(e) => edit((d) => setTheme(d, e.target.value as CoverTheme))}
            >
              {!doc.theme && <option value="">Cổ điển</option>}
              {Object.entries(themes).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
        )}
        {doc.slides.length > 1 && s.visual.template !== 'astronomy' && (
          <Button
            onClick={() =>
              edit((d) =>
                applyDeckDesign(d, (activeDesign ?? '') as DesignId | '', () =>
                  crypto.randomUUID()
                )
              )
            }
          >
            Áp dụng mẫu cho cả bài
          </Button>
        )}
        {s.elements.map((el) =>
          el.type === 'paragraph' ? (
            <label key={el.id}>
              Đoạn văn
              <textarea
                value={el.text}
                onChange={(e) => native('paragraph:' + el.id, e.target.value)}
              />
            </label>
          ) : (
            el.items.map((b, i) => (
              <label key={el.id + ':' + i}>
                Mục {i + 1} · cấp {b.level + 1}
                <textarea
                  value={b.text}
                  onChange={(e) => native('bullet:' + el.id + ':' + i, e.target.value)}
                />
              </label>
            ))
          )
        )}
        {item ? (
          <>
            <hr />
            <h3>
              {item.type === 'text' ? 'Văn bản' : item.type === 'image' ? 'Hình ảnh' : 'Hình khối'}
            </h3>
            {item.type === 'text' && (
              <>
                <label>
                  Nội dung
                  <textarea
                    aria-label="Nội dung"
                    rows={3}
                    maxLength={32000}
                    value={item.text}
                    onChange={(e) =>
                      set(
                        (o) => (o.type === 'text' ? { ...o, text: e.target.value } : o),
                        'panel-text:' + item.id
                      )
                    }
                  />
                </label>
                <div className="prop-pair">
                  <label>
                    Font
                    <select
                      value={item.font}
                      onChange={(e) =>
                        set((o) =>
                          o.type === 'text'
                            ? { ...o, font: e.target.value as 'serif' | 'sans-serif' }
                            : o
                        )
                      }
                    >
                      <option value="sans-serif">Sans serif</option>
                      <option value="serif">Serif</option>
                    </select>
                  </label>
                  <Numeric
                    label="Cỡ chữ"
                    value={item.size}
                    min={0.5}
                    max={15}
                    change={(size) => set((o) => (o.type === 'text' ? { ...o, size } : o), 'size')}
                  />
                </div>
                <div className="prop-pair">
                  <label>
                    Màu chữ
                    <input
                      type="color"
                      value={item.color}
                      onChange={(e) =>
                        set(
                          (o) => (o.type === 'text' ? { ...o, color: e.target.value } : o),
                          'color'
                        )
                      }
                    />
                  </label>
                  <label>
                    Căn lề
                    <select
                      value={item.align}
                      onChange={(e) =>
                        set((o) =>
                          o.type === 'text'
                            ? { ...o, align: e.target.value as 'left' | 'center' | 'right' }
                            : o
                        )
                      }
                    >
                      <option value="left">Trái</option>
                      <option value="center">Giữa</option>
                      <option value="right">Phải</option>
                    </select>
                  </label>
                </div>
                <div className="prop-swatches" role="group" aria-label="Bảng màu tương phản gợi ý">
                  {swatches.map((sw) => (
                    <button
                      key={sw.hex}
                      type="button"
                      className={
                        'prop-swatch' +
                        (item.color.toLowerCase() === sw.hex.toLowerCase() ? ' is-current' : '')
                      }
                      style={{ background: sw.hex }}
                      aria-label={'Chọn màu gợi ý ' + sw.name}
                      title={sw.name}
                      onClick={() =>
                        set((o) => (o.type === 'text' ? { ...o, color: sw.hex } : o))
                      }
                    />
                  ))}
                </div>
                <div className="prop-inline-group" role="group" aria-label="Kiểu chữ">
                  <Button
                    aria-pressed={!!item.bold}
                    title="Chữ đậm (Ctrl+B)"
                    onClick={() => set((o) => toggleTextStyle(o, 'bold'))}
                  >
                    Đậm
                  </Button>
                  <Button
                    aria-pressed={!!item.italic}
                    title="Chữ nghiêng (Ctrl+I)"
                    onClick={() => set((o) => toggleTextStyle(o, 'italic'))}
                  >
                    Nghiêng
                  </Button>
                  <Button
                    aria-pressed={hasBulletList(item.text)}
                    title="Danh sách gạch đầu dòng"
                    onClick={() => set((o) => toggleBulletList(o))}
                  >
                    • Mục
                  </Button>
                  <Button
                    label="Giảm cỡ chữ một bước"
                    title="Giảm cỡ chữ"
                    onClick={() => set((o) => stepTextSize(o, -0.4), 'step-size')}
                  >
                    A−
                  </Button>
                  <Button
                    label="Tăng cỡ chữ một bước"
                    title="Tăng cỡ chữ"
                    onClick={() => set((o) => stepTextSize(o, 0.4), 'step-size')}
                  >
                    A+
                  </Button>
                </div>
              </>
            )}
            {item.type === 'shape' && (
              <div className="prop-pair">
                <label>
                  Hình
                  <select
                    value={item.shape}
                    onChange={(e) =>
                      set((o) =>
                        o.type === 'shape' ? { ...o, shape: e.target.value as ShapeKind } : o
                      )
                    }
                  >
                    <option value="circle">Tròn</option>
                    <option value="box">Chữ nhật</option>
                    <option value="round">Bo góc</option>
                    <option value="callout">Khung nhấn</option>
                  </select>
                </label>
                <label>
                  Màu
                  <input
                    type="color"
                    value={item.color}
                    onChange={(e) =>
                      set(
                        (o) => (o.type === 'shape' ? { ...o, color: e.target.value } : o),
                        'color'
                      )
                    }
                  />
                </label>
              </div>
            )}
            {item.type === 'image' && (() => {
              const isUploaded = assetId.test(item.asset)
              return (
                <>
                  {isUploaded && !showSampleImages ? (
                    <div className="uploaded-media-box">
                      <span>Tệp ảnh riêng của bài giảng</span>
                      <button
                        type="button"
                        className="link-inline-btn"
                        onClick={() => setShowSampleImages(true)}
                      >
                        Dùng ảnh mẫu có sẵn…
                      </button>
                    </div>
                  ) : (
                    <label>
                      Ảnh minh họa
                      <select
                        value={item.asset}
                        onChange={(e) => {
                          const asset = e.target.value
                          if (asset === item.asset) return
                          set((o) =>
                            o.type === 'image'
                              ? {
                                  ...o,
                                  asset,
                                  alt: asset === 'stars' ? 'Bầu trời sao' : 'Sao Thổ',
                                }
                              : o
                          )
                        }}
                      >
                        {isUploaded && <option value={item.asset}>Ảnh đã tải lên</option>}
                        <option value="saturn">Ảnh Sao Thổ</option>
                        <option value="stars">Bầu trời sao</option>
                      </select>
                    </label>
                  )}
                  <div className="prop-inline-group" role="group" aria-label="Chế độ khung ảnh">
                    <Button
                      aria-pressed={(item.fit ?? 'contain') === 'contain'}
                      onClick={() => set((o) => setImageFit(o, 'contain'))}
                    >
                      Vừa khung (Contain)
                    </Button>
                    <Button
                      aria-pressed={item.fit === 'cover'}
                      onClick={() => set((o) => setImageFit(o, 'cover'))}
                    >
                      Lấp đầy (Cover)
                    </Button>
                  </div>
                  <label>
                    Mô tả ảnh
                    <input
                      maxLength={300}
                      value={item.alt}
                      onChange={(e) =>
                        set((o) => (o.type === 'image' ? { ...o, alt: e.target.value } : o), 'alt')
                      }
                    />
                  </label>
                  <Button onClick={upload}>Thay ảnh…</Button>
                </>
              )
            })()}
            <div className="prop-pair prop-coords">
              {(['x', 'y', 'w', 'h'] as (keyof Frame)[]).map((k, i) => (
                <Numeric
                  key={k}
                  label={['X (%)', 'Y (%)', 'Rộng (%)', 'Cao (%)'][i]}
                  value={item.frame[k]}
                  min={i < 2 ? 0 : 0.1}
                  max={100}
                  change={(v) =>
                    set((o) => ({ ...o, frame: setFrame(o.frame, k, v) }), 'frame:' + k)
                  }
                />
              ))}
            </div>
            {s.visual.objects.length > 1 && (() => {
              const layerIndex = s.visual.objects.findIndex((o) => o.id === item.id)
              return (
                <div className="prop-inline-group" role="group" aria-label="Thứ tự lớp">
                  <Button
                    disabled={layerIndex <= 0}
                    onClick={() => change((v) => moveObjectLayer(v, item.id, 'down'))}
                  >
                    Đưa xuống dưới
                  </Button>
                  <Button
                    disabled={layerIndex < 0 || layerIndex >= s.visual.objects.length - 1}
                    onClick={() => change((v) => moveObjectLayer(v, item.id, 'up'))}
                  >
                    Đưa lên trên
                  </Button>
                </div>
              )
            })()}
            <div className="prop-inline-group">
              <Button onClick={duplicate}>Nhân bản đối tượng</Button>
              <Button icon="close" onClick={remove}>
                Xóa đối tượng
              </Button>
            </div>
          </>
        ) : (
          !disabled &&
          !selected.startsWith('native:') && <p>Chọn đối tượng trên slide để xem thuộc tính.</p>
        )}
      </fieldset>
    </aside>
  )
}
