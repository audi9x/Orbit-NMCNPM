'use client'
import { useEffect,useState, useRef } from 'react'
import {
  Button,
  Card,
  DataTable,
  Nav,
  Overlay,
  Stage,
  State,
} from './ui'
import { CoverArt, type CoverTheme, type SlidePublic } from '@classroom/slides'
import { api, message } from '../lib'
import { Icon, type IconName } from './icons'
import { ClassWorkspace } from './classes'
import { SessionLaunch } from './session-launch'
import {ReportWorkspace} from '../quiz/report'
import {Library} from '../quiz/library'
import {IntakeDialog} from '../intake/dialog'
import type { StartClass } from '../../../../shared/roster'

export type Deck = {
  id: string
  title: string
  subject: string | null
  theme: CoverTheme | null
  designCover?: SlidePublic
  status: 'Sealed' | 'Working' | null
  slideCount: number
  canPresent: boolean
  sealedRid?: string | null
  sealedVersion?: number | null
  updatedAt: string | null
}
const sections: { name: string; icon: IconName }[] = [
  { name: 'Bài giảng', icon: 'book' },
  { name: 'Lớp học', icon: 'people' },
  { name: 'Kết quả', icon: 'chart' },
  { name: 'Lịch sử', icon: 'clock' },
]
export function Dashboard({
  decks,
  busy,
  error,
  notice,
  onLogout,
  onStart,
  onDeleted,
}: {
  decks: Deck[]
  busy: boolean
  error: string
  notice?: string
  onLogout: () => void
  onStart: (deck: Deck, selection: StartClass) => void
  onDeleted: (id:string)=>void
}) {
  const [intake, setIntake] = useState<'' | 'ai' | 'source' | 'pptx'>('')
  const [section, setSection] = useState('Bài giảng')
  const [reportSid, setReportSid] = useState(''),
    [quizRid, setQuizRid] = useState('')
  useEffect(() => {
    function syncFromUrl() {
      const params = new URLSearchParams(location.search),
        dest = params.get('section')
      if (dest === 'results' || dest === 'history') {
        setReportSid(params.get('session') || '')
        setSection(dest === 'results' ? 'Kết quả' : 'Lịch sử')
      } else if (dest === 'classes') {
        setReportSid('')
        setSection('Lớp học')
      } else {
        setReportSid('')
        setSection('Bài giảng')
      }
    }
    syncFromUrl()
    window.addEventListener('popstate', syncFromUrl)
    return () => window.removeEventListener('popstate', syncFromUrl)
  }, [])
  function navigate(name: string, session = '') {
    setSection(name)
    setReportSid(session)
    const params = new URLSearchParams()
    if (name === 'Lớp học') {
      params.set('section', 'classes')
    } else if (name === 'Kết quả' || name === 'Lịch sử') {
      params.set('section', name === 'Kết quả' ? 'results' : 'history')
      if (session) params.set('session', session)
    }
    const nextUrl = params.size ? '/?' + params.toString() : '/'
    if (location.pathname + location.search !== nextUrl) {
      history.pushState(null, '', nextUrl)
    }
  }
  const [launch, setLaunch] = useState<Deck | null>(null)
  const [search, setSearch] = useState('')
  const [table, setTable] = useState(false)
  const [sort, setSort] = useState('recent')
  const [details, setDetails] = useState<Deck | null>(null)
  const [removing,setRemoving]=useState<Deck|null>(null)
  const [deleting,setDeleting]=useState(false),deleteLock=useRef(false)
  const [deleteError,setDeleteError]=useState(''),[deletedNotice,setDeletedNotice]=useState('')
  async function confirmRemoval(){
    if(!removing||deleteLock.current)return
    deleteLock.current=true;setDeleting(true);setDeleteError('')
    try{
      await api('/presentations/'+encodeURIComponent(removing.id),undefined,undefined,undefined,'DELETE')
      onDeleted(removing.id);setDeletedNotice('Đã xóa bài giảng “'+removing.title+'”.');setRemoving(null)
    }catch(e){setDeleteError(message(e))}
    finally{deleteLock.current=false;setDeleting(false)}
  }
  const more=(d:Deck)=><button type="button" className="more" aria-label={'Chi tiết '+d.title} onClick={()=>setDetails(d)}>•••</button>
  const [preview, setPreview] = useState<Deck | null>(null),
    [slides, setSlides] = useState<SlidePublic[]>([]),
    [index, setIndex] = useState(0),
    [problem, setProblem] = useState('')
  const previewRequest = useRef(0)
  const creationRequest = useRef('')
  const [creating, setCreating] = useState(false),
    [name, setName] = useState(''),
    [creatingBusy, setCreatingBusy] = useState(false),
    [createError, setCreateError] = useState('')
  const edit = (id: string) =>
    location.assign('/editor/?deck=' + encodeURIComponent(id))
  async function create() {
    if (!name.trim() || creatingBusy) return
    setCreatingBusy(true)
    setCreateError('')
    try {
      const result = await api<{ id: string }>('/presentations', {
        title: name.trim(),
        requestId: creationRequest.current,
      })
      edit(result.id)
    } catch (e) {
      setCreateError(message(e))
      setCreatingBusy(false)
    }
  }
  async function peek(deck: Deck) {
    const seq = ++previewRequest.current
    setPreview(deck)
    setIndex(0)
    setSlides([])
    setProblem('')
    try {
      const list = await api<SlidePublic[]>(
        '/presentations/' + encodeURIComponent(deck.id) + '/preview'
      )
      if (seq === previewRequest.current) setSlides(list)
    } catch (e) {
      if (seq === previewRequest.current) setProblem(message(e))
    }
  }
  const shown = decks.filter((d) =>
    d.title
      .toLocaleLowerCase('vi')
      .includes(search.trim().toLocaleLowerCase('vi'))
  )
  if (sort === 'name')
    shown.sort((a, b) => a.title.localeCompare(b.title, 'vi'))
  function saveStatus(deck: Deck) {
    if (deck.status === 'Sealed') return 'Đã lưu'
    return deck.canPresent ? 'Có thay đổi chưa lưu' : 'Chưa lưu'
  }
  const open = (d: Deck) => (
    <Button
      className="textbtn"
      icon="slides"
      disabled={busy || !d.canPresent}
      title={
        d.canPresent
          ? 'Trình chiếu phiên bản đã lưu gần nhất'
          : 'Vui lòng lưu bài giảng trước khi trình chiếu'
      }
      onClick={() => setLaunch(d)}
    >
      Trình chiếu
    </Button>
  )
  function actions(d: Deck) {
    return <>
      <Button className="textbtn" icon="notes" onClick={() => edit(d.id)}>
        Chỉnh sửa
      </Button>
      <Button className="textbtn" icon="eye" disabled={!d.slideCount} onClick={() => void peek(d)}>Xem trước</Button>
      {open(d)}
    </>
  }
  return (
    <div className="uf uf-dashboard teacher-shell">
      <aside className="uf-sidebar teacher-nav">
        <span className="uf-brand brand" title="Orbit">
          <span className="uf-mark mark">
            <Icon name="room" />
          </span>
          <span className="uf-brand-text">Orbit</span>
        </span>
        <small className="uf-side-label">Không gian giảng viên</small>
        <Nav label="Studio giảng dạy">
          {sections.map((s) => (
            <Button
              key={s.name}
              icon={s.icon}
              label={s.name}
              aria-current={s.name === section ? 'page' : undefined}
              onClick={() => navigate(s.name)}
            >
              <span className="uf-nav-label">{s.name}</span>
            </Button>
          ))}
        </Nav>
        <div className="uf-profile teacher-profile">
          <span className="uf-profile-name" title="Giảng viên">
            <Icon name="user" /> <span className="uf-nav-label">Giảng viên</span>
          </span>
          <Button icon="exit" label="Đăng xuất" disabled={busy} onClick={onLogout} />
        </div>
      </aside>
      <main className="uf-library teacher-main">
        {section !== 'Lớp học' && <div className="uf-library-head product-heading">
          <div>
            <h1>{section === 'Bài giảng' ? 'Bài giảng của tôi' : section}</h1>
          </div>
          {section === 'Bài giảng' && (
            <div className="uf-pending-tools">
              <div className="uf-actions p-actions">
                <Button icon="layers" onClick={() => setIntake('pptx')}>
                  Import PowerPoint
                </Button>
                <Button icon="notes" onClick={() => setIntake('source')}>
                  Dán nội dung có sẵn
                </Button>
                <Button icon="spark" onClick={() => setIntake('ai')}>
                  Tạo bằng AI
                </Button>
                <Button
                  onClick={() => {
                    creationRequest.current = crypto.randomUUID()
                    setCreating(true)
                    setName('')
                    setCreateError('')
                  }}
                  tone="primary"
                  icon="plus"
                >
                  Tạo bài giảng
                </Button>
              </div>
            </div>
          )}
        </div>}
        {notice && <p role="status">{notice}</p>}
        {section==='Bài giảng'&&deletedNotice&&<p role="status">{deletedNotice}</p>}
        {error && <p role="alert">{error}</p>}
        {section === 'Lớp học' ? <ClassWorkspace/> : section !== 'Bài giảng' ? (
          <ReportWorkspace key={section+reportSid} history={section==='Lịch sử'} initialSid={reportSid} openResults={id=>navigate('Kết quả',id)}/>
        ) : (
          <>
            <div className="uf-library-tools library-tools">
              <strong>{decks.length} bài giảng</strong>
              <div className="library-filters">
                <label className="search-box">
                  <Icon name="search" />
                  <input
                    type="search"
                    aria-label="Tìm bài giảng"
                    placeholder="Tìm bài giảng"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </label>
                <select
                  className="uf-order"
                  aria-label="Sắp xếp"
                  value={sort}
                  onChange={(e) => setSort(e.target.value)}
                >
                  <option value="recent">Mới cập nhật</option>
                  <option value="name">Theo tên</option>
                </select>
                <div className="uf-segment">
                  <Button
                    icon="grid"
                    label="Dạng thẻ"
                    aria-pressed={!table}
                    onClick={() => setTable(false)}
                  />
                  <Button
                    icon="sort"
                    label="Dạng bảng"
                    aria-pressed={table}
                    onClick={() => setTable(true)}
                  />
                </div>
              </div>
            </div>
            {!shown.length ? (
              <Card>
                <State
                  title={
                    decks.length
                      ? 'Không tìm thấy bài giảng'
                      : 'Chưa có bài giảng'
                  }
                >
                  {search && (
                    <Button onClick={() => setSearch('')}>Xóa tìm kiếm</Button>
                  )}
                </State>
              </Card>
            ) : table ? (
              <Card>
                <DataTable headings={['Tên bài giảng', 'Thao tác']}>
                  {shown.map((d) => (
                    <tr key={d.id}>
                      <th scope="row"><span className="deck-list-title" title={d.title}>{d.title.normalize('NFC')}</span></th>
                      <td><div className="deck-actions">{actions(d)}{more(d)}</div></td>
                    </tr>
                  ))}
                </DataTable>
              </Card>
            ) : (
              <div className="uf-deck-grid deck-grid">
                {shown.map((d) => (
                  <Card key={d.id} className="uf-deck deck-card">
                    {d.designCover ? <Stage decorative className="uf-design-cover" label={'Bìa · ' + d.title}
                      slide={d.designCover} media={{deck:d.id}} /> : (<div
                      className={
                        'uf-cover deck-cover' +
                        (d.theme ? ' theme-' + d.theme : '')
                      }
                      aria-hidden="true"
                    >
                      {d.theme && <CoverArt theme={d.theme} />}
                      <small>{d.subject}</small>
                      <strong>{d.title.normalize('NFC')}</strong>
                    </div>)}
                    <div className="uf-deck-body deck-info">
                      <div className="row-between">
                        {d.status && (
                          <span className={'p-badge ' + d.status.toLowerCase()}>
                            <i />
                            {saveStatus(d)}
                          </span>
                        )}
                        {more(d)}
                      </div>
                      <h2 title={d.title}>{d.title.normalize('NFC')}</h2>
                      <p>
                        {d.slideCount} slide
                        {d.updatedAt && (
                          <>
                            {' '}
                            ·{' '}
                            {new Intl.DateTimeFormat('vi-VN', {
                              dateStyle: 'short',
                            }).format(new Date(d.updatedAt))}
                          </>
                        )}
                      </p>
                      <footer className="card-foot">
                        {actions(d)}
                      </footer>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </>
        )}
      </main>
      <div className="uf-host-small desktop-notice">
        <div>
          <Icon name="slides" />
          <h1>Mở trên máy tính</h1>
          <p>Không gian giảng viên cần màn hình Desktop hoặc Laptop.</p>
          <Button icon="exit" disabled={busy} onClick={onLogout}>Đăng xuất</Button>
          {error && <p role="alert">{error}</p>}
        </div>
      </div>
      {launch && (
        <SessionLaunch title={launch.title} version={launch.sealedVersion}
          onClose={() => setLaunch(null)}
          onStart={(selection) => {
            setLaunch(null)
            onStart(launch, selection)
          }}
        />
      )}
      {intake&&<IntakeDialog initial={intake} onClose={()=>setIntake('')} onCommitted={id=>edit(id)}/>}
      {quizRid&&<Library rid={quizRid} onClose={()=>setQuizRid('')}/>}
      {details && (
        <Overlay title={details.title} onClose={() => setDetails(null)}>
          <p>
            {[details.subject, saveStatus(details), details.slideCount + ' slide']
              .filter(Boolean)
              .join(' · ')}
          </p>
          <Button icon="notes" onClick={() => edit(details.id)}>
            Chỉnh sửa
          </Button>
          {details.sealedRid&&<Button icon="quiz" onClick={()=>{setQuizRid(details.sealedRid!);setDetails(null)}}>Quản lý Quiz</Button>}
          <Button tone="danger" icon="trash" onClick={()=>{setDeleteError('');setRemoving(details);setDetails(null)}}>Xóa</Button>
          <Button
            disabled
            icon="copy"
            title="Nhân bản toàn bộ bài giảng chưa khả dụng"
          >
            Nhân bản bài giảng
          </Button>
        </Overlay>
      )}
      {creating && (
        <Overlay
          title="Tạo bài giảng"
          onClose={() => {
            if (!creatingBusy) setCreating(false)
          }}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault()
              void create()
            }}
          >
            <label>
              Tên bài giảng
              <input
                autoFocus
                required
                maxLength={120}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            {createError && <p role="alert">{createError}</p>}
            <button
              className="btn primary"
              type="submit"
              disabled={creatingBusy || !name.trim()}
            >
              Tạo bài
            </button>
          </form>
        </Overlay>
      )}
      {removing&&<Overlay title="Xóa bài giảng?" onClose={()=>{if(!deleteLock.current)setRemoving(null)}}>
        <p>Bạn có chắc chắn muốn xóa bài giảng “{removing.title}”? Hành động này không thể hoàn tác.</p>
        {deleteError&&<p role="alert">{deleteError}</p>}
        <div className="uf-dialog-actions"><Button disabled={deleting} onClick={()=>setRemoving(null)}>Hủy</Button>
          <Button tone="danger" icon="trash" disabled={deleting} onClick={()=>void confirmRemoval()}>{deleting?'Đang xóa…':'Xóa'}</Button></div>
      </Overlay>}
      {preview && (
        <Overlay
          kind="preview"
          title={preview.title}
          onClose={() => {
            ++previewRequest.current
            setPreview(null)
          }}
        >
          <Stage
            label="Xem trước bài giảng"
            slide={slides[index]}
            media={{ deck: preview.id }}
          >
            <State
              title={problem || 'Đang tải bài giảng'}
              kind={problem ? 'error' : 'loading'}
            />
          </Stage>
          <div className="uf-preview-nav">
            <Button
              label="Slide trước"
              icon="left"
              disabled={!index}
              onClick={() => setIndex(index - 1)}
            />
            <span>
              {slides.length ? index + 1 : 0} / {slides.length}
            </span>
            <Button
              label="Slide tiếp"
              icon="right"
              disabled={index + 1 >= slides.length}
              onClick={() => setIndex(index + 1)}
            />
          </div>
        </Overlay>
      )}
    </div>
  )
}
