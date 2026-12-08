'use client'
import { FormEvent, useEffect, useRef, useState } from 'react'
import { api, ApiError, message, useView } from './lib'
import { PresenterLogin } from './login/PresenterLogin'

import { Dashboard, type Deck } from './foundation/dashboard'
import { PresenterWorkspace } from './foundation/presenter'
import { Button, RoomState } from './foundation/ui'
import type { StartClass } from '../../../shared/roster'

export default function Presenter() {
  const [user, setUser] = useState(false),
    [decks, setDecks] = useState<Deck[]>([]),
    [sid, setSid] = useState('')
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [ticket, setTicket] = useState('')
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [title, setTitle] = useState('')
  const startId = useRef<{ deck: string; id: string } | null>(null),
    pending = useRef<{ signature: string; id: string } | null>(null)
  const { v, status, end, refresh,discussionEpoch,quizEpoch } = useView(sid, 'presenter')
  async function load() {
    const all = await api<Deck[]>('/presentations')
    setDecks(all)
    setUser(true)
    const current = new URLSearchParams(location.search).get('s') || ''
    setSid(current)
    setTitle(sessionStorage.getItem('presenter:title:' + current) || '')
  }
  async function boot() {
    setLoading(true)
    setLoadError('')
    try {
      await load()
    } catch (e) {
      if (!(e instanceof ApiError && e.status === 401)) setLoadError(message(e))
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => {
    void boot()
    function onPopState() {
      const current = new URLSearchParams(location.search).get('s') || ''
      setSid(current)
      setTicket('')
      if (current) setTitle(sessionStorage.getItem('presenter:title:' + current) || '')
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])
  async function run(work: () => Promise<void>) {
    setBusy(true)
    setError('')
    try {
      await work()
    } catch (e) {
      setError(message(e))
    } finally {
      setBusy(false)
    }
  }
  function login(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    void run(async () => {
      await api('/auth/login', {
        email: data.get('email'),
        password: data.get('password'),
      })
      await load()
    })
  }
  async function start(deck: Deck, selection: StartClass) {
    const signature = JSON.stringify([deck.id, deck.sealedRid, selection])
    if (startId.current?.deck !== signature)
      startId.current = { deck: signature, id: crypto.randomUUID() }
    const r = await api<{ sid: string }>(
      '/presentations/' + deck.id + '/sessions',
      { requestId: startId.current.id, ...selection }
    )
    startId.current = null
    pending.current = null
    setTicket('')
    setTitle(deck.title)
    sessionStorage.setItem('presenter:title:' + r.sid, deck.title)
    const nextUrl = '/?s=' + encodeURIComponent(r.sid)
    if (location.pathname + location.search !== nextUrl) {
      history.pushState(null, '', nextUrl)
    }
    setSid(r.sid)
  }
  async function ctrl(kind: string, data: object) {
    if (!v) return
    const signature = JSON.stringify([sid, kind, data, v.controlVersion])
    if (pending.current?.signature !== signature)
      pending.current = { signature, id: crypto.randomUUID() }
    try {
      await api('/sessions/' + sid + '/commands', {
        kind,
        data,
        expectedControlVersion: v.controlVersion,
        requestId: pending.current.id,
      })
      pending.current = null
      await refresh()
    } catch (e) {
      if (e instanceof ApiError) {
        pending.current = null
        await refresh()
      }
      throw e
    }
  }
  function screen() {
    const tab = window.open('about:blank', '_blank')
    if (tab) tab.opener = null
    void run(async () => {
      try {
        const { url } = await api<{ url: string }>(
          '/sessions/' + sid + '/projector-tickets',
          {}
        )
        if (tab) tab.location.replace(url)
        else setTicket(url)
      } catch (e) {
        tab?.close()
        throw e
      }
    })
  }
  if (loading || loadError)
    return (
      <RoomState
        title={loadError ? 'Chưa tải được thư viện' : 'Đang mở thư viện'}
        detail={loadError}
        kind={loadError ? 'error' : 'loading'}
      >
        {loadError && <Button onClick={() => void boot()}>Thử lại</Button>}
      </RoomState>
    )
  if (!user)
    return <PresenterLogin onSubmit={login} busy={busy} error={error} />
  if (!sid || end)
    return (
      <Dashboard
        decks={decks}
        onDeleted={id=>setDecks(old=>old.filter(d=>d.id!==id))}
        busy={busy}
        error={error}
        notice={end ? status : undefined}
        onLogout={() => void run(async () => {
          await api('/auth/logout', {})
          location.replace('/')
        })}
        onStart={(deck, selection) => void run(() => start(deck, selection))}
      />
    )
  if (!v || v.sid !== sid) return <RoomState title={status} />
  return (
    <PresenterWorkspace
      key={sid}
      view={v}
      discussionEpoch={discussionEpoch}
      quizEpoch={quizEpoch}
      status={status}
      deckTitle={v.presentationTitle || title}
      busy={busy}
      error={error}
      ticket={ticket}
      onScreen={screen}
      onSelect={(slideId) => void run(() => ctrl('slide.select', { slideId }))}
      onQR={() => void run(() => ctrl('qr.set', { visible: !v.qrVisible }))}
      onEnd={() => void run(() => ctrl('session.end', {}))}
    />
  )
}
