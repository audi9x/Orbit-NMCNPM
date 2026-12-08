export type QuizStatus = 'Open' | 'Closed' | 'Published'
export type QuizQuestion = {
  id: string
  stem: string
  options: string[]
  points: number
  correct: number | null
  explanation: string
  sources: string[]
}
export type QuizDefinition = {
  id: string
  version: number
  title: string
  seconds: number
  approved: boolean
  questions: QuizQuestion[]
}
export type QuizLibrary = {
  rid: string
  sourceVersion: number
  slides: { id: string; title: string; text?: string }[]
  definitions: QuizDefinition[]
}
export type QuizPrompt = Pick<QuizQuestion, 'id' | 'stem' | 'options'>
export type QuizRound = {
  id: string
  qid: string
  title: string
  state: QuizStatus
  personal: boolean
  opened: string
  deadline: string | null
  closed: string | null
  closer: 'host' | 'deadline' | 'end' | null
}
export type QuizReceipt = { id: string; accepted: string }
export type PersonalRound = QuizRound & {
  started: boolean
  eligible: boolean
  receipt: QuizReceipt | null
  questions: QuizPrompt[]
  result?: {
    score: number
    maximum: number
    answers: { id: string; choice: number; correct: number; explanation: string; points: number }[]
  }
}
export type GuestQuizzes = { rounds: PersonalRound[]; serverNow: string; ended: boolean }
export type QuizPerson = {
  id: string
  participant: string | null
  name: string
  code: string | null
}
export type ResultRow = QuizPerson & {
  rank: number | null
  score: number
  submitted: number
  entered: number
  right: number
  wrong: number
  elapsedMs: number | null
  last: number | null
  bonus: number
  per: (number | null)[]
  answers: number[] | null
  receipt: string | null
  status: string
}
export type QuizStats = {
  eligible: number
  roster: number
  online: number | null
  started: number
  submitted: number
  unsubmitted: number
  right: number
  wrong: number
}
export type RoundReport = QuizRound & {
  questions: QuizQuestion[]
  counts: number[][]
  stats: QuizStats
  rows: ResultRow[]
}
export type SessionItem = {
  sid: string
  rid: string
  title: string
  classId: string | null
  className: string | null
  status: 'Active' | 'Ended'
  opened: string
  ended: string | null
  people: number
  roundCount: number
}
export type HostReport = {
  session: SessionItem
  controlVersion: number
  roster: number
  online: number | null
  rounds: RoundReport[]
  rows: ResultRow[]
  scene: string
  bonuses: { participant: string; points: number; at: string; by: string }[]
}
export type QuizScene = {
  kind: 'slide' | 'qr' | 'question' | 'invite' | 'prompt' | 'answer' | 'chart' | 'top'
  title?: string
  text?: string
  joinUrl?: string
  options?: string[]
  correct?: number
  explanation?: string
  counts?: number[]
  total?: number
  leaders?: { name: string; score: number; elapsedMs: number }[]
}
