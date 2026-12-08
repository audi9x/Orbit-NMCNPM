'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { api, ApiError, message } from '../lib'

export type QuizAck = { id?: string; controlVersion?: number }

const messages: Record<string, string> = {
  QUIZ_SOURCE_LIMIT: 'Nội dung nguồn quá dài. Hãy chọn ít slide hơn.',
  STALE_SOURCE: 'Slide nguồn đã thay đổi. Đóng cửa sổ Quiz và mở lại để đối chiếu bản mới nhất.',
  QUIZ_INCOMPLETE:
    'Kiểm tra nội dung, bốn phương án khác nhau, đáp án, giải thích và slide nguồn của từng câu.',
  INVALID_QUIZ: 'Dữ liệu Quiz chưa hợp lệ.',
  STALE_QUIZ: 'Quiz đã thay đổi. Mở lại bản mới nhất trước khi sửa.',
  QUIZ_NOT_APPROVED: 'Hãy duyệt phiên bản Quiz hiện tại trước khi mở.',
  QUIZ_ALREADY_USED_OR_OPEN: 'Phiên đã dùng Quiz này hoặc đang có một Quiz mở.',
  QUIZ_CLOSED: 'Quiz đã đóng nhận bài.',
  ALREADY_SUBMITTED: 'Máy chủ đã nhận bài của bạn.',
  IDEMPOTENCY_CONFLICT: 'Yêu cầu nộp lại không khớp dữ liệu trước đó.',
  INCOMPLETE_SUBMISSION: 'Hãy trả lời tất cả câu hỏi.',
  INVALID_SCENE: 'Trạng thái Quiz chưa cho phép chiếu nội dung này.',
  QUIZ_STILL_OPEN: 'Hãy đóng Quiz trước khi công bố.',
  QUIZ_NOT_PUBLISHED: 'Kết quả cá nhân chưa được công bố.',
  STALE_CONTROL_VERSION: 'Điều khiển phiên vừa cập nhật. Đã đồng bộ lại trạng thái mới nhất.',
}

export function quizError(e: unknown) {
  return (e instanceof ApiError && messages[e.message]) || message(e)
}

export function useQuizData<T>(path: string, epoch = 0) {
  const [state, set] = useState<{ path: string; data: T; receivedAt: number } | null>(null),
    [problem, setProblem] = useState(''),
    [refresh, setRefresh] = useState(0)
  const reload = useCallback(() => setRefresh((v) => v + 1), [])
  useEffect(() => {
    if (!path) return
    const a = new AbortController()
    api<T>(path, undefined, undefined, a.signal)
      .then((data) => {
        if (!a.signal.aborted) {
          set({ path, data, receivedAt: performance.now() })
          setProblem('')
        }
      })
      .catch((e) => {
        if (!a.signal.aborted) setProblem(quizError(e))
      })
    return () => a.abort()
  }, [path, epoch, refresh])
  const matched = state?.path === path
  return {
    data: matched ? state.data : null,
    receivedAt: matched ? state.receivedAt : 0,
    problem,
    reload,
  }
}

export function useQuizAction(path: string, update: (ack?: QuizAck) => void) {
  const inFlight = useRef(false),
    pending = useRef<{ key: string; id: string; cmd: Record<string, unknown> | null }>({
      key: '',
      id: '',
      cmd: null,
    })
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [pendingRun, setPendingRun] = useState('')
  async function send(cmd: Record<string, unknown>, success?: (ack: QuizAck) => void) {
    if (inFlight.current) return
    inFlight.current = true
    setBusy(true)
    setError('')
    const key = JSON.stringify([path, cmd])
    if (key !== pending.current.key)
      pending.current = { key, id: crypto.randomUUID(), cmd }
    try {
      const ack = await api<QuizAck>(path, { ...cmd, requestId: pending.current.id })
      pending.current = { key: '', id: '', cmd: null }
      setPendingRun('')
      success?.(ack)
      update(ack)
    } catch (e) {
      if (
        e instanceof ApiError &&
        [
          'QUIZ_CLOSED',
          'ALREADY_SUBMITTED',
          'IDEMPOTENCY_CONFLICT',
          'INCOMPLETE_SUBMISSION',
        ].includes(e.message)
      ) {
        pending.current = { key: '', id: '', cmd: null }
        setPendingRun('')
      } else if (cmd.kind === 'submit' && typeof cmd.run === 'string') {
        setPendingRun(cmd.run)
      }
      setError(quizError(e))
      update()
    } finally {
      inFlight.current = false
      setBusy(false)
    }
  }
  function retry(success?: (ack: QuizAck) => void) {
    if (pending.current.cmd) return send(pending.current.cmd, success)
    return Promise.resolve()
  }
  return { send, retry, pendingRun, busy, error }
}

export const dateText = (date: string | number | null) =>
  date ? new Date(date).toLocaleString('vi-VN') : 'Chưa ghi nhận'
export const percentage = (count: number, total: number) =>
  new Intl.NumberFormat('vi-VN', { style: 'percent', maximumFractionDigits: 1 }).format(
    total ? count / total : 0
  )
export const secondsText = (ms: number | null) =>
  ms === null ? '—' : (ms / 1000).toLocaleString('vi-VN', { maximumFractionDigits: 3 }) + ' s'
