'use client'
import { useEffect, useRef, useState, type PointerEvent } from 'react'

const presets = {
  standard: {
    outline: true,
    notes: true,
    rail: 25.5,
    preview: 32,
    noteSize: 12,
  },
  focus: { outline: false, notes: false, rail: 20, preview: 27, noteSize: 12 },
  prepare: { outline: true, notes: true, rail: 37, preview: 49, noteSize: 25 },
}
export type Preset = keyof typeof presets
type Layout = typeof presets.standard & { preset: Preset }
const key = 'orbit:presenter:layout'
const clamp = (n: number, min: number, max: number) =>
  Math.min(max, Math.max(n, min))
export function usePresenterLayout() {
  const [layout, set] = useState<Layout>({
    ...presets.standard,
    preset: 'standard',
  })
  const [loaded, setLoaded] = useState(false)
  const [narrow, setNarrow] = useState(false)
  const [userOutline, setUserOutline] = useState<boolean | null>(null)
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(key) || 'null')
      if (saved && Object.hasOwn(presets, saved.preset)) {
        const preset = saved.preset as Preset
        const valid = { ...presets[preset], preset }
        for (const k of ['outline', 'notes'] as const)
          if (typeof saved[k] === 'boolean') valid[k] = saved[k]
        for (const k of ['rail', 'preview', 'noteSize'] as const)
          if (Number.isFinite(saved[k]) && saved[k] > 0 && saved[k] <= 100)
            valid[k] = saved[k]
        set(valid)
      }
    } catch {}
    setLoaded(true)
  }, [])
  useEffect(() => {
    const syncWidth = () => setNarrow(window.innerWidth < 920)
    syncWidth()
    window.addEventListener('resize', syncWidth)
    return () => window.removeEventListener('resize', syncWidth)
  }, [])
  useEffect(() => {
    if (loaded) {
      try {
        localStorage.setItem(key, JSON.stringify(layout))
      } catch {}
    }
  }, [loaded, layout])
  function preset(p: Preset) {
    setUserOutline(null)
    set({ ...presets[p], preset: p })
  }
  function patch(values: Partial<Layout>) {
    if (typeof values.outline === 'boolean') setUserOutline(values.outline)
    set((previous) => ({ ...previous, ...values }))
  }
  const effectiveOutline = narrow ? (userOutline ?? false) : (userOutline ?? layout.outline)
  return {
    layout: { ...layout, outline: effectiveOutline },
    preset,
    patch,
    defaults: presets[layout.preset],
  }
}

export function Splitter({
  label,
  axis,
  value,
  bounds,
  reversed = false,
  reset,
  onChange,
}: {
  label: string
  axis: 'x' | 'y'
  value: number
  bounds: readonly [number, number]
  reversed?: boolean
  reset: () => void
  onChange: (n: number) => void
}) {
  const drag = useRef<{ start: number; value: number; span: number } | null>(
    null
  )
  const pos = (e: PointerEvent) => (axis === 'x' ? e.clientX : e.clientY)
  function change(n: number) {
    onChange(clamp(n, bounds[0], bounds[1]))
  }
  return (
    <div
      className={'uf-split uf-split-' + axis}
      role="separator"
      tabIndex={0}
      aria-label={label}
      aria-orientation={axis === 'x' ? 'vertical' : 'horizontal'}
      aria-valuemin={bounds[0]}
      aria-valuemax={bounds[1]}
      aria-valuenow={Math.round(value)}
      aria-valuetext={Math.round(value) + '%'}
      onPointerDown={(e) => {
        if (!e.isPrimary || e.button !== 0) return
        const box = e.currentTarget.parentElement!.getBoundingClientRect()
        e.currentTarget.setPointerCapture(e.pointerId)
        drag.current = {
          start: pos(e),
          value,
          span: axis === 'x' ? box.width : box.height,
        }
      }}
      onPointerMove={(e) => {
        const d = drag.current
        if (d)
          change(
            d.value + ((pos(e) - d.start) * (reversed ? -100 : 100)) / d.span
          )
      }}
      onLostPointerCapture={() => {
        drag.current = null
      }}
      onDoubleClick={reset}
      onKeyDown={(e) => {
        const arrow =
          axis === 'x' ? ['ArrowLeft', 'ArrowRight'] : ['ArrowUp', 'ArrowDown']
        const delta = arrow.indexOf(e.key)
        if (delta >= 0) {
          const parent = e.currentTarget.parentElement!
          const pixels = axis === 'x' ? parent.clientWidth : parent.clientHeight
          change(
            value + ((delta ? 1 : -1) * (reversed ? -1 : 1) * 1200) / pixels
          )
        } else if (e.key === 'Home') change(bounds[0])
        else if (e.key === 'End') change(bounds[1])
        else return
        e.preventDefault()
      }}
    />
  )
}
/** Clamp geometry using the reviewed presenter-workspace.js sizes() rules. */
export function useWorkspaceSizes(
  layout: Layout,
  defaults: typeof presets.standard
) {
  const grid = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState({
    w: 1366,
    h: 650,
    horizontalInset: 16,
    currentInset: 57,
    previewInset: 57,
  })
  useEffect(() => {
    const el = grid.current
    if (!el) return
    const stage = el.querySelector<HTMLElement>('.host-next .host-stage')!
    const slideHeader = el.querySelector<HTMLElement>(
      '.host-frame .host-panel-heading'
    )!
    const previewHeader = el.querySelector<HTMLElement>(
      '.host-next .host-panel-heading'
    )!
    const measure = () => {
      if (!el.clientWidth || !el.clientHeight) return
      const style = getComputedStyle(stage)
      const blockInset =
        parseFloat(style.paddingTop) +
        parseFloat(style.paddingBottom) +
        parseFloat(style.borderTopWidth) +
        2
      setBox({
        w: el.clientWidth,
        h: el.clientHeight,
        horizontalInset:
          parseFloat(style.paddingLeft) + parseFloat(style.paddingRight) + 2,
        currentInset: slideHeader.offsetHeight + blockInset,
        previewInset: previewHeader.offsetHeight + blockInset,
      })
    }
    measure()
    const observer = new ResizeObserver(measure)
    for (const target of [el, slideHeader, previewHeader])
      observer.observe(target)
    return () => observer.disconnect()
  }, [])
  const { w, h, horizontalInset, currentInset, previewInset } = box,
    gutter = 12,
    outline = layout.outline ? clamp(w * 0.138, 156, 240) : 0
  const maxRail = Math.max(
    220,
    Math.min(600, w * 0.4, w - outline - gutter - Math.min(620, w * 0.43))
  )
  const minRail = Math.min(w < 920 ? 244 : 300, maxRail)
  const requestedRail = (w * layout.rail) / 100
  const rail = clamp(
    layout.preset === 'standard' && layout.rail === defaults.rail
      ? Math.min(440, requestedRail)
      : requestedRail,
    minRail,
    maxRail
  )
  const available = h - gutter
  const maxPreview = Math.max(
    70,
    Math.min(
      available - Math.min(236, h * 0.52),
      previewInset + ((rail - horizontalInset) * 9) / 16
    )
  )
  const presetFactor = { standard: 0.83, focus: 0.72, prepare: 1 }[
    layout.preset
  ]
  const minPreview = Math.min(h < 540 ? 120 : 141, maxPreview)
  const defaultPreview =
    previewInset + (((rail - horizontalInset) * 9) / 16) * presetFactor
  const preview = clamp(
    layout.preview === defaults.preview
      ? h < 540
        ? Math.min(164, defaultPreview)
        : defaultPreview
      : (h * layout.preview) / 100,
    minPreview,
    maxPreview
  )
  const maxNotes = Math.max(
    60,
    Math.min(350, h * 0.47, available - currentInset - Math.min(300, h * 0.52))
  )
  const minNotes = Math.min(h < 540 ? 92 : 70, maxNotes)
  const notes = layout.notes
    ? clamp((h * layout.noteSize) / 100, minNotes, maxNotes)
    : 37
  return {
    grid,
    sizes: {
      rail: (rail * 100) / w,
      railBounds: [(minRail * 100) / w, (maxRail * 100) / w] as const,
      notes: (notes * 100) / h,
      notesBounds: [(minNotes * 100) / h, (maxNotes * 100) / h] as const,
      preview: (preview * 100) / h,
      previewBounds: [(minPreview * 100) / h, (maxPreview * 100) / h] as const,
      resizeRail(next: number) {
        // Keep the current preview scale when its column changes, as in presenter-workspace.js adjust().
        const previewHeight =
          previewInset +
          ((preview - previewInset) * ((w * next) / 100 - horizontalInset)) /
            (rail - horizontalInset)
        return { rail: next, preview: (previewHeight * 100) / h }
      },
      css: {
        '--rail-width': Math.round(rail) + 'px',
        '--preview-height': Math.round(preview) + 'px',
        '--notes-height': Math.round(notes) + 'px',
      },
    },
  }
}
