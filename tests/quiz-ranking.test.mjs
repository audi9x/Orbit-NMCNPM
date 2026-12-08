import test from 'node:test'
import assert from 'node:assert/strict'
import { compareQuizRows, rankQuizRows } from '../apps/api/dist/quiz-ranking.js'
test('Xếp hạng dùng đúng điểm, số bài tổng buổi, thời gian máy chủ và khóa ổn định', () => {
  const row = (id, score, submitted, ms, last, bonus = 0) => ({
    id,
    score,
    submitted,
    elapsedMs: ms,
    last,
    bonus,
  })
  const a = row('a', 1, 1, 900, 2000),
    b = row('b', 1, 1, 900, 2000, 100),
    c = row('c', 1, 2, 1500, 3000)
  const early = row('d', 1, 1, 900, 1900),
    fast = row('e', 1, 1, 800, 4000),
    zero = row('f', 0, 1, 500, 1500),
    absent = row('g', 0, 0, null, null)
  assert.deepEqual(
    rankQuizRows([b, c, absent, a, early, fast, zero], true).map((x) => [x.id, x.rank]),
    [
      ['c', 1],
      ['e', 2],
      ['d', 3],
      ['a', 4],
      ['b', 5],
      ['f', 6],
      ['g', null],
    ]
  )
  assert.ok(compareQuizRows(a, b, false) < 0)
})
