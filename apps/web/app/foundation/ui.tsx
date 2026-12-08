'use client'
import {
  Component,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
} from 'react'
import { SlideRenderer, type SlidePublic } from '@classroom/slides'
import { Icon, type IconName } from './icons'
import { QR } from '../lib'
import { mediaFor, type MediaScope } from './media'

export function Brand() {
  return (
    <span className="uf-brand brand">
      <span className="uf-mark mark">
        <Icon name="room" />
      </span>
      Orbit
    </span>
  )
}
type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  icon?: IconName
  tone?: 'primary' | 'quiet' | 'danger'
  label?: string
}
export function Button({
  icon,
  tone,
  children,
  label,
  className = '',
  ...props
}: ButtonProps) {
  return (
    <button
      type="button"
      className={[
        'uf-btn',
        !children ? 'iconbtn' : 'btn',
        tone === 'primary' && 'primary',
        tone && 'uf-' + tone,
        !children && 'uf-icon-btn',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      aria-label={label}
      title={label}
      {...props}
    >
      {icon && <Icon name={icon} />}
      {children}
    </button>
  )
}
export function Field(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={'uf-field ' + (props.className || '')} />
}
export function Card({
  children,
  className = '',
}: {
  children: ReactNode
  className?: string
}) {
  return <section className={'uf-card ' + className}>{children}</section>
}
export function DataTable({
  headings,
  children,
}: {
  headings: string[]
  children: ReactNode
}) {
  return (
    <div className="uf-table-wrap">
      <table className="uf-table">
        <thead>
          <tr>
            {headings.map((x) => (
              <th key={x} scope="col">
                {x}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  )
}
export function Nav({
  label,
  children,
  className = '',
}: {
  label: string
  children: ReactNode
  className?: string
}) {
  return (
    <nav aria-label={label} className={'uf-nav ' + className}>
      {children}
    </nav>
  )
}
export function State({
  title,
  detail,
  kind = 'empty',
  children,
}: {
  title: string
  detail?: string
  kind?: 'loading' | 'error' | 'empty'
  children?: ReactNode
}) {
  return (
    <div
      className={'uf-state uf-state-' + kind}
      role={kind === 'error' ? 'alert' : 'status'}
    >
      <Icon
        name={
          kind === 'loading' ? 'clock' : kind === 'error' ? 'signal' : 'layers'
        }
      />
      <h2>{title}</h2>
      {detail && <p>{detail}</p>}
      {children}
    </div>
  )
}
export function Status({ text }: { text: string }) {
  return (
    <span
      className={'uf-status' + (text === 'Trực tiếp' ? ' is-live' : '')}
      role="status"
    >
      {text}
    </span>
  )
}
class StageBoundary extends Component<
  { resetKey?: string; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidUpdate(prevProps: { resetKey?: string }) {
    if (this.state.failed && prevProps.resetKey !== this.props.resetKey)
      this.setState({ failed: false })
  }
  render() {
    if (this.state.failed)
      return <State kind="error" title="Không hiển thị được slide này" />
    return this.props.children
  }
}
export function Stage({
  className = '',
  decorative = false,
  slide,
  label,
  children,
  media,
  overlay,
}: {
  className?: string
  decorative?: boolean
  slide?: SlidePublic | null
  label: string
  children?: ReactNode
  media?: MediaScope
  overlay?: ReactNode
}) {
  return (
    <section aria-label={decorative ? undefined : label} aria-hidden={decorative || undefined} className={'uf-stage ' + className}>
      {slide ? (
        <StageBoundary resetKey={slide.slideId}>
          <SlideRenderer
            slide={slide}
            tools={media ? { image: mediaFor(media, slide.slideId) } : undefined}
          />
        </StageBoundary>
      ) : (
        children
      )}
      {overlay}
    </section>
  )
}
export function RoomState({
  title,
  detail,
  kind = 'loading',
  children,
}: {
  title: string
  detail?: string
  kind?: 'loading' | 'empty' | 'error'
  children?: ReactNode
}) {
  return (
    <main className="uf uf-entry">
      <Card>
        <Brand />
        <State title={title} detail={detail} kind={kind}>
          {children}
        </State>
      </Card>
    </main>
  )
}

export function Overlay({
  title,
  onClose,
  children,
  kind = 'dialog',
}: {
  title: string
  onClose: () => void
  children: ReactNode
  kind?: 'dialog' | 'settings' | 'preview' | 'slide-preview' | 'report'
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  useLayoutEffect(() => {
    const el = ref.current!
    const opener =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null
    const position = () => {
      if (kind !== 'settings' || !opener) return
      const box = opener.getBoundingClientRect()
      el.style.setProperty(
        '--anchor-right',
        Math.max(12, innerWidth - box.right) + 'px'
      )
      el.style.setProperty(
        '--anchor-bottom',
        Math.max(12, innerHeight - box.top + 8) + 'px'
      )
    }
    position()
    el.showModal()
    window.addEventListener('resize', position)
    return () => {
      window.removeEventListener('resize', position)
      el.close()
      opener?.focus({ preventScroll: true })
    }
  }, [kind])
  return (
    <dialog
      ref={ref}
      className={
        'uf-overlay uf-overlay-' +
        kind +
        (kind === 'settings' ? ' settings-card' : ' product-dialog')
      }
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => {
        if (e.detail > 0 && e.target === e.currentTarget) {
          const box = e.currentTarget.getBoundingClientRect()
          if (
            e.clientX < box.left ||
            e.clientX > box.right ||
            e.clientY < box.top ||
            e.clientY > box.bottom
          )
            onClose()
        }
      }}
    >
      <div className="uf-overlay-head">
        <h2 id={id}>{title}</h2>
        <Button icon="close" tone="quiet" label="Đóng" onClick={onClose} />
      </div>
      {children}
    </dialog>
  )
}
export function loopbackHostname(url?: string): string | null {
  if (!url) return null
  try {
    const host = new URL(url).hostname.toLowerCase()
    if (host === '127.0.0.1' || host === 'localhost' || host === '::1' || host === '[::1]')
      return host
  } catch {
    /* Ignore invalid URLs. */
  }
  return null
}
export function Invite({
  url,
  compact = false,
  showLanHint = false,
}: {
  url: string
  compact?: boolean
  showLanHint?: boolean
}) {
  const [feedback, setFeedback] = useState('')
  const loopback = showLanHint ? loopbackHostname(url) : null
  return (
    <div className="uf-invite">
      {!compact && <QR url={url} />}
      <div>
        {!compact && (
          <a href={url} target="_blank" rel="noopener noreferrer">
            Link tham gia ↗
          </a>
        )}
        <Button
          icon="copy"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(url)
              setFeedback('Đã sao chép link')
            } catch {
              setFeedback('Bạn có thể sao chép địa chỉ từ Link tham gia.')
            }
          }}
        >
          Sao chép link
        </Button>
        {feedback && <small role="status">{feedback}</small>}
        {loopback && (
          <small className="host-lan-warning">
            Lưu ý LAN: Mã QR đang trỏ địa chỉ cục bộ ({loopback}) — điện thoại ngoài cần cấu hình CLASS_ORIGIN theo IP Wi-Fi cùng mạng.
          </small>
        )}
      </div>
    </div>
  )
}
