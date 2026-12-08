'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { ChatRole, DiscussionView, Interaction } from '@classroom/slides'
import { api, ApiError, message } from '../lib'

function explain(e: unknown) {
  if (e instanceof ApiError) {
    switch (e.message) {
      case 'CHAT_LOCKED':
        return 'Chat phòng đang tạm khóa.'
      case 'CHAT_MUTED':
        return 'Giảng viên đã tạm tắt tương tác của bạn.'
      case 'INVALID_DISCUSSION_COMMAND':
        return 'Kiểm tra nội dung, tối đa 400 ký tự.'
    }
    if (e.status === 404) return 'Nội dung này không còn khả dụng.'
  }
  return message(e)
}
type Pending = { cmd: Interaction; requestId: string; done?: () => void }
type FailureEntry = { pending: Pending; reason: string; tab: string }
const bucket = (kind: Interaction['kind']) => (kind === 'reply' ? 'post' : kind)

export function useDiscussion(sid: string, role: ChatRole, epoch: number) {
  const path = '/sessions/' + sid + '/discussion?role=' + role
  const [view, setView] = useState<DiscussionView | null>(null),
    [readError, setReadError] = useState('')
  const [activeCount, setActiveCount] = useState(0),
    [revision, refresh] = useState(0)
  const [tab, setTab] = useState<'room' | 'private'>('room'),
    [replyTo, setReplyTo] = useState('')
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [rawFailures, setRawFailures] = useState<Record<string, FailureEntry>>({})
  const sending = useRef(new Set<string>())
  function scope(cmd: Interaction) {
    if (cmd.kind === 'mute') return 'moderation'
    if (cmd.kind === 'reply') return 'reply:' + cmd.id
    if (cmd.kind === 'ask' || cmd.kind === 'unproject') return 'private'
    if ('id' in cmd && view?.messages.find((m) => m.id === cmd.id)?.private) return 'private'
    return 'room'
  }
  function actionKey(cmd: Interaction) {
    if (cmd.kind === 'reply') return 'reply:' + cmd.id
    if ('id' in cmd) return 'msg:' + cmd.id
    return scope(cmd)
  }
  const [limits, setLimits] = useState<Record<string, number>>({})
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    if (!Object.keys(limits).length) return
    function tick() {
      const time = Date.now()
      setNow(time)
      if (Object.values(limits).some((end) => end <= time))
        setLimits((old) => Object.fromEntries(Object.entries(old).filter(([, end]) => end > time)))
    }
    const timer = window.setInterval(tick, 250)
    window.addEventListener('focus', tick)
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearInterval(timer)
      window.removeEventListener('focus', tick)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [limits])
  const wait = (kind: Interaction['kind']) =>
    Math.max(0, Math.ceil(((limits[bucket(kind)] ?? 0) - now) / 1000))
  useEffect(() => {
    if (!sid) return
    const abort = new AbortController()
    void api<DiscussionView>(path, undefined, undefined, abort.signal)
      .then((v) => {
        if (!abort.signal.aborted) {
          setView(v)
          setReadError('')
        }
      })
      .catch((e) => {
        if (!abort.signal.aborted) setReadError(explain(e))
      })
    return () => abort.abort()
  }, [sid, path, epoch, revision])
  async function execute(p: Pending, key: string, targetTab: string) {
    if (sending.current.has(key) || (limits[bucket(p.cmd.kind)] ?? 0) > Date.now()) return
    sending.current.add(key)
    setActiveCount(sending.current.size)
    try {
      await api(path, { requestId: p.requestId, ...p.cmd })
      setRawFailures((old) => {
        const previous = old[key]?.pending
        if (!previous || previous.cmd.kind !== p.cmd.kind) return old
        const next = { ...old }
        delete next[key]
        return next
      })
      p.done?.()
      refresh((n) => n + 1)
    } catch (e) {
      const limited =
        e instanceof ApiError && e.status === 429 && e.message === 'CHAT_RATE_LIMIT'
      setRawFailures((old) => ({
        ...old,
        [key]: { pending: p, reason: limited ? '' : explain(e), tab: targetTab },
      }))
      if (limited) {
        const time = Date.now()
        setNow(time)
        setLimits((old) => ({
          ...old,
          [bucket(p.cmd.kind)]: time + 1000 * (e.retryAfterSeconds || 1),
        }))
      }
    } finally {
      sending.current.delete(key)
      setActiveCount(sending.current.size)
    }
  }
  function act(cmd: Interaction, done?: () => void) {
    const targetTab = scope(cmd),
      key = actionKey(cmd),
      last = rawFailures[key]?.pending
    void execute(
      last && JSON.stringify(last.cmd) === JSON.stringify(cmd)
        ? { ...last, done }
        : { cmd, requestId: crypto.randomUUID(), done },
      key,
      targetTab
    )
  }
  function submit(key: string, cmd: Interaction) {
    const original = drafts[key]
    act(cmd, () => {
      setDrafts((old) => (old[key] === original ? { ...old, [key]: '' } : old))
    })
  }
  const failures = useMemo(() => {
    const out: Record<string, { pending: Pending; reason: string }> = {}
    for (const [k, v] of Object.entries(rawFailures)) out[k] = { pending: v.pending, reason: v.reason }
    for (const t of ['room', 'private', 'moderation'] as const) {
      if (!out[t]) {
        const fallback = Object.values(rawFailures).find((v) => v.tab === t)
        if (fallback) out[t] = { pending: fallback.pending, reason: fallback.reason }
      }
    }
    return out
  }, [rawFailures])
  return {
    view,
    tab,
    setTab,
    replyTo,
    setReplyTo,
    busy: activeCount > 0,
    wait,
    failures,
    readError,
    drafts,
    act,
    submit,
    edit: (key: string, text: string) => setDrafts((old) => ({ ...old, [key]: text })),
    reload: () => refresh((n) => n + 1),
    retry: (context: string) => {
      const key = rawFailures[context]
        ? context
        : Object.keys(rawFailures).find((k) => rawFailures[k].tab === context)
      const entry = key ? rawFailures[key] : undefined
      if (key && entry) void execute(entry.pending, key, entry.tab)
    },
  }
}
export type DiscussionController = ReturnType<typeof useDiscussion>
