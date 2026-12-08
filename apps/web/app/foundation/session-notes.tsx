'use client'
import { useEffect, useReducer, useRef } from 'react'
import { api, message } from '../lib'

type Draft = {
  text: string
  state: 'pending' | 'saving' | 'saved' | 'error'
  busy: boolean
  error?: string
  timer?: ReturnType<typeof setTimeout>
}

export function useSessionNotes(sid: string, slideId: string, original: string) {
  const drafts = useRef(new Map<string, Draft>())
  const [, render] = useReducer(n => n + 1, 0)
  const path = '/sessions/' + encodeURIComponent(sid) + '/slides/' + encodeURIComponent(slideId) + '/notes'
  const draft = drafts.current.get(path)

  useEffect(() => {
    function warnIfPending(event: BeforeUnloadEvent) {
      if ([...drafts.current.values()].some(entry => entry.state !== 'saved')) event.preventDefault()
    }
    window.addEventListener('beforeunload', warnIfPending)
    return () => window.removeEventListener('beforeunload', warnIfPending)
  }, [])

  function schedule(entry: Draft) {
    clearTimeout(entry.timer)
    entry.timer = setTimeout(() => void save(entry), 550)
  }

  // The timer retains this slide's URL even if the Presenter switches slides mid-save.
  async function save(entry: Draft) {
    if (entry.busy) return
    clearTimeout(entry.timer)
    const notes = entry.text
    entry.busy = true
    entry.state = 'saving'
    render()
    try {
      await api(path, { notes })
      entry.state = entry.text === notes ? 'saved' : 'pending'
    } catch (error) {
      entry.state = 'error'
      entry.error = message(error)
    } finally {
      entry.busy = false
      render()
    }
    if (entry.state === 'pending') schedule(entry)
  }

  function edit(text: string) {
    const entry: Draft = drafts.current.get(path) ?? { text, state: 'pending', busy: false }
    entry.text = text
    entry.state = 'pending'
    drafts.current.set(path, entry)
    schedule(entry)
    render()
  }

  return (
    <div className="session-note-editor">
      <textarea
        aria-label="Nội dung ghi chú giảng viên"
        maxLength={32000}
        placeholder="Thêm ghi chú cho slide này…"
        value={draft?.text ?? original}
        onChange={event => edit(event.target.value)}
      />
      {draft && (
        <small role="status">
          {draft.state === 'error' ? (
            <>Lưu thất bại. {draft.error} <button type="button" onClick={() => void save(draft)}>Thử lại</button></>
          ) : draft.state === 'saved' ? 'Đã lưu' : 'Đang lưu…'}
        </small>
      )}
    </div>
  )
}
