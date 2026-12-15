import { useReducer } from 'react'
import {
  defaultSlideTextColor,
  designFrames,
  designOf,
  fitTextFrame,
  getSlideDesign,
  hexLuminance,
  isLightSlide,
  newObject,
  outlineBody,
  themes,
  type CanvasObject,
  type CoverTheme,
  type DesignId,
  type DocumentContent,
  type DraftSlide,
  type EditorDocument,
  type Frame,
  type ImageFit,
  type SlideAiAction,
} from '@classroom/slides'
export function bodyOf({ title, theme, subject, slides }: EditorDocument): DocumentContent {
  return { title, theme, subject, slides }
}
export function hasChanges(doc: DocumentContent, saved: DocumentContent) {
  if (doc === saved) return false
  if (
    doc.title !== saved.title ||
    doc.theme !== saved.theme ||
    doc.subject !== saved.subject ||
    doc.slides.length !== saved.slides.length
  )
    return true
  return doc.slides.some(
    (slide, i) =>
      slide !== saved.slides[i] &&
      (slide.slideId !== saved.slides[i].slideId ||
        JSON.stringify(slide) !== JSON.stringify(saved.slides[i]))
  )
}
export type Edit = (fn: (doc: DocumentContent) => DocumentContent, group?: string) => void
type History = {
  doc: DocumentContent
  past: DocumentContent[]
  future: DocumentContent[]
  group?: string
}
type Action =
  | { kind: 'change'; fn: (doc: DocumentContent) => DocumentContent; group?: string }
  | { kind: 'undo' | 'redo' | 'finish' }
  | { kind: 'saved' | 'reset'; doc: DocumentContent }
function history(state: History, action: Action): History {
  if (action.kind === 'reset') return { doc: action.doc, past: [], future: [] }
  if (action.kind === 'saved') return { ...state, doc: action.doc, group: undefined }
  if (action.kind === 'finish') return state.group ? { ...state, group: undefined } : state
  if (action.kind === 'change') {
    const doc = action.fn(state.doc)
    if (doc === state.doc) return state
    return {
      doc,
      past:
        action.group && action.group === state.group
          ? state.past
          : [...state.past.slice(-59), state.doc],
      future: [],
      group: action.group,
    }
  }
  const undo = action.kind === 'undo',
    from = undo ? state.past : state.future
  if (!from.length) return state
  return {
    doc: from[from.length - 1],
    past: undo ? from.slice(0, -1) : [...state.past, state.doc],
    future: undo ? [...state.future, state.doc] : from.slice(0, -1),
  }
}
export const useHistory = (doc: DocumentContent) =>
  useReducer(history, { doc, past: [], future: [] })
export function modify(
  doc: DocumentContent,
  id: string,
  fn: (s: DraftSlide) => DraftSlide
): DocumentContent {
  return { ...doc, slides: doc.slides.map((s) => {
    if(s.slideId!==id)return s
    const next=fn(s)
    if(next.visual.template!=='sheet'||!next.visual.titleObject)return next
    const titleId=next.visual.titleObject, item=next.visual.objects.find(o=>o.id===titleId)
    if(!item||item.type!=='text'){
      const {titleObject,...visual}=next.visual
      return {...next,visual}
    }
    if(next.title!==s.title)return {...next,visual:{...next.visual,objects:next.visual.objects.map(o=>o.id===titleId?{...item,text:next.title}:o)}}
    const prior=s.visual.objects.find(o=>o.id===titleId)
    return prior?.type==='text'&&prior.text!==item.text?{...next,title:item.text.trim().split('\n')[0].trim().slice(0,300)||s.title}:next
  }) }
}
export function objectChange(
  s: DraftSlide,
  id: string,
  fn: (o: CanvasObject) => CanvasObject
): DraftSlide {
  return {
    ...s,
    visual: { ...s.visual, objects: s.visual.objects.map((o) => (o.id === id ? fn(o) : o)) },
  }
}
export function renumber(slides: DraftSlide[]) {
  return slides.map((s, i) =>
    s.visual.template === 'classic' || s.visual.number === i + 1
      ? s
      : { ...s, visual: { ...s.visual, number: i + 1 } }
  )
}
export function setTheme(doc: DocumentContent, theme: CoverTheme): DocumentContent {
  return {
    ...doc,
    theme,
    subject: themes[theme],
    slides: doc.slides.map((s) =>
      s.visual.template !== 'sheet' || !!s.visual.background || !!s.visual.designId
        ? s
        : { ...s, visual: { ...s.visual, theme, subject: themes[theme] } }
    ),
  }
}
export function rename(doc: DocumentContent, title: string): DocumentContent {
  return {
    ...doc,
    title,
    slides: doc.slides.map((s) =>
      s.visual.template === 'classic' || s.visual.deckTitle !== doc.title
        ? s
        : { ...s, visual: { ...s.visual, deckTitle: title } }
    ),
  }
}
export function nativeValue(s: DraftSlide, key: string, value: string): DraftSlide {
  if (key === 'title') return { ...s, title: value }
  if (key.startsWith('line:') && s.visual.template === 'astronomy') {
    const lines: [string, string] = [...s.visual.titleLines]
    lines[Number(key.slice(5))] = value
    return { ...s, title: lines.join(' '), visual: { ...s.visual, titleLines: lines } }
  }
  const type = key.slice(0, key.indexOf(':')),
    valueKey = key.slice(key.indexOf(':') + 1)
  const id = type === 'paragraph' ? valueKey : valueKey.slice(0, valueKey.lastIndexOf(':')),
    index = valueKey.slice(valueKey.lastIndexOf(':') + 1)
  return {
    ...s,
    elements: s.elements.map((e) =>
      e.id !== id
        ? e
        : e.type === 'paragraph' && type === 'paragraph'
          ? { ...e, text: value }
          : e.type === 'bullets' && type === 'bullet'
            ? {
                ...e,
                items: e.items.map((b, i) => (i === Number(index) ? { ...b, text: value } : b)),
              }
            : e
    ),
  }
}
export function setFrame(frame: Frame, key: keyof Frame, value: number): Frame {
  const max =
    key === 'x'
      ? 100 - frame.w
      : key === 'y'
        ? 100 - frame.h
        : key === 'w'
          ? 100 - frame.x
          : 100 - frame.y
  const min = key === 'w' || key === 'h' ? Math.min(4, max) : 0
  return { ...frame, [key]: Math.round(Math.max(min, Math.min(max, value)) * 10000) / 10000 }
}

const round4 = (n: number) => Math.round(n * 10000) / 10000
const clampNum = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n))

export type ResizeDir = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w'
export type SnapGuides = { x?: number; y?: number }

export function resizeFrame(start: Frame, dir: ResizeDir, dxPct: number, dyPct: number): Frame {
  let { x, y, w, h } = start
  if (dir.includes('e')) {
    const minW = Math.min(4, 100 - x)
    w = clampNum(start.w + dxPct, minW, 100 - x)
  } else if (dir.includes('w')) {
    const right = start.x + start.w
    const minW = Math.min(4, right)
    x = clampNum(start.x + dxPct, 0, right - minW)
    w = right - x
  }
  if (dir.includes('s')) {
    const minH = Math.min(4, 100 - y)
    h = clampNum(start.h + dyPct, minH, 100 - y)
  } else if (dir.includes('n')) {
    const bottom = start.y + start.h
    const minH = Math.min(4, bottom)
    y = clampNum(start.y + dyPct, 0, bottom - minH)
    h = bottom - y
  }
  x = round4(clampNum(x, 0, 99.9))
  y = round4(clampNum(y, 0, 99.9))
  w = round4(clampNum(w, 0.1, 100 - x))
  h = round4(clampNum(h, 0.1, 100 - y))
  return { x, y, w, h }
}

export function snapFrame(
  frame: Frame,
  mode: 'move' | ResizeDir,
  threshold = 0.5
): { frame: Frame; guides: SnapGuides } {
  let { x, y, w, h } = frame
  const guides: SnapGuides = {}
  if (mode === 'move') {
    const cx = x + w / 2
    if (Math.abs(cx - 50) <= threshold) {
      x = clampNum(50 - w / 2, 0, 100 - w)
      guides.x = 50
    } else if (Math.abs(x - 7.5) <= threshold) {
      x = clampNum(7.5, 0, 100 - w)
      guides.x = 7.5
    } else if (Math.abs(x + w - 92.5) <= threshold) {
      x = clampNum(92.5 - w, 0, 100 - w)
      guides.x = 92.5
    }
    const cy = y + h / 2
    if (Math.abs(cy - 50) <= threshold) {
      y = clampNum(50 - h / 2, 0, 100 - h)
      guides.y = 50
    } else if (Math.abs(y - 10) <= threshold) {
      y = clampNum(10, 0, 100 - h)
      guides.y = 10
    } else if (Math.abs(y + h - 88) <= threshold) {
      y = clampNum(88 - h, 0, 100 - h)
      guides.y = 88
    }
  } else {
    if (mode.includes('e')) {
      for (const target of [92.5, 50]) {
        if (Math.abs(x + w - target) <= threshold && target - x >= 4) {
          w = target - x
          guides.x = target
          break
        }
      }
    } else if (mode.includes('w')) {
      const right = x + w
      for (const target of [7.5, 50]) {
        if (Math.abs(x - target) <= threshold && right - target >= 4) {
          x = target
          w = right - target
          guides.x = target
          break
        }
      }
    }
    if (mode.includes('s')) {
      for (const target of [88, 50]) {
        if (Math.abs(y + h - target) <= threshold && target - y >= 4) {
          h = target - y
          guides.y = target
          break
        }
      }
    } else if (mode.includes('n')) {
      const bottom = y + h
      for (const target of [10, 50]) {
        if (Math.abs(y - target) <= threshold && bottom - target >= 4) {
          y = target
          h = bottom - target
          guides.y = target
          break
        }
      }
    }
  }
  x = round4(clampNum(x, 0, 99.9))
  y = round4(clampNum(y, 0, 99.9))
  w = round4(clampNum(w, 0.1, 100 - x))
  h = round4(clampNum(h, 0.1, 100 - y))
  return { frame: { x, y, w, h }, guides }
}

export function nudgeFrame(frame: Frame, dx: number, dy: number): Frame {
  return setFrame(setFrame(frame, 'x', frame.x + dx), 'y', frame.y + dy)
}

export function duplicateObject(
  s: DraftSlide,
  id: string,
  newId: string
): { slide: DraftSlide; createdId: string } | null {
  const index = s.visual.objects.findIndex((o) => o.id === id)
  if (index < 0 || s.visual.objects.length >= 150) return null
  const source = s.visual.objects[index]
  const copy: CanvasObject = {
    ...structuredClone(source),
    id: newId,
    frame: nudgeFrame(source.frame, 3, 3),
  }
  const next = [...s.visual.objects]
  next.splice(index + 1, 0, copy)
  return {
    slide: { ...s, visual: { ...s.visual, objects: next } },
    createdId: newId,
  }
}

export function stepTextSize(item: CanvasObject, delta: number): CanvasObject {
  if (item.type !== 'text') return item
  const size = Math.round(clampNum(item.size + delta, 1, 12) * 100) / 100
  return { ...item, size }
}

export function hasBulletList(text: string): boolean {
  const nonEmpty = text.split('\n').filter((line) => line.trim().length > 0)
  return nonEmpty.length > 0 && nonEmpty.every((line) => /^\s*[•\-*]\s+/.test(line))
}

export function toggleBulletList(item: CanvasObject): CanvasObject {
  if (item.type !== 'text') return item
  if (!item.text.trim()) return { ...item, text: '• ' }
  const lines = item.text.split('\n')
  if (hasBulletList(item.text)) {
    return {
      ...item,
      text: lines.map((line) => line.replace(/^\s*[•\-*]\s+/, '')).join('\n'),
    }
  }
  return {
    ...item,
    text: lines
      .map((line) => {
        if (!line.trim()) return line
        return /^\s*[•\-*]\s+/.test(line) ? line : '• ' + line.trimStart()
      })
      .join('\n'),
  }
}

export function setImageFit(item: CanvasObject, fit: ImageFit): CanvasObject {
  if (item.type !== 'image') return item
  if (fit === 'cover') return { ...item, fit: 'cover' }
  const { fit: _omit, ...rest } = item
  return rest
}

export function slideContrastSwatches(s: DraftSlide): { hex: string; name: string }[] {
  if (isLightSlide(s)) {
    return [
      { hex: '#202035', name: 'Mực đậm' },
      { hex: '#343b47', name: 'Xám than' },
      { hex: '#47319e', name: 'Tím đậm' },
      { hex: '#145a4a', name: 'Xanh ngọc đậm' },
      { hex: '#8f2d1e', name: 'Đỏ đất' },
    ]
  }
  return [
    { hex: '#ffffff', name: 'Trắng sáng' },
    { hex: '#f5f1ea', name: 'Kem ấm' },
    { hex: '#ffd166', name: 'Vàng sáng' },
    { hex: '#8db9e4', name: 'Xanh sáng' },
    { hex: '#cbb8ff', name: 'Tím sáng' },
  ]
}

function adaptTextColor(hex: string, toLight: boolean, targetFg: string): string {
  const lower = hex.toLowerCase()
  const lum = hexLuminance(lower)
  if (toLight && lum > 0.58) return targetFg.toLowerCase()
  if (!toLight && lum < 0.32) return targetFg.toLowerCase()
  return lower
}

export function upgradeClassicSlideToCanvas(
  s: DraftSlide,
  theme: CoverTheme,
  deckTitle: string,
  number: number,
  makeId: () => string
): DraftSlide {
  if (s.visual.template !== 'classic') return s
  const headingId = makeId()
  const isTitle = s.layout === 'title'
  const headingFrame: Frame = isTitle
    ? { x: 7.5, y: 24, w: 85, h: 28 }
    : { x: 7.5, y: 14, w: 85, h: 17 }
  const heading: CanvasObject = {
    id: headingId,
    type: 'text',
    frame: headingFrame,
    text: s.title || deckTitle,
    font: 'sans-serif',
    bold: true,
    size: fitTextFrame(s.title || deckTitle, headingFrame.w, headingFrame.h * 0.5625, isTitle ? 5.6 : 4.8),
    color: '#fcf9f2',
    align: 'left',
  }
  const convertedBodies: CanvasObject[] = []
  let cursorY = isTitle ? 56 : 36
  for (const el of s.elements) {
    const rawText =
      el.type === 'paragraph'
        ? el.text
        : el.items.map((item) => (item.level > 0 ? '  • ' : '• ') + item.text).join('\n')
    if (!rawText.trim()) continue
    const remaining = Math.max(14, 88 - cursorY)
    const h = round4(clampNum(s.elements.length === 1 ? remaining : Math.min(24, remaining), 10, 100 - cursorY))
    convertedBodies.push({
      id: makeId(),
      type: 'text',
      frame: { x: 7.5, y: round4(cursorY), w: 85, h },
      text: rawText,
      font: 'sans-serif',
      size: fitTextFrame(rawText, 85, h * 0.5625, 3.2),
      color: '#fcf9f2',
      align: 'left',
    })
    cursorY = Math.min(84, cursorY + h + 3)
  }
  if (!convertedBodies.length && !s.visual.objects.length) {
    convertedBodies.push({
      id: makeId(),
      type: 'text',
      frame: { x: 7.5, y: isTitle ? 58 : 38, w: 85, h: 28 },
      text: 'Nội dung mới',
      font: 'sans-serif',
      size: 3.2,
      color: '#fcf9f2',
      align: 'left',
    })
  }
  const existing = s.visual.objects.map((o) =>
    o.type === 'text' ? { ...o, color: adaptTextColor(o.color, false, '#ffffff') } : o
  )
  return {
    ...s,
    elements: [],
    visual: {
      template: 'sheet',
      theme,
      background: '#171a2a',
      deckTitle,
      subject: themes[theme],
      number,
      titleObject: headingId,
      objects: [heading, ...convertedBodies, ...existing].slice(0, 150),
    },
  }
}

export function applySlideDesign(
  s: DraftSlide,
  designId: DesignId | '',
  fallbackTheme: CoverTheme,
  deckTitle: string,
  number: number,
  makeId: () => string
): DraftSlide {
  if (s.visual.template === 'astronomy') return s
  const base =
    s.visual.template === 'classic'
      ? upgradeClassicSlideToCanvas(s, fallbackTheme, deckTitle, number, makeId)
      : s
  if (base.visual.template !== 'sheet') return base
  if (!designId) {
    const titleObjId = base.visual.titleObject
    const titleObj = titleObjId ? base.visual.objects.find((o) => o.id === titleObjId) : undefined
    const nextTitle = titleObj?.type === 'text' && titleObj.text.trim()
      ? titleObj.text.trim().split('\n')[0].trim().slice(0, 300) || base.title
      : base.title
    const { designId: _d, background: _b, titleObject: _t, ...restVisual } = base.visual
    const objects = base.visual.objects
      .filter((o) => o.id !== titleObjId)
      .map((o) => (o.type === 'text' ? { ...o, color: adaptTextColor(o.color, false, '#ffffff') } : o))
    return {
      ...base,
      title: nextTitle,
      visual: {
        ...restVisual,
        theme: fallbackTheme,
        subject: themes[fallbackTheme],
        deckTitle,
        number,
        objects,
      },
    }
  }
  const design = getSlideDesign(designId)
  if (!design) return base
  const toLight = hexLuminance(design.background) > 0.45
  const fg = design.foreground.toLowerCase()
  const frames = designFrames(design, base.layout === 'title' ? 'focus' : 'outline')
  let titleObject = base.visual.titleObject
  let objects = base.visual.objects.map((o) =>
    o.type === 'text'
      ? {
          ...o,
          color: adaptTextColor(o.color, toLight, fg),
          ...(o.id === titleObject ? {} : { font: design.font }),
        }
      : o
  )
  const hasValidTitle = titleObject && objects.some((o) => o.id === titleObject && o.type === 'text')
  if (!hasValidTitle) {
    titleObject = undefined
    const matching = objects.find(
      (o) => o.type === 'text' && o.text.trim().normalize('NFC') === base.title.trim().normalize('NFC')
    )
    if (matching) {
      titleObject = matching.id
    } else if (!base.visual.background || !objects.some((o) => o.type === 'text' && o.frame.y < 28)) {
      const headingId = makeId()
      titleObject = headingId
      const heading: CanvasObject = {
        id: headingId,
        type: 'text',
        frame: frames.title,
        text: base.title || deckTitle,
        color: fg,
        font: 'sans-serif',
        align: 'left',
        bold: true,
        size: fitTextFrame(base.title || deckTitle, frames.title.w, frames.title.h * 0.5625, design.titleSize),
      }
      objects = [
        heading,
        ...objects.map((o) =>
          o.type === 'text' && o.frame.y < 42
            ? { ...o, frame: setFrame(o.frame, 'y', Math.max(46, o.frame.y)) }
            : o
        ),
      ].slice(0, 150)
    }
  }
  const { titleObject: _oldTitle, ...restVisual } = base.visual
  return {
    ...base,
    visual: {
      ...restVisual,
      theme: design.theme,
      designId: design.id,
      background: design.background,
      deckTitle,
      subject: '',
      number,
      ...(titleObject ? { titleObject } : {}),
      objects,
    },
  }
}

export function applyDeckDesign(
  doc: DocumentContent,
  designId: DesignId | '',
  makeId: () => string
): DocumentContent {
  const design = designId ? getSlideDesign(designId) : undefined
  const nextTheme: CoverTheme = design?.theme ?? doc.theme ?? 'space'
  return {
    ...doc,
    theme: nextTheme,
    subject: design ? doc.subject : themes[nextTheme],
    slides: doc.slides.map((s, i) =>
      applySlideDesign(s, designId, nextTheme, doc.title, i + 1, makeId)
    ),
  }
}

export type PedagogicalLayoutId =
  | 'section'
  | 'standard'
  | 'two-col'
  | 'media-split'
  | 'callout'
  | 'discussion'

export const pedagogicalLayouts: {
  id: PedagogicalLayoutId
  name: string
  hint: string
}[] = [
  { id: 'section', name: 'Tiêu đề chương', hint: 'Mở đầu phần mới với tiêu đề lớn và ý dẫn nhập' },
  { id: 'standard', name: 'Nội dung chuẩn', hint: 'Tiêu đề trên cùng và vùng nội dung rộng rãi' },
  { id: 'two-col', name: 'So sánh 2 cột', hint: 'Chia đôi hai cột đối chiếu song song' },
  { id: 'media-split', name: 'Chữ & Minh họa', hint: 'Văn bản bên trái, hình ảnh/sơ đồ bên phải' },
  { id: 'callout', name: 'Khung nhấn trọng tâm', hint: 'Đóng khung định nghĩa hoặc công thức cốt lõi' },
  { id: 'discussion', name: 'Câu hỏi thảo luận', hint: 'Câu hỏi gợi mở nổi bật giữa slide cho cả lớp' },
]

export function applyPedagogicalLayout(
  s: DraftSlide,
  layoutId: PedagogicalLayoutId,
  deckTitle: string,
  fallbackTheme: CoverTheme,
  number: number,
  makeId: () => string
): DraftSlide {
  if (s.visual.template === 'astronomy') return s
  const base =
    s.visual.template === 'classic'
      ? upgradeClassicSlideToCanvas(s, fallbackTheme, deckTitle, number, makeId)
      : s
  if (base.visual.template !== 'sheet') return base
  const fg = defaultSlideTextColor(base)
  const design = getSlideDesign(base.visual.designId)
  const bodyFont = design?.font ?? 'sans-serif'
  const needsCanvasTitle = !!(base.visual.designId || base.visual.background)
  let titleObjId = base.visual.titleObject
  let titleObj = titleObjId
    ? base.visual.objects.find((o): o is Extract<CanvasObject, { type: 'text' }> => o.id === titleObjId && o.type === 'text')
    : undefined
  if (needsCanvasTitle && !titleObj) {
    const id = makeId()
    titleObjId = id
    titleObj = {
      id,
      type: 'text',
      frame: design ? designFrames(design, 'outline').title : { x: 8, y: 18, w: 84, h: 17 },
      text: base.title || deckTitle,
      font: 'sans-serif',
      bold: true,
      size: 5.2,
      color: fg,
      align: 'left',
    }
  }
  const bodyTexts = base.visual.objects.filter(
    (o): o is Extract<CanvasObject, { type: 'text' }> => o.type === 'text' && o.id !== titleObjId
  )
  const images = base.visual.objects.filter(
    (o): o is Extract<CanvasObject, { type: 'image' }> => o.type === 'image'
  )
  const nonCalloutShapes = base.visual.objects.filter(
    (o): o is Extract<CanvasObject, { type: 'shape' }> => o.type === 'shape' && o.shape !== 'callout'
  )
  const existingCallout = base.visual.objects.find(
    (o): o is Extract<CanvasObject, { type: 'shape' }> => o.type === 'shape' && o.shape === 'callout'
  )
  const combinedProse =
    bodyTexts
      .map((t) => t.text.trim())
      .filter(Boolean)
      .join('\n') || 'Nội dung trọng tâm'
  const leftEdge = design ? design.left : 8
  const safeContentW =
    design && design.motif === 'blocks' && !images.length ? design.width : 84
  const defaultTitleFrame: Frame = design
    ? designFrames(design, layoutId === 'section' ? 'focus' : 'outline').title
    : layoutId === 'section'
      ? { x: 8, y: 24, w: images.length ? 56 : 82, h: 26 }
      : { x: 8, y: 18, w: 84, h: 17 }
  const topBodyY = needsCanvasTitle ? 44 : 44
  const bodyH = 84 - topBodyY

  const placedTitle = (frame: Frame, maxCap: number): CanvasObject[] => {
    if (!needsCanvasTitle || !titleObj) return []
    const textVal = base.title || titleObj.text || deckTitle
    return [
      {
        ...titleObj,
        frame,
        text: textVal,
        color: fg,
        size: fitTextFrame(textVal, frame.w, frame.h * 0.5625, maxCap),
      },
    ]
  }

  let nextLayout: DraftSlide['layout'] = layoutId === 'section' ? 'title' : 'content'
  let rebuilt: CanvasObject[] = []

  if (layoutId === 'section') {
    const tFrame: Frame = images.length
      ? { ...defaultTitleFrame, w: Math.min(defaultTitleFrame.w, 56) }
      : defaultTitleFrame
    const bFrame: Frame = {
      x: leftEdge,
      y: 60,
      w: images.length ? 55 : design ? design.width : 76,
      h: 22,
    }
    const lead = bodyTexts[0]?.text || 'Giới thiệu mục tiêu và câu hỏi dẫn nhập của chương'
    const primary: CanvasObject = {
      id: bodyTexts[0]?.id ?? makeId(),
      type: 'text',
      frame: bFrame,
      text: lead,
      font: bodyFont,
      color: fg,
      align: 'left',
      size: fitTextFrame(lead, bFrame.w, bFrame.h * 0.5625, 3.1),
    }
    const placedImages = images.map((img, i) => ({
      ...img,
      frame: i === 0 ? { x: 67, y: 22, w: 25, h: 52 } : img.frame,
    }))
    rebuilt = [...nonCalloutShapes, ...placedTitle(tFrame, design?.titleSize ?? 6.2), primary, ...placedImages]
  } else if (layoutId === 'standard') {
    const bFrame: Frame = {
      x: leftEdge,
      y: topBodyY,
      w: images.length ? 54 : safeContentW,
      h: bodyH,
    }
    const primary: CanvasObject = {
      id: bodyTexts[0]?.id ?? makeId(),
      type: 'text',
      frame: bFrame,
      text: combinedProse,
      font: bodyFont,
      color: fg,
      align: 'left',
      size: fitTextFrame(combinedProse, bFrame.w, bFrame.h * 0.5625, 3.2),
    }
    const placedImages = images.map((img, i) => ({
      ...img,
      frame: i === 0 ? { x: 65, y: topBodyY, w: 27, h: bodyH } : img.frame,
    }))
    rebuilt = [...nonCalloutShapes, ...placedTitle(defaultTitleFrame, design?.titleSize ?? 5.4), primary, ...placedImages]
  } else if (layoutId === 'two-col') {
    let leftText = ''
    let rightText = ''
    if (bodyTexts.length >= 2) {
      leftText = bodyTexts[0].text
      rightText = bodyTexts.slice(1).map((t) => t.text).join('\n')
    } else {
      const lines = combinedProse.split('\n').filter((l) => l.trim().length > 0)
      if (lines.length >= 2) {
        const mid = Math.ceil(lines.length / 2)
        leftText = lines.slice(0, mid).join('\n')
        rightText = lines.slice(mid).join('\n')
      } else {
        leftText = combinedProse
        rightText = '• Luận điểm hoặc ví dụ đối chiếu'
      }
    }
    const colW = design && design.motif === 'blocks' ? 28 : 40
    const col2X = design && design.motif === 'blocks' ? round4(leftEdge + colW + 3.5) : 52
    const leftFrame: Frame = { x: leftEdge, y: topBodyY, w: colW, h: bodyH }
    const rightFrame: Frame = { x: col2X, y: topBodyY, w: colW, h: bodyH }
    const col1: CanvasObject = {
      id: bodyTexts[0]?.id ?? makeId(),
      type: 'text',
      frame: leftFrame,
      text: leftText,
      font: bodyFont,
      color: fg,
      align: 'left',
      size: fitTextFrame(leftText, leftFrame.w, leftFrame.h * 0.5625, 3.0),
    }
    const col2: CanvasObject = {
      id: bodyTexts[1]?.id ?? makeId(),
      type: 'text',
      frame: rightFrame,
      text: rightText,
      font: bodyFont,
      color: fg,
      align: 'left',
      size: fitTextFrame(rightText, rightFrame.w, rightFrame.h * 0.5625, 3.0),
    }
    rebuilt = [...nonCalloutShapes, ...placedTitle(defaultTitleFrame, design?.titleSize ?? 5.2), col1, col2, ...images]
  } else if (layoutId === 'media-split') {
    const leftFrame: Frame = { x: leftEdge, y: topBodyY, w: 43, h: bodyH }
    const rightFrame: Frame = { x: 54, y: needsCanvasTitle ? 32 : 26, w: 38, h: needsCanvasTitle ? 50 : 56 }
    const textCol: CanvasObject = {
      id: bodyTexts[0]?.id ?? makeId(),
      type: 'text',
      frame: leftFrame,
      text: combinedProse,
      font: bodyFont,
      color: fg,
      align: 'left',
      size: fitTextFrame(combinedProse, leftFrame.w, leftFrame.h * 0.5625, 3.0),
    }
    const mediaList: CanvasObject[] = images.length
      ? images.map((img, i) => (i === 0 ? { ...img, frame: rightFrame } : img))
      : [{ id: makeId(), type: 'image', asset: 'saturn', alt: 'Hình minh họa bài giảng', frame: rightFrame }]
    rebuilt = [...nonCalloutShapes, ...placedTitle({ ...defaultTitleFrame, w: Math.min(defaultTitleFrame.w, 48) }, design?.titleSize ?? 5.2), textCol, ...mediaList]
  } else if (layoutId === 'callout') {
    const cardFrame: Frame = { x: leftEdge, y: topBodyY, w: safeContentW, h: Math.min(38, bodyH) }
    const innerFrame: Frame = {
      x: round4(leftEdge + 3.5),
      y: round4(cardFrame.y + 4.5),
      w: round4(Math.max(20, cardFrame.w - 7)),
      h: round4(Math.max(12, cardFrame.h - 9)),
    }
    const accent = (design?.accent ?? (isLightSlide(base) ? '#6047c8' : '#ac9bf0')).toLowerCase()
    const calloutShape: CanvasObject = {
      id: existingCallout?.id ?? makeId(),
      type: 'shape',
      shape: 'callout',
      color: existingCallout?.color ?? accent,
      frame: cardFrame,
    }
    const calloutText: CanvasObject = {
      id: bodyTexts[0]?.id ?? makeId(),
      type: 'text',
      frame: innerFrame,
      text: combinedProse,
      font: bodyFont,
      bold: true,
      color: fg,
      align: 'left',
      size: fitTextFrame(combinedProse, innerFrame.w, innerFrame.h * 0.5625, 3.3),
    }
    rebuilt = [
      ...nonCalloutShapes,
      calloutShape,
      ...placedTitle(defaultTitleFrame, design?.titleSize ?? 5.2),
      calloutText,
      ...images,
    ]
  } else {
    // discussion
    const tFrame: Frame = design
      ? defaultTitleFrame
      : { x: 10, y: 18, w: 80, h: 16 }
    const promptText =
      combinedProse === 'Nội dung mới' || combinedProse === 'Nội dung trọng tâm'
        ? 'Theo bạn, giải pháp nào phù hợp nhất trong tình huống này?\nHãy gửi ý kiến vào mục Hỏi & Chat.'
        : combinedProse
    const pFrame: Frame = {
      x: design ? leftEdge : 10,
      y: topBodyY,
      w: design ? safeContentW : 80,
      h: 36,
    }
    const promptObj: CanvasObject = {
      id: bodyTexts[0]?.id ?? makeId(),
      type: 'text',
      frame: pFrame,
      text: promptText,
      font: bodyFont,
      bold: true,
      color: fg,
      align: design && design.motif === 'blocks' ? 'left' : 'center',
      size: fitTextFrame(promptText, pFrame.w, pFrame.h * 0.5625, 3.8),
    }
    rebuilt = [
      ...nonCalloutShapes,
      ...placedTitle(tFrame, design?.titleSize ?? 4.8),
      promptObj,
      ...images,
    ]
  }

  const foreground = rebuilt
    .filter((o) => !nonCalloutShapes.some((shape) => shape.id === o.id))
    .slice(0, 150)
  const backgroundShapes = nonCalloutShapes.slice(0, Math.max(0, 150 - foreground.length))
  const objects = [...backgroundShapes, ...foreground]
  const { titleObject: _oldTitle, ...restVisual } = base.visual
  return {
    ...base,
    layout: nextLayout,
    visual: {
      ...restVisual,
      ...(needsCanvasTitle && titleObjId && objects.some((o) => o.id === titleObjId)
        ? { titleObject: titleObjId }
        : {}),
      objects,
    },
  }
}

export function toggleTextStyle(item: CanvasObject, flag: 'bold' | 'italic'): CanvasObject {
  if (item.type !== 'text') return item
  if (item[flag]) {
    const next = { ...item }
    delete next[flag]
    return next
  }
  return { ...item, [flag]: true }
}

export function moveObjectLayer(
  s: DraftSlide,
  id: string,
  dir: 'up' | 'down'
): DraftSlide {
  const list = [...s.visual.objects]
  const index = list.findIndex((o) => o.id === id)
  const target = index + (dir === 'up' ? 1 : -1)
  if (index < 0 || target < 0 || target >= list.length) return s
  const [moved] = list.splice(index, 1)
  list.splice(target, 0, moved)
  return { ...s, visual: { ...s.visual, objects: list } }
}

function splitAstronomyTitle(raw: string, fallback: [string, string]): [string, string] {
  const clean = raw.replace(/\s+/g, ' ').trim()
  if (!clean) return fallback
  const mid = Math.floor(clean.length / 2)
  let best = -1
  for (let i = 1; i < clean.length - 1; i++) {
    if (clean[i] === ' ' && (best < 0 || Math.abs(i - mid) < Math.abs(best - mid))) best = i
  }
  if (best > 0) return [clean.slice(0, best), clean.slice(best + 1)]
  return [clean, '•']
}

export function applySlideAi(
  s: DraftSlide,
  patch: { action: SlideAiAction; title: string; body: string; notes?: string },
  selectedId = ''
): DraftSlide {
  const notes = patch.notes !== undefined ? patch.notes.normalize('NFC').trim() : s.notes
  if (patch.action === 'notes') return { ...s, notes }
  const nextTitle = patch.title.normalize('NFC').trim() || s.title
  const nextBody = patch.body.normalize('NFC').trim()
  if (s.visual.template === 'astronomy') {
    const titleLines = splitAstronomyTitle(nextTitle, s.visual.titleLines)
    const joinedTitle = titleLines.join(' ')
    return {
      ...s,
      title: joinedTitle,
      notes,
      elements: s.elements.map((el, i) =>
        i === 0 && el.type === 'paragraph' && nextBody ? { ...el, text: nextBody } : el
      ),
      visual: { ...s.visual, titleLines },
    }
  }
  if (s.elements.length > 0) {
    const bulletLines = nextBody
      .split('\n')
      .map((line) => line.replace(/^\s*[•\-*]\s*/, '').trim())
      .filter(Boolean)
    return {
      ...s,
      title: nextTitle,
      notes,
      elements: s.elements.map((el, i) => {
        if (i !== 0 || !nextBody) return el
        if (el.type === 'paragraph') return { ...el, text: nextBody }
        return {
          ...el,
          items: (bulletLines.length ? bulletLines : [nextBody]).map((text) => ({ level: 0, text })),
        }
      }),
    }
  }
  if (s.visual.template !== 'sheet') return { ...s, title: nextTitle, notes }
  const design = getSlideDesign(designOf(s))
  const titleId = s.visual.titleObject
  const selectedText = s.visual.objects.find(
    (o) => o.id === selectedId && o.type === 'text' && o.id !== titleId
  )
  const targetBodyId = selectedText?.id ?? outlineBody(s)?.id
  let updatedObjects = s.visual.objects.map((o) => {
    if (o.type !== 'text') return o
    if (titleId && o.id === titleId) {
      return {
        ...o,
        text: nextTitle,
        size: fitTextFrame(
          nextTitle,
          o.frame.w,
          o.frame.h * 0.5625,
          design ? design.titleSize : Math.max(o.size, 4.8)
        ),
      }
    }
    if (targetBodyId && o.id === targetBodyId && nextBody) {
      const cap = Math.min(Math.max(o.size, 2.8), 3.4)
      return {
        ...o,
        text: nextBody,
        size: fitTextFrame(nextBody, o.frame.w, o.frame.h * 0.5625, cap),
      }
    }
    return o
  })
  if (!targetBodyId && nextBody) {
    const created = newObject(
      'text',
      crypto.randomUUID(),
      updatedObjects.length,
      design?.foreground ?? '#ffffff'
    )
    if (created.type === 'text') {
      created.text = nextBody
      created.size = fitTextFrame(nextBody, created.frame.w, created.frame.h * 0.5625, 3.1)
    }
    updatedObjects = [...updatedObjects, created]
  }
  return {
    ...s,
    title: nextTitle,
    notes,
    visual: {
      ...s.visual,
      ...(titleId ? {} : { titleSize: fitTextFrame(nextTitle, 84, 13, 5.4) }),
      objects: updatedObjects,
    },
  }
}
