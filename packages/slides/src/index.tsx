import { Fragment, type ReactElement } from 'react'
import { CanvasItem, projectCanvas, type CanvasVisual, type SlideTools } from './canvas'
export * from './canvas'

import { projectVisual, VisualSlide, type SlideVisual } from './visual'
export { AstronomyArt, CoverArt, type CoverTheme } from './visual'

export type Role = 'presenter' | 'projector' | 'guest'
export type SlideElement =
  | { id: string; slot: 'body'; type: 'paragraph'; text: string }
  | { id: string; slot: 'body'; type: 'bullets'; items: { level: number; text: string }[] }
interface SlideContent {
  slideId: string
  layout: 'title' | 'content' | 'quiz'
  title: string
  elements: SlideElement[]
}
export type SlidePublic = SlideContent &
  (
    | { schemaVersion: 1 }
    | { schemaVersion: 2; visual: SlideVisual }
    | { schemaVersion: 3; visual: CanvasVisual }
  )
/** The visible teaching text shared with authoring tools, in slide order. */
export function slideBodyText(slide: SlidePublic): string {
  const lines = slide.elements.flatMap(el => el.type === 'paragraph' ? [el.text] : el.items.map(i => i.text))
  const titleId = slide.schemaVersion === 3 && slide.visual.template === 'sheet'
    ? slide.visual.titleObject
    : undefined
  if (slide.schemaVersion === 3) {
    for (const item of slide.visual.objects)
      if (item.type === 'text' && item.id !== titleId) lines.push(item.text)
  }
  const title = slide.title.normalize('NFC').trim()
  return [...new Set(lines.map((line) => line.normalize('NFC').trim()).filter((line) => line && line !== title))].join('\n')
}
function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw Error('Invalid slide object')
  return value as Record<string, unknown>
}
function text(value: unknown): string {
  if (typeof value !== 'string') throw Error('Invalid slide text')
  return value
}
/** Allowlist every nested field before a stored slide crosses a role boundary. */
export function projectSlide(input: unknown): SlidePublic {
  const row = record(input)
  if (
    (row.schemaVersion !== 1 && row.schemaVersion !== 2 && row.schemaVersion !== 3) ||
    (row.layout !== 'title' && row.layout !== 'content' && row.layout !== 'quiz') ||
    !Array.isArray(row.elements)
  )
    throw Error('Unsupported slide schema')
  const ids = new Set<string>()
  const elements = row.elements.map((value): SlideElement => {
    const el = record(value),
      id = text(el.id)
    if (!id || ids.has(id) || el.slot !== 'body') throw Error('Invalid slide element')
    ids.add(id)
    if (el.type === 'paragraph') return { id, slot: 'body', type: 'paragraph', text: text(el.text) }
    if (el.type !== 'bullets' || !Array.isArray(el.items)) throw Error('Unsupported slide element')
    const items = el.items.map((value) => {
      const item = record(value),
        level = item.level
      if (typeof level !== 'number' || !Number.isInteger(level) || level < 0 || level > 3)
        throw Error('Invalid bullet depth')
      return { level, text: text(item.text) }
    })
    return { id, slot: 'body', type: 'bullets', items }
  })
  const content: SlideContent = {
    slideId: text(row.slideId),
    layout: row.layout,
    title: text(row.title),
    elements,
  }
  if (row.schemaVersion === 1) return { ...content, schemaVersion: 1 }
  if (row.schemaVersion === 3)
    return {
      ...content,
      schemaVersion: 3,
      visual: projectCanvas(row.visual, content.title, elements),
    }
  return {
    ...content,
    schemaVersion: 2,
    visual: projectVisual(row.visual, content.title, content.elements),
  }
}
export interface Snapshot {
  self?: {participantId:string;code:string;name:string;className:string}
  className?:string
  sid: string
  presentationTitle?: string
  status: 'Active'
  rev: number
  currentSlideId: string
  slide: SlidePublic
  published?: { slideId: string; title: string; position?: number }[]
  outline?: { slideId: string; title: string }[]
  nextSlide?: SlidePublic | null
  notes?: string
  controlVersion?: number
  joinUrl?: string
  qrVisible?: boolean
}
export function SlideRenderer({
  slide,
  tools = {},
}: {
  slide: SlidePublic
  tools?: SlideTools
}): ReactElement {
  if (slide.schemaVersion === 2) return <VisualSlide slide={slide} />
  const text = tools.nativeText ?? ((_key: string, value: string) => value.normalize('NFC'))
  const objects =
    slide.schemaVersion === 3 &&
    slide.visual.objects.map((item) => (
      <Fragment key={item.id}>
        {tools.object ? tools.object(item) : <CanvasItem item={item} image={tools.image} />}
      </Fragment>
    ))
  if (slide.schemaVersion === 3 && slide.visual.template !== 'classic')
    return (
      <VisualSlide slide={slide} text={text}>
        {objects}
      </VisualSlide>
    )
  return (
    <article className={'slide slide-' + slide.layout} aria-label="Nội dung slide">
      <h2>{text('title', slide.title)}</h2>
      {slide.elements.map((el) =>
        el.type === 'paragraph' ? (
          <p key={el.id}>{text('paragraph:' + el.id, el.text)}</p>
        ) : (
          <ul key={el.id}>
            {el.items.map((item, index) => (
              <li key={index} style={{ marginInlineStart: item.level * 16 }}>
                {text('bullet:' + el.id + ':' + index, item.text)}
              </li>
            ))}
          </ul>
        )
      )}
      {objects}
    </article>
  )
}
export * from './discussion'
export * from './quiz'
export * from './intake'
export * from './designs'
