// Loaded exclusively into the disposable test Nest process by scripts/verify.mjs.
const assert = require('node:assert/strict')
assert.equal(process.env.NODE_ENV, 'test')
assert.equal(process.env.GEMINI_MODEL, 'orbit-test-adapter')
const real = global.fetch
const slideCounts = process.env.ORBIT_TEST_SLIDE_COUNTS?.split(',').map(Number)
global.fetch = async (url, options) => {
  if (!String(url).startsWith('https://generativelanguage.googleapis.com/'))
    return real(url, options)
  assert.equal(
    url,
    'https://generativelanguage.googleapis.com/v1beta/models/orbit-test-adapter:generateContent'
  )
  assert.equal(options.headers['x-goog-api-key'], process.env.GEMINI_API_KEY)
  const body = JSON.parse(options.body),
    prompt = JSON.parse(body.contents[0].parts[0].text),
    schemaProps = body.generationConfig.responseJsonSchema.properties
  assert.equal(body.generationConfig.responseJsonSchema.type, 'object')

  if (schemaProps.slideEdit) {
    const baseTitle = (prompt.title || 'Trọng tâm bài giảng').trim().slice(0, 60)
    const rawLines = String(prompt.body || '')
      .split('\n')
      .map((s) => s.replace(/^[•\-*]\s*/, '').trim())
      .filter(Boolean)
    const slideEdit =
      prompt.action === 'notes'
        ? {
            title: baseTitle || 'Trọng tâm bài giảng',
            points: (rawLines.length ? rawLines.slice(0, 4) : ['Ý chính trên slide']).map((s) =>
              s.slice(0, 120)
            ),
            notes:
              'Ghi chú AI riêng: Giải thích "' +
              baseTitle +
              '", nêu ví dụ thực tế và đặt câu hỏi kiểm tra nhanh cho cả lớp.',
          }
        : prompt.action === 'shorten'
          ? {
              title: baseTitle.slice(0, 75),
              points: ['Ý cốt lõi 1 đã rút gọn', 'Ý cốt lõi 2 ngắn gọn dễ chiếu'],
              notes:
                (prompt.notes ? String(prompt.notes).slice(0, 3800) + '\n' : '') +
                'Ghi chú AI riêng: Chi tiết bổ sung được chuyển xuống phần ghi chú giảng viên.',
            }
          : {
              title: (baseTitle + ' · Đã biên tập').slice(0, 75),
              points: ['Trình bày trực quan ý thứ nhất', 'Liên hệ tình huống thực tế ý thứ hai'],
              notes: prompt.notes
                ? String(prompt.notes).slice(0, 3900)
                : 'Ghi chú AI riêng: Gợi ý dẫn dắt sau khi viết lại nội dung rõ hơn.',
            }
    return Response.json({
      candidates: [
        { finishReason: 'STOP', content: { parts: [{ text: JSON.stringify({ slideEdit }) }] } },
      ],
    })
  }

  if (schemaProps.questions) {
    assert.ok(prompt.slides.every((s) => Object.keys(s).sort().join(',') === 'number,text,title'))
    assert.ok(!JSON.stringify(prompt.slides).includes('Ghi chú AI riêng'))
    const avoid = Array.isArray(prompt.avoidStems) ? prompt.avoidStems : []
    if (avoid.length) {
      const title = prompt.baseTitle
        ? (prompt.baseTitle + ' · Câu tương tự').slice(0, 160)
        : 'Kiểm tra củng cố'
      const questions = Array.from({ length: prompt.count }, (_, i) => ({
        stem:
          'Tình huống tương tự ' +
          (avoid.length + i + 1) +
          ': Đại lượng nào trên slide dùng để đối chiếu kết quả?',
        options: ['Độ lệch vị trí', 'Màu nền trang', 'Cỡ phông chữ', 'Thứ tự hiệu ứng'],
        correct: 0,
        explanation: 'Câu hỏi tương tự kiểm tra lại cùng khái niệm dựa trên slide nguồn.',
        sources: [1],
      }))
      return Response.json({
        candidates: [
          {
            finishReason: 'STOP',
            content: { parts: [{ text: JSON.stringify({ title, questions }) }] },
          },
        ],
      })
    }
    const questions = Array.from({ length: prompt.count }, () => ({
      stem: 'Quan sát điều gì?',
      options: ['Vị trí', 'Màu bút', 'Số ghế', 'Số trang'],
      correct: 0,
      explanation: 'Slide mô tả cách theo dõi vị trí.',
      sources: [1],
    }))
    return Response.json({
      candidates: [
        {
          finishReason: 'STOP',
          content: { parts: [{ text: JSON.stringify({ title: 'Quan sát', questions }) }] },
        },
      ],
    })
  }

  if (prompt.topic === 'THỬ QUOTA') return new Response(null, { status: 429 })
  if (prompt.topic === 'THỬ SCHEMA')
    return Response.json({
      candidates: [{ finishReason: 'STOP', content: { parts: [{ text: '{}' }] } }],
    })

  const natural = prompt.mode === 'instruction'
  const usesDesign = Boolean(schemaProps.slides?.items?.properties?.layout)
  const title = natural ? 'Chuyển động của hành tinh' : prompt.topic || 'Bài từ đề cương'
  const count = natural ? (slideCounts ? slideCounts.shift() : 2) : prompt.count
  assert.ok(Number.isInteger(count), 'Unexpected Gemini call')
  const slides = Array.from({ length: count }, (_, i) => {
    const points =
      prompt.mode === 'source' && prompt.style === 'rút gọn'
        ? ['Tóm tắt trọng tâm ' + (i + 1), 'Kết luận ngắn gọn']
        : ['Nhận diện chuyển động', 'So sánh vị trí']
    const notes =
      prompt.mode === 'source' && prompt.style === 'gợi ý ghi chú'
        ? 'Ghi chú AI riêng ' +
          (i + 1) +
          ': Lời dẫn giảng viên, ví dụ minh họa và câu hỏi gợi mở cho lớp.'
        : 'Ghi chú AI riêng ' + (i + 1)
    return {
      ...(usesDesign ? { layout: i === 0 ? 'focus' : 'outline' } : {}),
      title: 'Quan sát ' + (i + 1),
      points,
      notes,
    }
  })
  const countRequest = schemaProps.countRequest ? { quote: '', count: 0 } : undefined
  return Response.json({
    candidates: [
      {
        finishReason: 'STOP',
        content: { parts: [{ text: JSON.stringify({ title, slides, countRequest }) }] },
      },
    ],
  })
}
