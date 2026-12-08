import { newSlide, type CanvasObject, type DraftSlide } from './canvas'
import { designFrames, getSlideDesign, type DesignId, type DesignLayout } from './designs'
export type IntakeTarget = { deck: string; rid: string; editVersion: number }
export type SlideCountWarning = { kind: 'slide-count'; expected: number; actual: number; defaulted: boolean }
export type IntakeWarning = SlideCountWarning | { slide: number; object: string; message: string }
export type IntakePreview = {
  id: string
  source: 'ai' | 'pptx'
  sourceSlide?: string
  expires: string
  title: string
  slides: DraftSlide[]
  warnings: IntakeWarning[]
}
export type OutlineEdit = { title: string; body: string; notes?: string }
export type SlideAiAction = 'notes' | 'shorten' | 'rewrite'
export type SlideAiRequest = {
  action: SlideAiAction
  deck: string
  rid: string
  slideId: string
  title: string
  body: string
  notes?: string
  instruction?: string
  requestId?: string
}
export type SlideAiResult = {
  action: SlideAiAction
  title: string
  points: string[]
  body: string
  notes: string
}
// Fit a conservative number of wrapped lines in a 16:9 frame. Dimensions are in slide-width units.
export function fitTextFrame(text: string, width: number, height: number, max: number) {
  for (let size = max; size > 1.1; size -= 0.1) {
    const lines = text.split('\n').reduce((n, line) => {
      const units = Array.from(line).reduce(
        (sum, c) => sum + (/\s/.test(c) ? 0.35 : /[MW@%\u2e80-\uffff]/.test(c) ? 1 : 0.62),
        0
      )
      return n + Math.max(1, Math.ceil((units * size) / (width * 0.91)))
    }, 0)
    if (lines * size * 1.28 <= height) return Number(size.toFixed(2))
  }
  return 1.1
}
export function designedSlide(
  designId: DesignId, layout: DesignLayout, number: number, deckTitle: string,
  title: string, body: string, notes: string, makeId: () => string
): DraftSlide {
  const design = getSlideDesign(designId)!
  const frames = designFrames(design, layout)
  const headingId = makeId()
  const slide = newSlide(deckTitle, design.theme, number, makeId(), headingId)
  const heading: CanvasObject = { id: headingId, type: 'text', frame: frames.title, text: title,
    color: design.foreground, font: 'sans-serif', align: 'left', bold: true,
    size: fitTextFrame(title, frames.title.w, frames.title.h * .5625, design.titleSize) }
  const paragraph: CanvasObject = { id: makeId(), type: 'text', frame: frames.body, text: body,
    color: design.foreground, font: design.font, align: 'left',
    size: fitTextFrame(body, frames.body.w, frames.body.h * .5625, 3.1) }
  return {
    ...slide, title, notes, layout: layout === 'focus' ? 'title' : 'content',
    visual: {template:'sheet', theme:design.theme, designId, background:design.background,
      deckTitle, subject:'', number, titleObject:headingId, objects:[heading, paragraph]},
  }
}

export function outlineBody(slide: DraftSlide) {
  const titleId = slide.visual.template === 'sheet' ? slide.visual.titleObject : undefined
  return slide.visual.objects.find((o): o is Extract<CanvasObject,{type:'text'}> =>
    o.type === 'text' && o.id !== titleId)
}

// Preview and confirmation apply the same layout after the lecturer edits an AI outline.
export function withOutline(slides: DraftSlide[], edits: OutlineEdit[]): DraftSlide[] {
  return slides.map((slide, i) => {
    const title = edits[i].title.normalize('NFC').trim(),
      text = edits[i].body.normalize('NFC').trim(),
      notes = edits[i].notes !== undefined ? edits[i].notes.normalize('NFC').trim() : slide.notes
    const visual = slide.visual
    if (visual.template === 'sheet' && visual.designId) {
      const design = getSlideDesign(visual.designId)!
      const bodyId = outlineBody(slide)?.id
      return {...slide, title, notes, visual:{...visual, objects:visual.objects.map(o => {
        if (o.type !== 'text' || (o.id !== visual.titleObject && o.id !== bodyId)) return o
        const heading = o.id === visual.titleObject
        const value = heading ? title : text
        return {...o, text:value, size:fitTextFrame(value, o.frame.w, o.frame.h * .5625, heading ? design.titleSize : 3.1)}
      })}}
    }
    return {
      ...slide,
      title,
      notes,
      visual: {
        ...slide.visual,
        titleSize: fitTextFrame(title, 84, 13, 5.4),
        objects: slide.visual.objects.map((o) =>
          o.type === 'text'
            ? { ...o, text, size: fitTextFrame(text, o.frame.w, o.frame.h * 0.5625, 2.8) }
            : o
        ),
      },
    }
  })
}
