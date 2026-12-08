'use client'
import { useEffect, useState } from 'react'
import { type SlidePublic } from '@classroom/slides'
import { api, message, useView } from '../lib'
import { RoomState } from '../foundation/ui'
import { GuestRoom } from './room'
import { EndedHistory } from '../quiz/guest'

type ViewCursor = { mode: 'live'; slideId: '' } | { mode: 'review'; slideId: string }

function readCursor(sid: string): ViewCursor {
  if (!sid) return { mode: 'live', slideId: '' }
  try {
    const raw = sessionStorage.getItem('review:' + sid)
    if (!raw) return { mode: 'live', slideId: '' }
    if (raw.startsWith('{')) {
      const parsed = JSON.parse(raw)
      if (parsed?.mode === 'review' && typeof parsed.slideId === 'string' && parsed.slideId)
        return { mode: 'review', slideId: parsed.slideId }
      return { mode: 'live', slideId: '' }
    }
    return { mode: 'review', slideId: raw }
  } catch {
    return { mode: 'live', slideId: '' }
  }
}

function writeCursor(sid: string, next: ViewCursor) {
  if (!sid) return
  try {
    if (next.mode === 'review' && next.slideId)
      sessionStorage.setItem('review:' + sid, JSON.stringify(next))
    else sessionStorage.removeItem('review:' + sid)
  } catch {}
}

export default function Guest() {
  const [sid, setSid] = useState(''),
    [cursor, setCursor] = useState<ViewCursor>({ mode: 'live', slideId: '' }),
    [cache, setCache] = useState<Record<string, SlidePublic>>({}),
    [err, setErr] = useState(''),
    [notice, setNotice] = useState('')
  const [invite, setInvite] = useState('')
  const { v, status, end, discussionEpoch, quizEpoch } = useView(sid, 'guest')
  useEffect(() => {
    const s = new URLSearchParams(location.search).get('s') || ''
    setSid(s)
    setInvite(sessionStorage.getItem('invite:' + s) || '')
    setCursor(readCursor(s))
    setCache({})
  }, [])
  useEffect(() => {
    if (!v?.slide) return
    setCache((prev) =>
      prev[v.slide.slideId] === v.slide ? prev : { ...prev, [v.slide.slideId]: v.slide }
    )
  }, [v?.slide])
  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(''), 6000)
    return () => clearTimeout(timer)
  }, [notice])
  function select(id: string) {
    const next: ViewCursor = id ? { mode: 'review', slideId: id } : { mode: 'live', slideId: '' }
    writeCursor(sid, next)
    setCursor(next)
    setErr('')
    setNotice('')
  }
  const reviewing = cursor.mode === 'review' && Boolean(cursor.slideId)
  const reviewId = reviewing ? cursor.slideId : ''
  const allowed = reviewing && !!v?.published?.some((s) => s.slideId === reviewId)
  const cachedSlide =
    reviewing && allowed
      ? v?.slide.slideId === reviewId
        ? v.slide
        : cache[reviewId] ?? null
      : null
  useEffect(() => {
    if (!reviewing || !v || end) return
    if (!allowed) {
      writeCursor(sid, { mode: 'live', slideId: '' })
      setCursor({ mode: 'live', slideId: '' })
      setErr('')
      setNotice('Slide xem lại không còn khả dụng, đã quay về bài giảng trực tiếp.')
      return
    }
    if (cachedSlide || status === 'Đang kết nối lại') return
    const abort = new AbortController()
    api<SlidePublic>(
      '/sessions/' + sid + '/slides/' + encodeURIComponent(reviewId) + '?role=guest',
      undefined,
      undefined,
      abort.signal
    )
      .then((s) => {
        if (!abort.signal.aborted) {
          setCache((prev) => ({ ...prev, [s.slideId]: s }))
          setErr('')
        }
      })
      .catch((e) => {
        if (!abort.signal.aborted) setErr(message(e))
      })
    return () => abort.abort()
  }, [sid, reviewing, reviewId, allowed, Boolean(v), end, Boolean(cachedSlide), status])
  if (!v || end)
    return (
      <RoomState
        kind={!sid || end ? 'empty' : 'loading'}
        title={!sid ? 'Mở link tham gia của lớp' : status}
      >
        {end && sid && status === 'Phiên đã kết thúc.' && <EndedHistory sid={sid} />}
      </RoomState>
    )
  const active = reviewing && allowed ? cachedSlide : v.slide
  return (
    <GuestRoom
      key={v.sid}
      discussionEpoch={discussionEpoch}
      quizEpoch={quizEpoch}
      view={v}
      slide={active}
      review={allowed ? reviewId : ''}
      select={select}
      invite={invite}
      status={status}
      error={err}
      notice={notice}
    />
  )
}
