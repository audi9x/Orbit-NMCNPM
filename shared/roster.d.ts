export type Fields = { name: string; group?: string; email?: string; note?: string }
export type Member = Required<Fields> & { id: string; code: string }
export type ClassSummary = { id: string; name: string; studentCount: number; sessionCount: number }
export type Classroom = { id: string; name: string; members: Member[] }
export type ImportRow = { line: number; code: string; given: Fields; errors: string[] }
export type Decision = {
  line: number
  code: string
  kind: 'add' | 'skip' | 'update' | 'error'
  before: Fields | null
  after: Fields
  errors: string[]
}
export type Proposal = {
  issues: string[]
  rows: Decision[]
  counts: Record<Decision['kind'], number>
}
export type ImportPreview = Proposal & { id: string | null }
export type StartClass = { classId: string | null; allowGuests: boolean }
