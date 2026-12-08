import { useId } from 'react'
import type { DraftSlide, TextItem } from './canvas'
import type { CoverTheme } from './visual'

interface Design {
  id: string
  name: string
  background: string
  foreground: string
  accent: string
  motif: 'rings' | 'blocks'
  font: TextItem['font']
  theme: CoverTheme
  left: number
  width: number
  titleSize: number
}

// Colours and master geometry come from the approved 160 × 90 template picker.
export const slideDesigns = [
  { id: 'minimal', name: 'Tối giản', background: '#204D50', foreground: '#FFFFFF', accent: '#7DADAC', motif: 'rings', font: 'sans-serif', theme: 'waves', left: 7.5, width: 65, titleSize: 6.4 },
  { id: 'modern', name: 'Hiện đại', background: '#29233E', foreground: '#FFFFFF', accent: '#AC92F3', motif: 'rings', font: 'sans-serif', theme: 'spectrum', left: 7.5, width: 68, titleSize: 7 },
  { id: 'academic', name: 'Học thuật', background: '#F1EDE4', foreground: '#343B47', accent: '#9B8060', motif: 'blocks', font: 'serif', theme: 'geometry', left: 7.5, width: 55, titleSize: 6.2 },
  { id: 'visual', name: 'Trực quan', background: '#203C59', foreground: '#FFFFFF', accent: '#8DB9E4', motif: 'blocks', font: 'sans-serif', theme: 'space', left: 7.5, width: 58, titleSize: 6.6 },
  { id: 'elegant', name: 'Thanh lịch', background: '#65495D', foreground: '#FFFFFF', accent: '#DBB394', motif: 'rings', font: 'serif', theme: 'spectrum', left: 7.5, width: 62, titleSize: 6.8 },
  { id: 'professional', name: 'Chuyên nghiệp', background: '#FFFFFF', foreground: '#252941', accent: '#6047C8', motif: 'blocks', font: 'sans-serif', theme: 'geometry', left: 7.5, width: 57, titleSize: 6 },
] as const satisfies readonly Design[]

export type DesignId = (typeof slideDesigns)[number]['id']
export type DesignLayout = 'focus' | 'outline'

export const designFontVariables = {
  '--orbit-slide-sans': 'Inter, "Segoe UI", sans-serif',
  '--orbit-slide-serif': '"Slide Vietnamese Serif", Georgia, "Times New Roman", serif',
}

export function getSlideDesign(id: unknown) {
  return slideDesigns.find(d => d.id === id)
}

export function designOf(slide?: DraftSlide) {
  return slide?.visual.template === 'sheet' ? slide.visual.designId : undefined
}

export function designFrames(design: Design, layout: DesignLayout) {
  const focus = layout === 'focus'
  const bodyTop = focus ? 61 : 46
  return {
    title: { x: design.left, y: focus ? 26 : 21, w: design.width, h: focus ? 33 : 23 },
    body: { x: design.left, y: bodyTop, w: design.width, h: 85 - bodyTop },
  }
}

// The thumbnail and the slide share the same master. In a real slide the sample
// title and two text strokes are replaced by editable Canvas v3 text objects.
export function DesignArtwork({ id, thumbnail = false }: { id: DesignId; thumbnail?: boolean }) {
  const t = getSlideDesign(id)!
  const ink = useId()
  const softenRings = t.motif === 'rings' && !thumbnail
  return (
    <svg viewBox="0 0 160 90" aria-hidden="true" focusable="false"
      className={thumbnail ? 'ai-template-thumb' : 'ai-slide-master'}
      style={thumbnail ? undefined : {position:'absolute', inset:0, width:'100%', height:'100%', pointerEvents:'none'}}>
      <rect width="160" height="90" rx={thumbnail ? 3 : 0} fill={t.background} />
      {softenRings && (
        <defs>
          <linearGradient id={ink} gradientUnits="userSpaceOnUse" x1="0" x2="160" y1="0" y2="0">
            <stop offset="0" stopColor={t.accent} stopOpacity=".16" />
            <stop offset={(t.left + t.width) / 100} stopColor={t.accent} stopOpacity=".16" />
            <stop offset=".9" stopColor={t.accent} />
          </linearGradient>
        </defs>
      )}
      {t.motif === 'rings' ? [32,46,60].map(r =>
        <circle key={r} cx="140" cy="48" r={r} stroke={softenRings ? 'url(#'+ink+')' : t.accent} strokeWidth=".6" fill="none" />
      ) : <g fill={t.accent}>
        <rect x="108" y="18" width="39" height="55" rx="3" opacity=".35" />
        <rect x="115" y="28" width="25" height="35" opacity=".6" />
      </g>}
      <g fill={t.foreground} fontFamily={designFontVariables['--orbit-slide-sans']}>
        <text x="12" y={thumbnail ? 17 : 14} fontSize={thumbnail ? 5 : 2.4} letterSpacing={thumbnail ? 1 : .45}>BÀI GIẢNG</text>
        {thumbnail && <>
          <g fontSize="13" fontWeight="700">
            <text x="12" y="38">Tiêu đề</text><text x="12" y="52">bài học</text>
          </g>
          <rect x="12" y="62" width="65" height="2" opacity=".6" />
          <rect x="12" y="68" width="48" height="2" opacity=".6" />
        </>}
        <rect x="12" y="79" width="135" height=".5" opacity=".4" />
      </g>
    </svg>
  )
}
