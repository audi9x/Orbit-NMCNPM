import { currentSubmission, myIdentity, quizQuestions, room } from './model.js'

const archiveQuestions = [quizQuestions[0], quizQuestions[1]]
const pendingQuestions = [
  {
    title: 'Sao Hỏa thường được gọi bằng tên nào?',
    options: ['Hành tinh đỏ', 'Hành tinh xanh', 'Sao Hôm', 'Sao Mai'],
    correct: 0,
    why: 'Màu đỏ đến từ oxit sắt trên bề mặt.'
  },
  {
    title: 'Hành tinh nào gần Mặt Trời nhất?',
    options: ['Sao Kim', 'Sao Hỏa', 'Sao Thủy', 'Trái Đất'],
    correct: 2,
    why: 'Sao Thủy có quỹ đạo trong cùng.'
  }
]
function learningRounds() {
  const demo = !myIdentity() && !room().deckSnapshot,
    mine = currentSubmission(),
    r = room()
  return [
    {
      id: 'archive',
      title: 'Hệ Mặt Trời',
      code: 'Quiz 01',
      published: true,
      state: 'published',
      questions: archiveQuestions,
      answers: demo ? [2, 2] : null,
      time: demo ? '09:18' : null
    },
    {
      id: 'pending',
      title: 'Các hành tinh',
      code: 'Quiz 02',
      published: false,
      state: 'closed',
      questions: pendingQuestions,
      answers: demo ? [0, 1] : null,
      time: demo ? '09:34' : null
    },
    {
      id: 'current',
      title: 'Vành đai Sao Thổ',
      code: 'Quiz 03',
      published: r.quiz === 'published' && r.guestResults,
      state: r.quiz,
      questions: quizQuestions,
      answers: mine?.answers || null,
      time: mine?.startedAt
        ? new Date(mine.startedAt).toLocaleTimeString('vi', {
            hour: '2-digit',
            minute: '2-digit'
          })
        : null
    }
  ]
}
function personalScore(round) {
  if (!round.published || !round.answers) return null
  const answered = round.answers.filter(Number.isInteger).length
  const correct = round.answers.filter(
    (a, i) => a === round.questions[i].correct
  ).length
  return { answered, correct, wrong: answered - correct }
}
export { learningRounds, personalScore }
