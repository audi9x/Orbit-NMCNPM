'use client'
import { useEffect, useState } from 'react'
import { Stage, RoomState, Status } from '../foundation/ui'
import { api, message, QR, useView } from '../lib'
import type {QuizScene} from '@classroom/slides'
import {Chart,Leaders} from '../quiz/report'
export default function Screen() {
  const [grant, setGrant] = useState<{ sid: string; token: string } | null>(
      null
    ),
    [problem, setProblem] = useState('')
  const { v, status, end, discussionEpoch, quizEpoch } = useView(
    grant?.sid || '',
    'projector',
    grant?.token
  )
  const [scene, setScene] = useState<QuizScene>({ kind: 'slide' })
  const activeSid = grant && v && v.sid === grant.sid && !end ? grant.sid : ''
  useEffect(() => {
    setScene({ kind: 'slide' })
  }, [grant?.sid, end])
  useEffect(() => {
    if (!activeSid || !grant) return
    const abort = new AbortController()
    let retryTimer: ReturnType<typeof setTimeout> | undefined
    let attempts = 0
    function loadScene() {
      void api<QuizScene>(
        '/quiz/sessions/' + activeSid + '/scene',
        undefined,
        grant!.token,
        abort.signal
      )
        .then((data) => {
          if (!abort.signal.aborted) setScene(data)
        })
        .catch((e) => {
          if (abort.signal.aborted) return
          if (e && typeof e === 'object' && 'status' in e && [401, 403, 404, 410].includes(Number(e.status)))
            return
          if (attempts < 3) {
            attempts++
            retryTimer = setTimeout(loadScene, 1500)
          }
        })
    }
    loadScene()
    return () => {
      clearTimeout(retryTimer)
      abort.abort()
    }
  }, [activeSid, grant?.token, v?.rev, discussionEpoch, quizEpoch])
  useEffect(() => {
    const ticket = new URLSearchParams(location.hash.slice(1)).get('ticket')
    if (ticket) {
      history.replaceState(null, '', location.pathname)
      sessionStorage.removeItem('screen')
      void api<{ sid: string; token: string }>('/projector/exchange', {
        ticket,
      })
        .then((g) => {
          sessionStorage.setItem('screen', JSON.stringify(g))
          setGrant(g)
        })
        .catch((e) => setProblem(message(e)))
    } else {
      try {
        const raw = sessionStorage.getItem('screen')
        if (raw) setGrant(JSON.parse(raw))
        else setProblem('Mở màn chiếu từ cửa sổ Presenter.')
      } catch {
        setProblem('Vé màn chiếu không hợp lệ.')
      }
    }
  }, [])
  if (!v)
    return (
      <RoomState
        title={problem || status}
        kind={problem ? 'error' : end ? 'empty' : 'loading'}
      />
    )
  if (scene.kind === 'qr' && scene.joinUrl)
    return (
      <div className="uf">
        <main className="projection-invite">
          <section>
            <p>{v.presentationTitle}</p>
            <h1>Tham gia lớp</h1>
            <p>Quét mã bằng camera trên điện thoại.</p>
          </section>
          <QR url={scene.joinUrl} />
          {status !== 'Trực tiếp' && (
            <div className="uf-projector-status">
              <Status text={status} />
            </div>
          )}
        </main>
      </div>
    )
  const content=scene.kind==='question'?<><small>Câu hỏi ẩn danh</small><h2>{scene.text}</h2></>:
    scene.kind==='chart'?<Chart title={scene.title!} options={scene.options!} counts={scene.counts!} total={scene.total!}/>:
    scene.kind==='top'?<><small>{scene.title}</small><h2>Bảng xếp hạng</h2><Leaders rows={scene.leaders||[]}/></>:
    scene.kind==='answer'?<><small>Đáp án</small><h2>{scene.title}</h2><p>{scene.text}</p><p>{scene.explanation}</p></>:
    scene.kind==='prompt'?<><small>Câu hỏi Quiz</small><h2>{scene.title}</h2><div className="options">{scene.options?.map((v,i)=><p key={i}><b>{'ABCD'[i]}</b> {v}</p>)}</div></>:
    scene.kind==='invite'?<><small>Quiz đang mở</small><h2>{scene.title}</h2><p>Tham gia trên thiết bị của bạn.</p></>:null
  return (
    <div className="uf">
      <main
        className={
          'uf-projector projector' + (v.qrVisible ? '' : ' no-invitation')
        }
      >
        <Stage
          className="project-paper"
          label="Màn chiếu công khai"
          media={{ sid: v.sid, role: 'projector', token: grant?.token }}
          slide={v.slide}
          overlay={content&&<div className="projection-layer"><section className="project-overlay">{content}</section></div>}
        />
        {v.qrVisible && v.joinUrl && (
          <footer>
            <strong>Đang trình chiếu</strong>
            <div className="uf-projector-qr">
              <span>Quét để vào lớp</span>
              <QR url={v.joinUrl} />
            </div>
          </footer>
        )}
        {status !== 'Trực tiếp' && (
          <div className="uf-projector-status">
            <Status text={status} />
          </div>
        )}
      </main>
    </div>
  )
}
