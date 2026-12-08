import { BadRequestException } from '@nestjs/common'
import { historicalMessageEmoji, messageEmojis, quickEmojis, type Interaction } from '@classroom/slides'
import { slideId, uuid } from './config'
const fields: Record<Interaction['kind'], string[]> = {
  post: ['text'],
  ask: ['text', 'slideId'],
  reply: ['id', 'text'],
  delete: ['id'],
  project: ['id'],
  unproject: [],
  pin: ['id', 'on'],
  lock: ['on'],
  mute: ['id', 'on'],
  react: ['id', 'emoji', 'on'],
  quick: ['slideId', 'emoji'],
}
export function parseInteraction(input: unknown) {
  const fail = (): never => {
    throw new BadRequestException('INVALID_DISCUSSION_COMMAND')
  }
  if (!input || typeof input !== 'object' || Array.isArray(input)) return fail()
  const body = input as Record<string, unknown>
  if (typeof body.kind !== 'string' || !Object.hasOwn(fields, body.kind)) return fail()
  const kind = body.kind as Interaction['kind'],
    keys = fields[kind]
  if (Object.keys(body).some((k) => k !== 'kind' && k !== 'requestId' && !keys.includes(k)))
    return fail()
  const command: Record<string, unknown> = { kind }
  for (const key of keys) {
    const value = body[key]
    if (key === 'id') command.id = uuid(value)
    if (key === 'slideId') command.slideId = slideId(value)
    if (key === 'text') {
      if (typeof value !== 'string') return fail()
      const text = value.trim().normalize('NFC')
      if (!text || text.length > 400 || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/u.test(text))
        return fail()
      command.text = text
    }
    if (key === 'on') {
      if (typeof value !== 'boolean') return fail()
      command.on = value
    }
    if (key === 'emoji') {
      const allowed: readonly string[] = kind === 'quick' ? quickEmojis : [...messageEmojis, historicalMessageEmoji]
      if (typeof value !== 'string' || !allowed.includes(value)) return fail()
      command.emoji = value
    }
  }
  return { requestId: uuid(body.requestId), command: command as Interaction }
}
