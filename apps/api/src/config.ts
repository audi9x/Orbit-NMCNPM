import { BadRequestException, ForbiddenException } from '@nestjs/common'
import { createHash, randomBytes } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'

export function cancellation(res: ServerResponse) {
  const controller = new AbortController()
  res.once('close', () => {
    if (!res.writableEnded) controller.abort()
  })
  return controller.signal
}

function origin(name: string): URL {
  const url = new URL(process.env[name] || '')
  if (!['http:', 'https:'].includes(url.protocol) || url.href !== url.origin + '/')
    throw Error('Expected origin in ' + name)
  return url
}
export const teacherOrigin = origin('TEACHER_ORIGIN')
export const classOrigin = origin('CLASS_ORIGIN')
if (teacherOrigin.hostname === classOrigin.hostname)
  throw Error('The two origins must use different hostnames')
export function access(req: IncomingMessage, surface: 'teacher' | 'class', write = false) {
  const target = surface === 'teacher' ? teacherOrigin : classOrigin
  if (req.headers.host?.toLowerCase() !== target.host.toLowerCase())
    throw new ForbiddenException('WRONG_HOST')
  const from = req.headers.origin
  if ((write || from !== undefined) && from !== target.origin)
    throw new ForbiddenException('WRONG_ORIGIN')
}
export function cookie(req: IncomingMessage, key: string): string {
  const prefix = key + '='
  for (const part of (req.headers.cookie || '').split(';')) {
    const item = part.trim()
    if (item.startsWith(prefix)) {
      const value = item.slice(prefix.length)
      if (value) return value
    }
  }
  return ''
}
export const token = () => randomBytes(32).toString('base64url')
export const hash = (value: string) => createHash('sha256').update(value).digest('hex')
export function uuid(value: unknown): string {
  if (
    typeof value !== 'string' ||
    !/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(value)
  )
    throw new BadRequestException('INVALID_ID')
  return value
}
export function slideId(value: unknown): string {
  if (typeof value !== 'string' || !/^[\w-]{1,80}$/.test(value))
    throw new BadRequestException('INVALID_SLIDE')
  return value
}
export function bearer(req: IncomingMessage) {
  return req.headers.authorization?.match(/^Bearer ([A-Za-z0-9_-]{43})$/)?.[1] || ''
}
