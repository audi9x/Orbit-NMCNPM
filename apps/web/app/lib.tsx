'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { io } from 'socket.io-client'
import QRCode from 'qrcode'
import type { Role, Snapshot } from '@classroom/slides'

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly retryAfterSeconds?: number,
    readonly slideCount?: { expected: number; actual: number }
  ) {
    super(message)
  }
}
export async function api<T>(path: string, body?: unknown, token?: string, signal?:AbortSignal, method=body===undefined?'GET':'POST'): Promise<T> {
  const res = await fetch('/api' + path, {
    method,
    cache: 'no-store',
    signal,
    credentials: 'same-origin',
    headers: {
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    const code = data.code || data.message || 'Yêu cầu thất bại'
    const slideCount = code === 'AI_OUTPUT_COUNT_RANGE' && Number.isInteger(data.actual) && Number.isInteger(data.expected)
      ? { expected: data.expected, actual: data.actual } : undefined
    throw new ApiError(res.status, code, data.retryAfterSeconds, slideCount)
  }
  return data
}
export function message(e: unknown) {
  if (e instanceof ApiError) {
    switch(e.message){
      case 'AI_OUTPUT_COUNT_RANGE': return e.slideCount
        ? `Gemini đã trả về ${e.slideCount.actual} slide, ngoài giới hạn 2–20. Số cần tạo là ${e.slideCount.expected}. Bản nháp đã bị từ chối.`
        : 'Gemini trả về số slide ngoài giới hạn 2–20. Bản nháp đã bị từ chối.'
      case 'PRESENTATION_ACTIVE': return 'Hãy kết thúc các phiên đang trình chiếu trước khi xóa bài giảng.'
      case 'AI_NOT_CONFIGURED': return 'Gemini chưa được cấu hình trên máy chủ. Cần GEMINI_API_KEY và GEMINI_MODEL.'
      case 'AI_CREDENTIAL': return 'Gemini từ chối thông tin xác thực của máy chủ.'
      case 'AI_MODEL': return 'Model Gemini đã cấu hình chưa khả dụng hoặc không hỗ trợ yêu cầu.'
      case 'AI_TIMEOUT': return 'Gemini chưa phản hồi trong thời hạn. Bạn có thể thử lại.'
      case 'AI_QUOTA': return 'Đã hết hạn mức Gemini. Hãy thử lại sau.'
      case 'AI_UNAVAILABLE': return 'Chưa kết nối được dịch vụ Gemini.'
      case 'AI_BLOCKED': return 'Gemini đã từ chối tạo nội dung theo yêu cầu này.'
      case 'AI_INVALID_OUTPUT': return 'Gemini trả về nội dung không đúng cấu trúc hoặc quá dài.'
      case 'STUDENT_CLAIMED': return 'MSSV này đã tham gia. Hãy dùng trình duyệt đã tham gia. Nếu mất quyền truy cập, liên hệ giảng viên.'
      case 'IDENTITY_MISMATCH': return 'Trình duyệt này đã tham gia bằng danh tính khác trong phiên.'
      case 'ROSTER_UNAVAILABLE': return 'Phiên này không gắn danh sách lớp.'
      case 'GUEST_DISABLED': return 'Phiên chỉ nhận sinh viên trong danh sách lớp.'
      case 'STUDENT_NOT_FOUND': return 'Không tìm thấy MSSV trong danh sách của phiên.'
      case 'INVALID_INVITE': return 'Mã phiên không hợp lệ.'
      case 'INVALID_CLASS_NAME': return 'Nhập tên lớp từ 1 đến 120 ký tự.'
      case 'STALE_CONTROL_VERSION':
        return 'Điều khiển phiên vừa cập nhật ở cửa sổ khác. Đã đồng bộ lại trạng thái mới nhất.'
      case 'IDEMPOTENCY_CONFLICT':
        return 'Yêu cầu gửi lại không khớp nội dung trước đó. Vui lòng thử lại.'
      case 'STALE_REVISION':
        return 'Bài giảng đã được cập nhật ở nơi khác. Mở lại bản mới nhất để đối chiếu.'
    }
    if (e.status === 401 && e.message === 'INVALID_LOGIN') return 'Email hoặc mật khẩu chưa đúng.'
    if (e.status === 401 && e.message === 'INVALID_TICKET') return 'Vé màn chiếu đã hết hạn hoặc đã được dùng.'
    if (e.status === 401) return 'Bạn cần đăng nhập lại để tiếp tục.'
    if (e.status === 403 || e.status === 404) return 'Bạn chưa có quyền mở nội dung này.'
    if (e.status === 410) return 'Phiên đã kết thúc.'
    if (e.status === 409)
      return 'Phiên vừa thay đổi. Vui lòng kiểm tra slide hiện tại rồi chọn lại.'
    if (e.status === 429) return 'Có nhiều yêu cầu liên tiếp. Vui lòng thử lại sau.'
  }
  return 'Không thể kết nối. Vui lòng thử lại.'
}
export function Header({ role, children }: { role: string; children?: React.ReactNode }) {
  return (
    <header>
      <span className="brand">
        <i aria-hidden="true">▤</i> Giảng đường
      </span>
      <span className="role">{role}</span>
      <div className="actions">{children}</div>
    </header>
  )
}
export function QR({ url }: { url: string }) {
  const [src, set] = useState('')
  useEffect(() => {
    let live = true
    QRCode.toDataURL(url, { margin: 2, width: 176, errorCorrectionLevel: 'M' })
      .then((x) => {
        if (live) set(x)
      })
      .catch(() => {})
    return () => {
      live = false
    }
  }, [url])
  return src ? (
    <img className="qr" src={src} width="136" height="136" alt="Mã QR tham gia phiên" />
  ) : null
}
export function useView(sid: string, role: Role, token?: string) {
  const [v, setV] = useState<Snapshot | null>(null),
    [status, setStatus] = useState('Đang kết nối'),
    [end, setEnd] = useState(false)
  const [discussionEpoch,setDiscussionEpoch]=useState(0)
  const [quizEpoch,setQuizEpoch]=useState(0)
  const fetchRef = useRef<() => Promise<void>>(async () => {})
  useEffect(() => {
    setV(null)
    setEnd(false)
    setStatus('Đang kết nối')
    if (!sid) return
    let live = true,
      last = -1,
      stopped = false,
      subscribed = false,
      queued = false,
      inFlight: Promise<void> | null = null,
      fetchAbort: AbortController | null = null
    const socket = io({ autoConnect: false, auth: token ? { token } : {} })
    function finish(text: string) {
      if (!live || stopped) return
      stopped = true
      fetchAbort?.abort()
      fetchAbort = null
      setV(null)
      setEnd(true)
      setStatus(text)
      socket.disconnect()
    }
    function apply(next: Snapshot) {
      if (live && !stopped && next.sid === sid && next.rev >= last) {
        last = next.rev
        setV(next)
      }
    }
    function fail(e: unknown) {
      if (!live || stopped) return
      if (e instanceof ApiError && [401, 403, 404, 410].includes(e.status)) finish(message(e))
      else setStatus('Đang kết nối lại')
    }
    async function runOne() {
      if (!live || stopped) return
      const ctl = new AbortController()
      fetchAbort = ctl
      try {
        const next = await api<Snapshot>(
          '/sessions/' + sid + '/views/' + role,
          undefined,
          token,
          ctl.signal
        )
        if (!ctl.signal.aborted && live && !stopped) {
          apply(next)
          if (subscribed) setStatus('Trực tiếp')
        }
      } catch (e) {
        if (!ctl.signal.aborted) fail(e)
      } finally {
        if (fetchAbort === ctl) fetchAbort = null
      }
    }
    async function refresh() {
      if (!live || stopped) return
      if (inFlight) {
        queued = true
        await inFlight
        return
      }
      inFlight = (async () => {
        do {
          queued = false
          await runOne()
        } while (queued && live && !stopped)
      })()
      try {
        await inFlight
      } finally {
        inFlight = null
      }
    }
    fetchRef.current = refresh
    socket.on('connect', () => {
      socket.emit(
        'subscribe',
        { sid, role },
        (reply: { ok: boolean; snapshot: Snapshot; status: number }) => {
          if (!live || stopped) return
          if (!reply.ok) {
            fail(new ApiError(reply.status, ''))
            return
          }
          subscribed = true
          apply(reply.snapshot)
          setDiscussionEpoch(n=>n+1)
          setQuizEpoch(n=>n+1)
          setStatus('Trực tiếp')
        }
      )
    })
    socket.on('disconnect', () => {
      subscribed = false
      if (live && !stopped) setStatus('Đang kết nối lại')
    })
    socket.on('connect_error', () => {
      subscribed = false
      if (live && !stopped) setStatus('Đang kết nối lại')
    })
    const update = (head: { sid: string; rev: number }) => {
      if (!live || stopped || head.sid !== sid) return
      if (head.rev > last) void refresh()
      else if (subscribed) setStatus('Trực tiếp')
    }
    socket.on('view.changed', update)
    socket.on('quiz.changed',(event:{sid:string})=>{
      if(live&&!stopped&&event.sid===sid){setQuizEpoch(n=>n+1);if(role==='presenter')void refresh()}
    })
    socket.on(role==='projector'?'projection.changed':'discussion.changed',(event:{sid:string})=>{
      if(live&&!stopped&&event.sid===sid)setDiscussionEpoch(n=>n+1)
    })
    socket.on('view.head', update)
    socket.on('session.ended', () => finish('Phiên đã kết thúc.'))
    socket.on('view.unavailable', (r: { status: number }) => fail(new ApiError(r.status, '')))
    void refresh()
    socket.connect()
    return () => {
      live = false
      fetchAbort?.abort()
      fetchAbort = null
      socket.disconnect()
      fetchRef.current = async () => {}
    }
  }, [sid, role, token])
  const refresh = useCallback(() => fetchRef.current(), [])
  return { v, status, end, refresh, discussionEpoch,quizEpoch }
}
