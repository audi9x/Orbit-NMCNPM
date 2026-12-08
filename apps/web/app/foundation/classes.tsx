'use client'
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import type {
  Classroom,
  ClassSummary,
  Decision,
  Fields,
  ImportPreview,
} from '../../../../shared/roster'
import { api, ApiError, message } from '../lib'
import { Button, Field, Overlay, State } from './ui'
import { Icon } from './icons'

function Heading({
  title,
  caption,
  inert,
  children,
}: {
  title: string
  caption: string
  inert?: boolean
  children?: ReactNode
}) {
  return (
    <div className="uf-library-head product-heading" inert={inert}>
      <div>
        <p className="uf-kicker section-cap">{caption}</p>
        <h1>{title}</h1>
      </div>
      <div className="uf-actions p-actions">{children}</div>
    </div>
  )
}
const labels = { name: 'Họ tên', group: 'Lớp', email: 'Email', note: 'Ghi chú' } as const
const verdict = { add: 'Thêm mới', skip: 'Bỏ qua', update: 'Cập nhật', error: 'Lỗi' }
function changes(row: Decision) {
  const keys = Object.keys(row.after) as (keyof Fields)[]
  if (row.kind === 'update')
    return keys
      .filter((k) => row.before?.[k] !== row.after[k])
      .map((k) => (
        <div key={k}>
          {labels[k]} · <del>{row.before?.[k] || '(trống)'}</del> →{' '}
          <strong>{row.after[k] || '(để trống)'}</strong>
        </div>
      ))
  return row.errors.length
    ? row.errors.join(' ')
    : keys
        .filter((k) => row.after[k])
        .map((k) => row.after[k])
        .join(' · ')
}
function ImportRoster({
  group,
  groups,
  onGroup,
  back,
  done,
}: {
  group: Classroom
  groups: ClassSummary[]
  onGroup: (id: string) => void
  back: () => void
  done: (summary: string) => Promise<void>
}) {
  const [file, setFile] = useState<File | null>(null),
    [preview, setPreview] = useState<ImportPreview | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('')
  function choose(next?: File) {
    setPreview(null)
    setError('')
    setFile(null)
    if (!next) return
    if (!/\.(xlsx|csv)$/i.test(next.name) || next.size > 2 * 1024 * 1024 || !next.size) {
      setError('Chọn tệp .xlsx hoặc .csv có dữ liệu, tối đa 2 MiB.')
      return
    }
    setFile(next)
  }
  async function inspect() {
    if (!file || busy) return
    setBusy(true)
    setError('')
    try {
      const format = file.name.split('.').pop()!.toLowerCase()
      const r = await fetch('/api/classes/' + group.id + '/imports?format=' + format, {
        method: 'POST',
        headers: { 'Content-Type': 'application/octet-stream' },
        body: file,
      })
      const data = await r.json().catch(() => ({}))
      if (!r.ok)
        throw new Error(
          r.status === 400
            ? data.message
            : r.status === 413
              ? 'Tệp vượt 2 MiB.'
              : message(new ApiError(r.status, ''))
        )
      setPreview(data)
    } catch (e) {
      setError(e instanceof Error ? e.message : message(e))
    } finally {
      setBusy(false)
    }
  }
  async function confirm() {
    if (!preview?.id || busy) return
    setBusy(true)
    setError('')
    try {
      const r = await fetch('/api/classes/' + group.id + '/imports/' + preview.id + '/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      })
      const data = await r.json().catch(() => ({}))
      if (r.status === 409) {
        setPreview(null)
        setError(
          Array.isArray(data.lines) && data.lines.length
            ? 'Danh sách đã thay đổi ở dòng ' +
                data.lines.join(', ') +
                '. Xem trước lại tệp để xác nhận các giá trị mới.'
            : message(new ApiError(409, data.code || data.message || ''))
        )
        return
      }
      if (!r.ok) throw new ApiError(r.status, data.code || data.message || '')
      await done(
        'Đã nhập danh sách · ' +
          data.counts.add +
          ' thêm mới · ' +
          data.counts.update +
          ' cập nhật · ' +
          data.counts.skip +
          ' bỏ qua.'
      )
    } catch (e) {
      setError(message(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <Heading title="Import danh sách lớp" caption="Lớp học / Import">
        <Button disabled={busy} onClick={back} icon="left">
          Quay lại
        </Button>
      </Heading>
      <div className="flow-wrap">
        <ol className="flow-stages">
          {['Chọn tệp', 'Xem trước và kiểm tra', 'Xác nhận'].map((step, i) => (
            <li
              key={step}
              className={i === (preview ? 1 : 0) ? 'now' : preview && i === 0 ? 'complete' : ''}
            >
              <b>{i + 1}</b>
              {step}
            </li>
          ))}
        </ol>
        <section className="flow-card">
          {!preview ? (
            <>
              <h2>Danh sách sinh viên</h2>
              <label className="p-label">
                Lớp nhận dữ liệu
                <select value={group.id} disabled={busy} onChange={(e) => onGroup(e.target.value)}>
                  {groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </label>
              <div
                className="drop-zone"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault()
                  if (!busy) choose(e.dataTransfer.files[0])
                }}
              >
                <div>
                  <Icon name="layers" />
                </div>
                <h3>{file?.name || 'Kéo và thả tệp vào đây'}</h3>
                <p>.xlsx hoặc .csv · Tối đa 2 MiB và 2.000 sinh viên</p>
                <label className="btn">
                  Chọn tệp
                  <input
                    type="file"
                    accept=".xlsx,.csv"
                    disabled={busy}
                    onChange={(e) => choose(e.target.files?.[0])}
                  />
                </label>
                <a className="uf-btn" href="/templates/Danh_sach_lop_mau.xlsx" download="Danh_sach_lop_mau.xlsx">Tải file mẫu (.xlsx)</a>
                <small>Thay dữ liệu mẫu bằng danh sách sinh viên thực tế rồi tải lên.</small>
              </div>
              <p>
                <b>Cột bắt buộc</b> · MSSV, Họ tên
                <br />
                <small>
                  Lớp, Email và Ghi chú là tùy chọn. Bỏ cột để giữ dữ liệu cũ. Ô trống trong cột đã
                  gửi sẽ xóa giá trị khi xác nhận.
                </small>
              </p>
            </>
          ) : (
            <>
              <div className="row-between">
                <h2>Xem trước danh sách</h2>
                <small>
                  {file?.name} · {group.name}
                </small>
              </div>
              <p>
                {Object.entries(preview.counts)
                  .map(([k, v]) => verdict[k as Decision['kind']] + ' ' + v)
                  .join(' · ')}
              </p>
              {preview.issues.map((x) => (
                <p key={x} className="error" role="alert">
                  {x}
                </p>
              ))}
              <div className="table-scroll import-rows">
                <table className="p-table">
                  <thead>
                    <tr>
                      {['Dòng', 'MSSV', 'Kết quả', 'Thông tin / Trước → Sau'].map((k) => (
                        <th key={k}>{k}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {preview.rows.map((r) => (
                      <tr key={r.line}>
                        <td>{r.line}</td>
                        <td>{r.code || '—'}</td>
                        <td>{verdict[r.kind]}</td>
                        <td className={r.errors.length ? 'error' : undefined}>{changes(r)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          <div className="p-actions">
            {preview ? (
              <>
                <Button
                  disabled={busy}
                  onClick={() => {
                    choose()
                  }}
                >
                  Chọn lại tệp
                </Button>
                <Button
                  tone="primary"
                  disabled={busy || !preview.id}
                  onClick={() => void confirm()}
                >
                  Xác nhận nhập
                </Button>
              </>
            ) : (
              <Button tone="primary" disabled={!file || busy} onClick={() => void inspect()}>
                Xem trước danh sách
              </Button>
            )}
          </div>
        </section>
      </div>
    </>
  )
}
export function ClassWorkspace() {
  const [groups, setGroups] = useState<ClassSummary[]>([]),
    [group, setGroup] = useState<Classroom | null>(null),
    [loading, setLoading] = useState(true),
    [error, setError] = useState('')
  const [importing, setImporting] = useState(false),
    [editing, setEditing] = useState<'' | 'new' | 'rename'>(''),
    [name, setName] = useState(''),
    [notice, setNotice] = useState(''),
    [saving, setSaving] = useState(false)
  async function list() {
    const items = await api<ClassSummary[]>('/classes')
    setGroups(items)
  }
  async function open(id: string, toImport = false) {
    setError('')
    setNotice('')
    setLoading(true)
    try {
      setGroup(await api<Classroom>('/classes/' + id))
      setImporting(toImport)
    } catch (e) {
      setError(message(e))
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => {
    void list()
      .catch((e) => setError(message(e)))
      .finally(() => setLoading(false))
  }, [])
  function dialog(kind: 'new' | 'rename') {
    setError('')
    setName(kind === 'rename' ? group!.name : '')
    setEditing(kind)
  }
  async function save() {
    if (!name.trim() || saving) return
    setSaving(true)
    setError('')
    setNotice('')
    try {
      const saved = await api<{ id: string }>(
        editing === 'new' ? '/classes' : '/classes/' + group!.id,
        { name }
      )
      setLoading(true)
      setEditing('')
      const [items, detail] = await Promise.all([
        api<ClassSummary[]>('/classes'),
        api<Classroom>('/classes/' + saved.id),
      ])
      setGroups(items)
      setGroup(detail)
      setImporting(false)
    } catch (e) {
      setError(message(e))
    } finally {
      setLoading(false)
      setSaving(false)
    }
  }
  if (loading) return <State title="Đang tải danh sách lớp" kind="loading" />
  if (group && importing)
    return (
      <ImportRoster
        key={group.id}
        group={group}
        groups={groups}
        onGroup={(id) => void open(id, true)}
        back={() => setImporting(false)}
        done={async (summary) => {
          await list()
          await open(group.id)
          setNotice(summary)
        }}
      />
    )
  return (
    <>
      {group ? (
        <>
          <Heading
            title={group.name}
            caption="Lớp học / Danh sách sinh viên"
            inert={Boolean(editing)}
          >
            <Button
              icon="left"
              onClick={() => {
                setGroup(null)
                setNotice('')
                setError('')
              }}
            >
              Lớp học
            </Button>
            <Button icon="notes" onClick={() => dialog('rename')}>
              Đổi tên
            </Button>
            <Button tone="primary" icon="layers" onClick={() => setImporting(true)}>
              Import Excel / CSV
            </Button>
          </Heading>
          {notice && <p role="status">{notice}</p>}
          <section className="report-block" inert={Boolean(editing)}>
            <h2>{group.members.length} sinh viên</h2>
            {group.members.length ? (
              <div className="table-scroll">
                <table className="p-table class-member-table">
                  <thead>
                    <tr>
                      {['MSSV', 'Họ tên', 'Lớp', 'Email', 'Ghi chú'].map((k) => (
                        <th key={k}>{k}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {group.members.map((m) => (
                      <tr key={m.id}>
                        <td>{m.code}</td>
                        <td>{m.name}</td>
                        <td>{m.group || '—'}</td>
                        <td>{m.email || '—'}</td>
                        <td>{m.note || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <State
                title="Lớp chưa có sinh viên"
                detail="Dùng Import Excel / CSV để bổ sung danh sách."
              />
            )}
          </section>
        </>
      ) : (
        <>
          <Heading
            title="Lớp học"
            caption="Quản lý giảng dạy"
            inert={Boolean(editing)}
          >
            <Button tone="primary" icon="plus" onClick={() => dialog('new')}>
              Tạo lớp
            </Button>
          </Heading>
          <div className="class-grid" inert={Boolean(editing)}>
            {groups.map((g, i) => (
              <article
                key={g.id}
                className="class-card"
                aria-labelledby={'class-title-' + g.id}
              >
                <div className={'class-symbol hue-' + (i % 3)}>
                  <Icon name="people" />
                </div>
                <h2 id={'class-title-' + g.id}>{g.name}</h2>
                <p>
                  {g.studentCount} sinh viên · {g.sessionCount} buổi học
                </p>
                <footer>
                  <Button
                    icon="people"
                    label={'Danh sách lớp · ' + g.name}
                    onClick={() => void open(g.id)}
                  >
                    Danh sách lớp
                  </Button>
                  <Button
                    icon="layers"
                    className="textbtn"
                    label={'Import Excel / CSV · ' + g.name}
                    onClick={() => void open(g.id, true)}
                  >
                    Import Excel / CSV
                  </Button>
                </footer>
              </article>
            ))}
          </div>
          {!groups.length && !error && (
            <State title="Chưa có lớp học" detail="Tạo lớp để nhập danh sách sinh viên." />
          )}
        </>
      )}
      {editing ? (
        <Overlay
          title={editing === 'new' ? 'Tạo lớp' : 'Đổi tên lớp'}
          onClose={() => {
            if (!saving) setEditing('')
          }}
        >
          <form
            className="p-form"
            onSubmit={(e) => {
              e.preventDefault()
              void save()
            }}
          >
            <label>
              Tên lớp
              <Field
                autoFocus
                required
                maxLength={120}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            {error && <p role="alert">{error}</p>}
            <Button tone="primary" type="submit" disabled={!name.trim() || saving}>
              Lưu lớp
            </Button>
          </form>
        </Overlay>
      ) : (
        error && <p role="alert">{error}</p>
      )}
    </>
  )
}
