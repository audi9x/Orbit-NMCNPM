'use client'
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { api, message } from '../lib'
import { Brand, Button, Card, Field } from '../foundation/ui'
import { AstronomyArt, CoverArt, type CoverTheme } from '@classroom/slides'
import { Icon } from '../foundation/icons'
import { StudentField, type Student } from './student-field'

export default function Join() {
  const [error, setError] = useState(''),
    [code, setCode] = useState(''),
    [invited, setInvited] = useState(false)
  const [cover, setCover] = useState<{
    title: string
    theme: CoverTheme | null
    subject: string | null
    roster?: { className: string; allowGuests: boolean; shortCodes: boolean }
  } | null>(null)
  const [student, setStudent] = useState(false),
    [busy, setBusy] = useState(false)
  const [member, setMember] = useState<Student | null>(null),
    [inviteError, setInviteError] = useState('')
  const lookup = useCallback(
    (prefix: string, signal: AbortSignal, exactOnly = false) =>
      api<Student[]>('/join/lookup', { code: code.trim(), prefix, exactOnly }, undefined, signal),
    [code]
  )
  useEffect(() => {
    const j = new URLSearchParams(location.search).get('j')
    if (j) {
      setCode(j)
      setInvited(true)
    }
  }, [])
  useEffect(() => {
    setCover(null)
    setMember(null)
    setInviteError('')
    if (!code.trim()) return
    const controller = new AbortController()
    const timer = setTimeout(
      () => {
        void api<NonNullable<typeof cover>>(
          '/join/preview',
          { code: code.trim() },
          undefined,
          controller.signal
        )
          .then((info) => {
            if (!controller.signal.aborted) {
              setCover(info)
              setStudent(Boolean(info.roster))
            }
          })
          .catch((e) => {
            if (!controller.signal.aborted) setInviteError(message(e))
          })
      },
      invited ? 0 : 250
    )
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [code, invited])
  async function join(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy || !cover || (student ? !member : cover.roster?.allowGuests === false)) return
    setBusy(true)
    setError('')
    try {
      const { sid } = await api<{ sid: string }>('/join', {
        code: code.trim(),
        ...(student ? { mode: 'student', studentCode: member!.id } : {}),
      })
      const invite = new URL('/join/', location.origin)
      invite.searchParams.set('j', code.trim())
      sessionStorage.setItem('invite:' + sid, invite.href)
      location.replace('/guest/?s=' + encodeURIComponent(sid))
    } catch (e) {
      setError(message(e))
      setBusy(false)
    }
  }
  return (
    <main className="uf uf-entry uf-join auth-shell join-shell">
      <Card className="auth-card glass">
        <div className="uf-join-main auth-form">
          <Brand />
          <div className="uf-join-heading">
            <p className="uf-kicker">Tham gia phiên trình chiếu</p>
            <h1>Tham gia lớp</h1>
            <p>
              {cover?.title ||
                (invited
                  ? 'Đã nhận liên kết mời vào lớp.'
                  : 'Dùng mã phiên do giảng viên chia sẻ.')}
            </p>
          </div>
          {cover?.roster && <p>{cover.roster.className}</p>}
          <div
            className="uf-segment uf-join-roles modes join-types"
            role="group"
            aria-label="Hình thức tham gia"
          >
            <Button
              icon="book"
              aria-pressed={student}
              disabled={busy}
              onClick={() => {
                setStudent(true)
                setError('')
              }}
            >
              Sinh viên
            </Button>
            <Button
              icon="user"
              aria-pressed={!student}
              disabled={busy || cover?.roster?.allowGuests === false}
              onClick={() => {
                setStudent(false)
                setMember(null)
                setError('')
              }}
            >
              Guest
            </Button>
          </div>
          <form className="uf-join-form field-form" onSubmit={join}>
            {!invited && (
              <label>
                Mã phiên
                <Field
                  autoComplete="off"
                  required
                  value={code}
                  onChange={(e) => {
                    setCode(e.target.value)
                    setCover(null)
                    setMember(null)
                    setError('')
                  }}
                  placeholder="Nhập mã trong lời mời"
                />
              </label>
            )}
            {student ? (
              <StudentField
                key={code}
                lookup={cover?.roster ? lookup : undefined}
                onSelect={setMember}
                shortCodes={cover?.roster?.shortCodes}
                unavailable={
                  cover
                    ? 'Phiên này không gắn danh sách lớp.'
                    : 'Nhập mã phiên hợp lệ để tra danh sách lớp.'
                }
              />
            ) : (
              <label>
                Tên hiển thị
                <Field disabled placeholder="Guest ẩn danh" />
                <small>
                  {cover?.roster
                    ? 'Vào nhanh không gắn MSSV. Chọn thẻ Sinh viên nếu bạn có trong danh sách lớp.'
                    : 'Phiên hiện hỗ trợ Guest ẩn danh.'}
                </small>
              </label>
            )}
            {error && <p role="alert">{error}</p>}
            {inviteError && <p role="alert">{inviteError}</p>}
            <Button
              tone="primary"
              icon="arrow"
              type="submit"
              disabled={busy || !cover || (student ? !member : cover.roster?.allowGuests === false)}
            >
              {busy ? 'Đang vào lớp…' : 'Tham gia phòng'}
            </Button>
          </form>
        </div>
        <aside className="uf-join-art auth-art" aria-label="Bìa bài giảng">
          {cover?.theme === 'space' ? (
            <div className="visual-slide slide-art">
              <AstronomyArt />
              <div className="slide-text">
                <div className="slide-kicker">
                  <i />
                  {cover.subject?.toLocaleUpperCase('vi')}
                </div>
                <h2>{cover.title}</h2>
              </div>
            </div>
          ) : cover?.theme ? (
            <div className={'visual-slide slide-art sheet-slide theme-' + cover.theme}>
              <CoverArt theme={cover.theme} />
              <small className="sheet-topic">{cover.subject}</small>
              <h2 className="sheet-title">{cover.title}</h2>
            </div>
          ) : (
            <>
              <Icon name="slides" />
              <p>Slide trực tiếp sẽ hiển thị sau khi bạn tham gia.</p>
            </>
          )}
        </aside>
      </Card>
    </main>
  )
}
