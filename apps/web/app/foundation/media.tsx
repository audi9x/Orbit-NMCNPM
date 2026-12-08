'use client'
import { useEffect, useState } from 'react'
import type { Role } from '@classroom/slides'
export type MediaScope = { deck: string } | { sid: string; role: Role; token?: string }
export function mediaFor(scope: MediaScope, slideId: string) {
  return (asset: string, alt: string) => {
    const url =
      'deck' in scope
        ? '/api/presentations/' + encodeURIComponent(scope.deck) + '/media/' + asset
        : '/api/sessions/' +
          encodeURIComponent(scope.sid) +
          '/slides/' +
          encodeURIComponent(slideId) +
          '/media/' +
          asset +
          '?role=' +
          scope.role
    return 'role' in scope && scope.role === 'projector' ? (
      <GrantImage key={url} url={url} token={scope.token} alt={alt} />
    ) : (
      <img draggable={false} alt={alt} src={url} />
    )
  }
}
function GrantImage({ url, token, alt }: { url: string; token?: string; alt: string }) {
  const [src, setSrc] = useState('')
  useEffect(() => {
    if (!token) return
    const controller = new AbortController()
    let local = ''
    void fetch(url, {
      cache: 'no-store',
      headers: { Authorization: 'Bearer ' + token },
      signal: controller.signal,
    })
      .then(async (r) => {
        if (!r.ok) throw Error()
        return r.blob()
      })
      .then((b) => {
        if (!controller.signal.aborted) {
          local = URL.createObjectURL(b)
          setSrc(local)
        }
      })
      .catch(() => {})
    return () => {
      controller.abort()
      if (local) URL.revokeObjectURL(local)
    }
  }, [url, token])
  return <img draggable={false} src={src || undefined} alt={alt} />
}
