type Ranked = {
  id: string
  score: number
  submitted: number
  elapsedMs: number | null
  last: number | null
}
export function compareQuizRows(a: Ranked, b: Ranked, whole: boolean) {
  return (
    Number(b.submitted > 0) - Number(a.submitted > 0) ||
    b.score - a.score ||
    (whole ? b.submitted - a.submitted : 0) ||
    (a.elapsedMs ?? Infinity) - (b.elapsedMs ?? Infinity) ||
    (a.last ?? Infinity) - (b.last ?? Infinity) ||
    (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
  )
}
export function rankQuizRows<T extends Ranked>(rows: T[], whole: boolean) {
  return rows
    .sort((a, b) => compareQuizRows(a, b, whole))
    .map((row, i) => ({ ...row, rank: row.submitted ? i + 1 : null }))
}
