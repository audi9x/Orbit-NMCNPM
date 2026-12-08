'use client'
import { useEffect, useState } from 'react'
import type { ClassSummary, StartClass } from '../../../../shared/roster'
import { api, message } from '../lib'
import { Button, Overlay } from './ui'
export function SessionLaunch({
  title,
  version,
  onClose,
  onStart,
}: {
  title: string
  version?: number | null
  onClose: () => void
  onStart: (selection: StartClass) => void
}) {
  const [groups, setGroups] = useState<ClassSummary[] | null>(null),
    [classId, setClassId] = useState(''),
    [allow, setAllow] = useState(true),
    [error, setError] = useState(''),
    [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const cancel = new AbortController()
    setError('')
    void api<ClassSummary[]>('/classes', undefined, undefined, cancel.signal)
      .then(setGroups)
      .catch((e) => {
        if (!cancel.signal.aborted) setError(message(e))
      })
    return () => cancel.abort()
  }, [attempt])
  return (
    <Overlay title="Trình chiếu bài giảng" onClose={onClose}>
      <p>
        {title}{version ? ' · Phiên bản đã lưu ' + version : ''}
      </p>
      <form
        className="p-form"
        onSubmit={(e) => {
          e.preventDefault()
          if (groups) onStart({ classId: classId || null, allowGuests: classId ? allow : true })
        }}
      >
        <label>
          Gắn lớp
          <select
            name="group"
            disabled={!groups}
            value={classId}
            onChange={(e) => {
              setClassId(e.target.value)
              if (!e.target.value) setAllow(true)
            }}
          >
            <option value="">Phòng mở</option>
            {groups?.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        </label>
        <label className="check-line">
          <input
            type="checkbox"
            checked={allow}
            disabled={!classId}
            onChange={(e) => setAllow(e.target.checked)}
          />{' '}
          Cho phép Guest không có MSSV
        </label>
        {error && (
          <p role="alert">
            {error} <Button onClick={() => setAttempt(attempt + 1)}>Thử lại</Button>
          </p>
        )}
        <Button tone="primary" type="submit" disabled={!groups}>
          Trình chiếu
        </Button>
      </form>
    </Overlay>
  )
}
