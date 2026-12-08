export const quickEmojis = ['👍', '❤️', '😂', '😮', '👏'] as const
export type QuickEmoji = (typeof quickEmojis)[number]
export const quickReactionMeta: Record<
  QuickEmoji,
  { short: string; aria: string; tone: 'understand' | 'confused' | 'neutral' }
> = {
  '👍': { short: 'Em hiểu', aria: 'Gửi biểu cảm: Em hiểu bài (👍)', tone: 'understand' },
  '❤️': { short: 'Thú vị', aria: 'Gửi biểu cảm: Thú vị (❤️)', tone: 'neutral' },
  '😂': { short: 'Vui', aria: 'Gửi biểu cảm: Vui (😂)', tone: 'neutral' },
  '😮': {
    short: 'Chưa rõ',
    aria: 'Gửi biểu cảm: Em chưa rõ, cần giải thích thêm (😮)',
    tone: 'confused',
  },
  '👏': { short: 'Hay', aria: 'Gửi biểu cảm: Hay (👏)', tone: 'neutral' },
}
export const messageEmojis = quickEmojis
// Stored reactions and older clients also use the original lightbulb.
export const historicalMessageEmoji = '💡'
export type ChatRole = 'presenter' | 'guest'
export type Interaction =
  | { kind: 'post'; text: string }
  | { kind: 'ask'; text: string; slideId: string }
  | { kind: 'reply'; id: string; text: string }
  | { kind: 'delete' | 'project'; id: string }
  | { kind: 'unproject' }
  | { kind: 'pin' | 'mute'; id: string; on: boolean }
  | { kind: 'lock'; on: boolean }
  | { kind: 'react'; id: string; emoji: string; on: boolean }
  | { kind: 'quick'; slideId: string; emoji: string }
export type ChatMessage = {
  id: string
  name: string
  mine: boolean
  private: boolean
  parentId: string | null
  text: string
  at: string
  pinned: boolean
  reactions: Record<string, { count: number; mine: boolean }>
}
export type DiscussionView = {
  locked: boolean
  muted: boolean
  messages: ChatMessage[]
  members?: { id: string; name: string; muted: boolean }[]
  memberCount?: number
  projected?: string | null
  quick?: Record<string, Record<string, number>>
}
