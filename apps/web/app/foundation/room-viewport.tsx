'use client'
import { useLayoutEffect, useRef, type ReactNode } from 'react'
import './room-viewport.css'

/** Safari can pan the visual viewport as well as resize it when focusing a field. */
export default function RoomViewport({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const viewport = window.visualViewport
    if (!viewport) return
    const style = ref.current!.style
    let frame = 0
    function measure() {
      frame = 0
      // Let the browser magnify and pan the existing layout during pinch zoom.
      if (!viewport || Math.abs(viewport.scale - 1) > 0.01) return
      style.setProperty('--room-height', viewport.height + 'px')
      style.setProperty('--room-top', viewport.offsetTop + 'px')
      style.setProperty('--room-bottom', Math.max(0, innerHeight - viewport.offsetTop - viewport.height) + 'px')
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(measure)
    }
    measure()
    viewport.addEventListener('resize', schedule)
    viewport.addEventListener('scroll', schedule)
    window.addEventListener('resize', schedule)
    window.addEventListener('orientationchange', schedule)
    return () => {
      cancelAnimationFrame(frame)
      viewport.removeEventListener('resize', schedule)
      viewport.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      window.removeEventListener('orientationchange', schedule)
    }
  }, [])
  return <div className="room-viewport" ref={ref}>{children}</div>
}
