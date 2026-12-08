import { DesignArtwork, designFontVariables } from './designs'
import type { SlideElement, SlidePublic } from './index'
import type { ReactNode } from 'react'
const themes = ['space', 'waves', 'geometry', 'spectrum'] as const
export type CoverTheme = (typeof themes)[number]
type Labels = {
  theme: CoverTheme
  subject: string
  deckTitle: string
  number: number
}
type Frame = { x: number; y: number; w: number; h: number }
export type SlideVisual = Labels &
  (
    | {
        template: 'astronomy'
        titleLines: [string, string]
        image: 'saturn'
        footer: string
      }
    | { template: 'sheet'; frame: Frame; size: number }
  )
function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw Error('Invalid visual object')
  return value as Record<string, unknown>
}
function label(value: unknown) {
  if (typeof value !== 'string' || !value.trim() || value.length > 300)
    throw Error('Invalid visual text')
  return value
}
function numberIn(n: unknown, min: number, max: number) {
  if (typeof n !== 'number' || !Number.isFinite(n) || n < min || n > max)
    throw Error('Invalid visual dimension')
  return n
}
export function projectVisual(
  value: unknown,
  title: string,
  elements: SlideElement[]
): SlideVisual {
  const v = object(value)
  const theme = themes.find((t) => t === v.theme)
  if (
    !theme ||
    !Number.isInteger(v.number) ||
    elements.length !== 1 ||
    elements[0].type !== 'paragraph'
  )
    throw Error('Unsupported visual composition')
  const base = {
    theme,
    subject: label(v.subject),
    deckTitle: label(v.deckTitle),
    number: numberIn(v.number, 1, 10000),
  }
  if (v.template === 'astronomy') {
    if (
      theme !== 'space' ||
      v.image !== 'saturn' ||
      !Array.isArray(v.titleLines) ||
      v.titleLines.length !== 2
    )
      throw Error('Invalid astronomy layout')
    const lines: [string, string] = [
      label(v.titleLines[0]),
      label(v.titleLines[1]),
    ]
    if (lines.join(' ').normalize('NFC') !== title.normalize('NFC'))
      throw Error('Visual title mismatch')
    return {
      ...base,
      template: 'astronomy',
      image: 'saturn',
      titleLines: lines,
      footer: label(v.footer),
    }
  }
  if (v.template !== 'sheet') throw Error('Unsupported visual template')
  const f = object(v.frame),
    x = numberIn(f.x, 0, 100),
    y = numberIn(f.y, 0, 100)
  return {
    ...base,
    template: 'sheet',
    size: numberIn(v.size, 0.5, 15),
    frame: {
      x,
      y,
      w: numberIn(f.w, 0.1, 100 - x),
      h: numberIn(f.h, 0.1, 100 - y),
    },
  }
}
export function CoverArt({ theme }: { theme: CoverTheme }) {
  return (
    <span aria-hidden="true" className={'cover-art art-' + theme}>
      {theme === 'space' ? (
        <img src="/classroom/saturn.webp" alt="" />
      ) : (
        Array.from({ length: 6 }, (_, i) => <i key={i} />)
      )}
    </span>
  )
}
export function AstronomyArt() {
  return (
    <>
      <div className="starfield" aria-hidden="true" />
      <div className="orbit-path" aria-hidden="true" />
      <img
        className="planet"
        src="/classroom/saturn.webp"
        alt=""
        draggable={false}
      />
    </>
  )
}
// Read-only React ports of prototype/views.js slide() and product-data.js renderSlide().
export function VisualSlide({
  slide,
  children,
  text = (_key, value) => value.normalize('NFC'),
}: {
  slide: Extract<SlidePublic, { schemaVersion: 2 | 3 }>
  children?: ReactNode
  text?: (key: string, value: string) => ReactNode
}) {
  const v = slide.visual,
    body = slide.elements[0]
  if (v.template === 'classic') return null
  const n = String(v.number).padStart(2, '0')
  if (v.template === 'astronomy' && body?.type === 'paragraph')
    return (
      <article
        className={'visual-slide slide-art slide-' + v.number}
        aria-label="Nội dung slide"
      >
        <AstronomyArt />
        <div className="slide-text">
          <div className="slide-kicker">
            <i />
            {v.subject.toLocaleUpperCase('vi').normalize('NFC')}
          </div>
          <h2 aria-label={slide.title.normalize('NFC')}>
            {text('line:0', v.titleLines[0])}
            <br />
            <em>{text('line:1', v.titleLines[1])}</em>
          </h2>
          <p>{text('paragraph:' + body.id, body.text)}</p>
        </div>
        <div className="slide-foot">
          <span>{v.footer.normalize('NFC')}</span>
          <span>{n}</span>
        </div>
        {children}
      </article>
    )
  if (v.template !== 'sheet') return null
  if ('designId' in v && v.designId)
    return <article className="visual-slide sheet-slide slide-art" data-design={v.designId}
      aria-label="Nội dung slide" style={{ ...designFontVariables, background: v.background }}>
      <DesignArtwork id={v.designId} />
      {children}
    </article>
  if ('background' in v && typeof v.background === 'string')
    return <article className="visual-slide sheet-slide slide-art" aria-label="Nội dung slide" style={{background:v.background}}>{children}</article>
  const f = 'frame' in v ? v.frame : null
  return (
    <article
      className={'visual-slide sheet-slide slide-art theme-' + v.theme}
      aria-label="Nội dung slide"
    >
      <CoverArt theme={v.theme} />
      <small className="sheet-topic">{v.subject.normalize('NFC')}</small>
      <h2
        style={'titleSize' in v && typeof v.titleSize==='number'?{fontSize:v.titleSize+'cqw',width:'84%'}:undefined}
        className={
          'sheet-title' + (slide.layout === 'content' ? ' content-title' : '')
        }
      >
        {text('title', slide.title)}
      </h2>
      {f && 'size' in v && body?.type === 'paragraph' && (
        <div
          className="sheet-object paragraph"
          style={{
            left: f.x + '%',
            top: f.y + '%',
            width: f.w + '%',
            height: f.h + '%',
            fontSize: v.size + 'cqw',
            fontFamily: 'sans-serif',
            color: '#fff',
            textAlign: 'left',
          }}
        >
          {body.text.normalize('NFC')}
        </div>
      )}
      {children}
      <span className="sheet-foot">
        <b>{v.deckTitle.normalize('NFC')}</b>
        <b>{n}</b>
      </span>
    </article>
  )
}
