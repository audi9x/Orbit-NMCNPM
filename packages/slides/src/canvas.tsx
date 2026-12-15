import type { CSSProperties, HTMLAttributes, ReactNode } from 'react'
import { designFrames, getSlideDesign, type DesignId } from './designs'
import type { SlideElement, SlidePublic } from './index'
import { projectVisual, type SlideVisual, type CoverTheme } from './visual'

export type Frame = { x: number; y: number; w: number; h: number }
export type ShapeKind = 'circle' | 'box' | 'round' | 'callout'
export type ImageFit = 'contain' | 'cover'
export type SlideWarningItem = { object: string; message: string }
export type TextItem = {
  type: 'text'
  text: string
  font: 'sans-serif' | 'serif'
  bold?: boolean
  italic?: boolean
  size: number
  color: string
  align: 'left' | 'center' | 'right'
}
export type CanvasObject = { id: string; frame: Frame } & (
  | TextItem
  | { type: 'shape'; shape: ShapeKind; color: string }
  | { type: 'image'; asset: string; alt: string; fit?: ImageFit }
)
export type Sheet = {
  template: 'sheet'
  background?: string
  titleObject?: string
  designId?: DesignId
  titleSize?: number
  theme: CoverTheme
  subject: string
  deckTitle: string
  number: number
}
export type CanvasVisual = (
  | { template: 'classic' }
  | Sheet
  | Extract<SlideVisual, { template: 'astronomy' }>
) & { objects: CanvasObject[] }
export type CanvasSlide = Extract<SlidePublic, { schemaVersion: 3 }>
export type DraftSlide = CanvasSlide & { notes: string }
export type DocumentContent = {
  title: string
  theme: CoverTheme | null
  subject: string | null
  slides: DraftSlide[]
}
export type EditorDocument = DocumentContent & {
  aiPending?: string[]
  aiSlides?: string[]
  slideWarnings?: Record<string, SlideWarningItem[]>
  invalidatedQuizzes?: string[]
  id: string
  rid: string
  status: 'Working' | 'Sealed'
  version: number
  editVersion: number
}
export interface SlideTools {
  nativeText?: (key: string, text: string) => ReactNode
  object?: (item: CanvasObject) => ReactNode
  image?: (asset: string, alt: string) => ReactNode
}
export const themes: Record<CoverTheme, string> = {
  space: 'Thiên văn học',
  waves: 'Vật lý',
  geometry: 'Toán học',
  spectrum: 'Quang học',
}
export const assetId = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i
function record(v: unknown): Record<string, unknown> {
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw Error('Invalid canvas data')
  return v as Record<string, unknown>
}
function finite(v: unknown, min: number, max: number) {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max)
    throw Error('Invalid canvas dimension')
  return v
}
function str(v: unknown, max: number) {
  if (typeof v !== 'string' || v.length > max) throw Error('Invalid canvas string')
  return v
}
function color(v: unknown) {
  if (typeof v !== 'string' || !/^#[0-9a-f]{6}$/i.test(v)) throw Error('Invalid canvas color')
  return v
}
function projectObject(value: unknown): CanvasObject {
  const v = record(value),
    f = record(v.frame),
    id = str(v.id, 80)
  if (!id || /[\u0000-\u001f]/.test(id)) throw Error('Invalid object ID')
  const x = finite(f.x, 0, 99.9),
    y = finite(f.y, 0, 99.9)
  const frame = { x, y, w: finite(f.w, 0.1, 100 - x + 1e-8), h: finite(f.h, 0.1, 100 - y + 1e-8) }
  if (v.type === 'image') {
    const asset = str(v.asset, 80)
    if (!['stars', 'saturn'].includes(asset) && !assetId.test(asset))
      throw Error('Invalid image asset')
    if (v.fit !== undefined && v.fit !== 'contain' && v.fit !== 'cover')
      throw Error('Invalid image fit')
    return {
      id,
      frame,
      type: 'image',
      asset,
      alt: str(v.alt, 300),
      ...(v.fit === 'cover' ? { fit: 'cover' } : {}),
    }
  }
  if (
    v.type === 'shape' &&
    (v.shape === 'circle' || v.shape === 'box' || v.shape === 'round' || v.shape === 'callout')
  )
    return { id, frame, type: 'shape', shape: v.shape, color: color(v.color) }
  if (
    v.type === 'text' &&
    (v.font === 'serif' || v.font === 'sans-serif') &&
    (v.align === 'left' || v.align === 'right' || v.align === 'center')
  )
    return {
      id,
      frame,
      type: 'text',
      font: v.font,
      align: v.align,
      ...(v.bold === true ? { bold: true } : {}),
      ...(v.italic === true ? { italic: true } : {}),
      color: color(v.color),
      text: str(v.text, 32000),
      size: finite(v.size, 0.5, 15),
    }
  throw Error('Unsupported canvas object')
}
export function projectCanvas(
  value: unknown,
  title: string,
  elements: SlideElement[]
): CanvasVisual {
  const v = record(value)
  if (!Array.isArray(v.objects) || v.objects.length > 150) throw Error('Invalid canvas objects')
  const objects = v.objects.map(projectObject)
  const ids = [...elements.map((e) => e.id), ...objects.map((e) => e.id)]
  if (new Set(ids).size !== ids.length) throw Error('Duplicate object ID')
  if (v.template === 'classic') return { template: 'classic', objects }
  if (v.template === 'astronomy') {
    const a = projectVisual(v, title, elements)
    if (a.template === 'astronomy') return { ...a, objects }
  }
  if (
    v.template !== 'sheet' ||
    elements.length ||
    typeof v.theme !== 'string' ||
    !Object.hasOwn(themes, v.theme) ||
    !Number.isInteger(v.number)
  )
    throw Error('Invalid sheet')
  const design = getSlideDesign(v.designId)
  if (v.designId !== undefined && !design) throw Error('Unknown slide design')
  const titleId = v.titleObject === undefined ? undefined : str(v.titleObject, 80)
  if (titleId !== undefined && (!titleId || /[\u0000-\u001f]/.test(titleId)))
    throw Error('Invalid object ID')
  return {
    template: 'sheet',
    ...(design ? {designId:design.id} : {}),
    ...(v.background === undefined ? {} : { background: color(v.background) }),
    ...(titleId === undefined ? {} : { titleObject: titleId }),
    ...(v.titleSize === undefined ? {} : {titleSize:finite(v.titleSize,1,8)}),
    theme: v.theme as CoverTheme,
    subject: str(v.subject, 300),
    deckTitle: str(v.deckTitle, 300),
    number: finite(v.number, 1, 10000),
    objects,
  }
}
export function newObject(
  type: CanvasObject['type'],
  id: string,
  index = 0,
  textColor = '#ffffff'
): CanvasObject {
  const offset = Math.min(index, 5) * 2
  const frame = {
    x: 8 + offset,
    y: 54 + offset,
    w: type === 'text' ? 56 : 26,
    h: type === 'text' ? 22 : 34,
  }
  if (type === 'shape') return { id, frame, type, shape: 'circle', color: '#ac9bf0' }
  if (type === 'image') return { id, frame, type, asset: 'saturn', alt: 'Hình minh họa' }
  return {
    id,
    frame,
    type,
    text: 'Nội dung mới',
    font: 'sans-serif',
    size: 3.4,
    color: textColor,
    align: 'left',
  }
}
export function hexLuminance(hex?: string): number {
  if (!hex || !/^#[0-9a-f]{6}$/i.test(hex)) return 0.1
  const r = parseInt(hex.slice(1, 3), 16) / 255
  const g = parseInt(hex.slice(3, 5), 16) / 255
  const b = parseInt(hex.slice(5, 7), 16) / 255
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
}
export function isLightSlide(slide?: Pick<DraftSlide, 'visual'>): boolean {
  if (!slide || slide.visual.template !== 'sheet') return false
  if (slide.visual.background) return hexLuminance(slide.visual.background) > 0.45
  const design = getSlideDesign(slide.visual.designId)
  return design ? hexLuminance(design.background) > 0.45 : false
}
export function defaultSlideTextColor(slide?: Pick<DraftSlide, 'visual'>): string {
  if (!slide || slide.visual.template !== 'sheet') return '#ffffff'
  const design = getSlideDesign(slide.visual.designId)
  if (design && !slide.visual.background) return design.foreground.toLowerCase()
  if (isLightSlide(slide)) return (design?.foreground ?? '#202035').toLowerCase()
  return '#ffffff'
}
export function newSlide(
  deckTitle: string,
  theme: CoverTheme,
  number: number,
  slideId: string,
  objectId: string,
  designId?: DesignId,
  background?: string
): DraftSlide {
  const title = number === 1 ? deckTitle : 'Slide mới'
  const layout = number === 1 ? 'title' : 'content'
  const design = getSlideDesign(designId)
  if (design) {
    const frames = designFrames(design, layout === 'title' ? 'focus' : 'outline')
    const headingId = objectId + '-title'
    const fg = design.foreground.toLowerCase()
    const heading: CanvasObject = {
      id: headingId,
      type: 'text',
      frame: frames.title,
      text: title,
      color: fg,
      font: 'sans-serif',
      align: 'left',
      bold: true,
      size: design.titleSize,
    }
    const paragraph: CanvasObject = {
      id: objectId,
      type: 'text',
      frame: frames.body,
      text: 'Nội dung mới',
      color: fg,
      font: design.font,
      align: 'left',
      size: 3.1,
    }
    return {
      schemaVersion: 3,
      slideId,
      title,
      layout,
      elements: [],
      notes: '',
      visual: {
        template: 'sheet',
        theme: design.theme,
        designId: design.id,
        background: background ?? design.background,
        deckTitle,
        subject: '',
        number,
        titleObject: headingId,
        objects: [heading, paragraph],
      },
    }
  }
  return {
    schemaVersion: 3,
    slideId,
    title,
    layout,
    elements: [],
    notes: '',
    visual: {
      template: 'sheet',
      theme,
      subject: themes[theme],
      deckTitle,
      number,
      objects: [newObject('text', objectId)],
    },
  }
}
export function toCanvas(slide: SlidePublic): CanvasSlide {
  if (slide.schemaVersion === 3) return slide
  if (slide.schemaVersion === 1)
    return { ...slide, schemaVersion: 3, visual: { template: 'classic', objects: [] } }
  const v = slide.visual
  if (v.template === 'astronomy')
    return { ...slide, schemaVersion: 3, visual: { ...v, objects: [] } }
  const { frame, size, ...labels } = v,
    body = slide.elements[0]
  if (body.type !== 'paragraph') throw Error('Unsupported sheet body')
  const item: CanvasObject = {
    type: 'text',
    id: body.id,
    frame,
    text: body.text,
    font: 'sans-serif',
    size,
    color: '#ffffff',
    align: 'left',
  }
  return { ...slide, schemaVersion: 3, elements: [], visual: { ...labels, objects: [item] } }
}
const shapeNames: Record<ShapeKind, string> = {
  circle: 'Hình tròn',
  box: 'Hình chữ nhật',
  round: 'Hình bo góc',
  callout: 'Khung nhấn',
}
function shapeInlineStyle(shape: ShapeKind): CSSProperties | undefined {
  if (shape === 'round') return { borderRadius: '1.8cqw' }
  if (shape === 'callout')
    return {
      borderRadius: '1.4cqw',
      background: 'color-mix(in srgb, currentColor 18%, transparent)',
      borderLeft: '0.55cqw solid currentColor',
      boxSizing: 'border-box',
    }
  return undefined
}
export function CanvasItem({
  item,
  image,
  children,
  className = '',
  ...props
}: {
  item: CanvasObject
  image?: SlideTools['image']
  children?: ReactNode
} & HTMLAttributes<HTMLDivElement>) {
  const { x, y, w, h } = item.frame
  const interactiveLabel =
    props.tabIndex !== undefined && props['aria-label'] === undefined
      ? item.type === 'text'
        ? 'Khung văn bản: ' + (item.text.normalize('NFC').trim().slice(0, 60) || 'Trống')
        : item.type === 'image'
          ? 'Khung ảnh: ' + (item.alt.normalize('NFC').trim() || 'Hình minh họa')
          : 'Khung hình khối: ' + shapeNames[item.shape]
      : undefined
  return (
    <div
      {...(interactiveLabel ? { role: 'group', 'aria-label': interactiveLabel } : {})}
      {...(item.type === 'image' && item.fit === 'cover' ? { 'data-fit': 'cover' } : {})}
      {...props}
      className={
        'sheet-object ' + (item.type === 'text' ? 'paragraph' : item.type) + ' ' + className
      }
      style={{
        left: x + '%',
        top: y + '%',
        width: w + '%',
        height: h + '%',
        ...(item.type === 'text'
          ? {
              fontFamily: item.font === 'serif' ? 'var(--orbit-slide-serif, serif)' : 'var(--orbit-slide-sans, sans-serif)',
              ...(item.bold ? { fontWeight: 700 } : {}),
              ...(item.italic ? { fontStyle: 'italic' } : {}),
              fontSize: item.size + 'cqw',
              color: item.color,
              textAlign: item.align,
            }
          : item.type === 'shape'
            ? { color: item.color }
            : {}),
      }}
    >
      {item.type === 'text' ? (
        <span className="canvas-text">{item.text.normalize('NFC')}</span>
      ) : item.type === 'shape' ? (
        <i className={'object-shape ' + item.shape} style={shapeInlineStyle(item.shape)} />
      ) : assetId.test(item.asset) ? (
        image?.(item.asset, item.alt)
      ) : (
        <img
          draggable={false}
          alt={item.alt}
          style={item.fit === 'cover' ? { objectFit: 'cover' } : undefined}
          src={'/classroom/' + (item.asset === 'stars' ? 'stars.svg' : 'saturn.webp')}
        />
      )}
      {children}
    </div>
  )
}
