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

test('Xếp hạng không đổi mảng đầu vào và chỉ xét số bài đã nộp ở chế độ tổng buổi', () => {
  const many = Object.freeze({ id: 'many', score: 1, submitted: 2, elapsedMs: 300, last: 400, bonus: 50 })
  const fast = Object.freeze({ id: 'fast', score: 1, submitted: 1, elapsedMs: 100, last: 200, bonus: 0 })
  const rows = Object.freeze([many, fast])
  assert.deepEqual(rankQuizRows(rows, false), [{ ...fast, rank: 1 }, { ...many, rank: 2 }])
  assert.deepEqual(rankQuizRows(rows, true), [{ ...many, rank: 1 }, { ...fast, rank: 2 }])
  assert.deepEqual(rows, [many, fast])
})

test('Thời gian bất thường vẫn cho thứ tự tất định và người chưa nộp không có hạng', () => {
  const row = (id, elapsedMs, last, submitted = 1, bonus = 0) => ({ id, score: 0, submitted, elapsedMs, last, bonus })
  const rows = [
    row('absent', 0, 0, 0), row('negative', 0, 0, -1),
    row('e', NaN, NaN, 1, 900), row('d', null, Infinity), row('c', Infinity, 10),
    row('b', 0, -1, 1, 100), row('a', -1, 0),
  ]
  const ranked = rankQuizRows(rows, false)
  assert.deepEqual(ranked.map(({ id, rank }) => [id, rank]), [
    ['a', 1], ['b', 2], ['c', 3], ['d', 4], ['e', 5], ['absent', null], ['negative', null],
  ])
  assert.deepEqual(rankQuizRows([...rows].reverse(), false), ranked)
  assert.equal(ranked.find(({ id }) => id === 'e').bonus, 900)
  for (const [index, a] of ranked.entries()) {
    for (const b of ranked.slice(index + 1)) {
      assert.ok(compareQuizRows(a, b, false) < 0)
      assert.ok(compareQuizRows(b, a, false) > 0)
    }
  }
})
