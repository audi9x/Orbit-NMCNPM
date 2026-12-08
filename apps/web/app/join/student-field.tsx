'use client'
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { Field } from '../foundation/ui'
import { ApiError, message } from '../lib'

export type Student = { id: string; name: string }
type Lookup = (prefix: string, signal: AbortSignal, exactOnly?: boolean) => Promise<Student[]>

export function StudentField({
  lookup,
  onSelect,
  shortCodes = false,
  unavailable,
}: {
  lookup?: Lookup
  onSelect?: (student: Student | null) => void
  shortCodes?: boolean
  unavailable?: string
}) {
  const id = useId(),
    input = useRef<HTMLInputElement>(null)
  const [value, setValue] = useState(''),
    [chosen, setChosen] = useState<Student | null>(null)
  const [items, setItems] = useState<Student[]>([]),
    [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1),
    [composing, setComposing] = useState(false)
  const [feedback, setFeedback] = useState(''),
    [above, setAbove] = useState(false),
    [space, setSpace] = useState(250)
  const prefix = value.trim(),
    needle = prefix.toUpperCase()
  useEffect(() => {
    const exactOnly = prefix.length < 3
    if (!lookup || composing || !prefix || (exactOnly && !shortCodes) || chosen) return
    const pending = new AbortController()
    const timer = setTimeout(async () => {
      setFeedback('Đang tra danh sách lớp…')
      try {
        const rows = await lookup(prefix, pending.signal, exactOnly)
        if (pending.signal.aborted) return
        const matches = rows
          .filter((s) => s.id.toUpperCase().includes(needle))
          .sort(
            (a, b) =>
              Number(b.id.toUpperCase().startsWith(needle)) -
              Number(a.id.toUpperCase().startsWith(needle))
          )
          .slice(0, 6)
        const exact = rows.find((s) => s.id.toUpperCase() === needle)
        setItems(exactOnly ? [] : matches)
        setFeedback(matches.length || exactOnly ? '' : 'Không tìm thấy MSSV.')
        if (exact) {
          setChosen(exact)
          onSelect?.(exact)
          setOpen(false)
        }
      } catch (e) {
        if (!pending.signal.aborted) {
          setItems([])
          setFeedback(e instanceof ApiError ? message(e) : 'Chưa tải được danh sách lớp.')
        }
      }
    }, 180)
    return () => {
      clearTimeout(timer)
      pending.abort()
    }
  }, [lookup, prefix, needle, composing, chosen, onSelect, shortCodes])
  const show = Boolean(lookup && open && items.length && !composing)
  useLayoutEffect(() => {
    if (!show) return
    function place() {
      const el = input.current
      if (!el) return
      const box = el.getBoundingClientRect(),
        viewport = window.visualViewport
      const top = viewport?.offsetTop ?? 0,
        bottom = top + (viewport?.height ?? innerHeight)
      const below = bottom - box.bottom - 12,
        before = box.top - top - 12
      const up = below < 132 && before > below
      setAbove(up)
      setSpace(Math.max(44, Math.min(264, up ? before : below)))
    }
    place()
    window.visualViewport?.addEventListener('resize', place)
    window.visualViewport?.addEventListener('scroll', place)
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => {
      window.visualViewport?.removeEventListener('resize', place)
      window.visualViewport?.removeEventListener('scroll', place)
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
    }
  }, [show])
  useEffect(() => {
    if (show && active >= 0)
      document.getElementById(id + '-row-' + active)?.scrollIntoView({ block: 'nearest' })
  }, [id, show, active])
  function choose(s: Student) {
    setValue(s.id)
    setChosen(s)
    onSelect?.(s)
    setOpen(false)
    setActive(-1)
    setFeedback('')
  }
  return (
    <div className="uf-student">
      <label htmlFor={id}>MSSV</label>
      <div className="uf-combo">
        <input
          className="uf-field"
          ref={input}
          id={id}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={show}
          aria-controls={id + '-list'}
          aria-describedby={id + '-hint'}
          aria-activedescendant={show && active >= 0 ? id + '-row-' + active : undefined}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={32}
          placeholder="Nhập mã số sinh viên"
          value={value}
          onFocus={() => setOpen(!chosen)}
          onBlur={() => setOpen(false)}
          onCompositionStart={() => setComposing(true)}
          onCompositionEnd={() => setComposing(false)}
          onChange={(e) => {
            setValue(e.target.value)
            setChosen(null)
            onSelect?.(null)
            setItems([])
            setActive(-1)
            setOpen(true)
            setFeedback('')
          }}
          onKeyDown={(e) => {
            if (composing || e.nativeEvent.isComposing || e.nativeEvent.keyCode === 229) return
            if (e.key === 'Enter') e.preventDefault()
            if (e.key === 'Escape') {
              setOpen(false)
              setActive(-1)
              return
            }
            if (!items.length) return
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault()
              setOpen(true)
              setActive((i) =>
                e.key === 'ArrowDown' ? Math.min(i + 1, items.length - 1) : Math.max(0, i - 1)
              )
            }
            if (e.key === 'Enter' && show && active >= 0) {
              e.preventDefault()
              choose(items[active])
            }
          }}
        />
        <ul
          id={id + '-list'}
          role="listbox"
          aria-label="Gợi ý MSSV"
          hidden={!show}
          className={'uf-suggestions' + (above ? ' above' : '')}
          style={{ maxHeight: space }}
        >
          {items.map((s, i) => (
            <li
              key={s.id}
              id={id + '-row-' + i}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(s)}
            >
              <b>{s.id}</b> {s.name}
            </li>
          ))}
        </ul>
      </div>
      <small id={id + '-hint'} role="status">
        {!lookup
          ? unavailable || 'Tra danh sách lớp chưa khả dụng.'
          : feedback ||
            (chosen ? 'Đã chọn từ danh sách lớp.' : 'Nhập ít nhất 3 ký tự để tìm MSSV.')}
      </small>
      <label>
        Họ và tên
        <Field
          readOnly
          tabIndex={-1}
          value={chosen?.name || ''}
          placeholder="Tự điền khi chọn MSSV"
        />
      </label>
    </div>
  )
}
