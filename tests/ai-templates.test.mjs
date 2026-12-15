import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { designedSlide, DesignArtwork, outlineBody, projectSlide, SlideRenderer, slideDesigns, withOutline } from '@classroom/slides'
import { aiInput, generateQuiz, generateSlideAssist, generateSlides, slideAiInput } from '../apps/api/dist/gemini.js'

test('Sáu mẫu dùng cùng màu và họa tiết cho thumbnail, Canvas và dữ liệu lưu', () => {
  const backgrounds = new Set()
  for (const d of slideDesigns) {
    const slide = designedSlide(d.id,'focus',1,'Chuyển động','Tiêu đề','Ý chính','Riêng',randomUUID)
    const thumb = renderToStaticMarkup(createElement(DesignArtwork, {id:d.id,thumbnail:true}))
    const actual = renderToStaticMarkup(createElement(SlideRenderer,{slide}))
    for (const markup of [thumb,actual]) {
      assert.ok(markup.includes(d.background) && markup.includes(d.foreground) && markup.includes(d.accent))
      assert.equal((markup.match(/<circle\b/g)||[]).length, d.motif === 'rings' ? 3 : 0)
      if (d.motif === 'blocks') assert.match(markup, /x="108" y="18"/)
    }
    assert.deepEqual(projectSlide(JSON.parse(JSON.stringify(slide))).visual,slide.visual)
    assert.equal(outlineBody(slide).font,d.font)
    assert.equal(outlineBody(slide).text,'Ý chính')
    backgrounds.add(slide.visual.background)
    const extras = {...outlineBody(slide),id:randomUUID(),text:'Chú thích độc lập'}
    slide.visual.objects.push(extras)
    const [edited] = withOutline([slide],[{title:'Ánh sáng',body:'Dòng mới'}])
    assert.equal(edited.visual.designId,d.id)
    assert.equal(edited.visual.objects[0].text,'Ánh sáng')
    assert.equal(outlineBody(edited).text,'Dòng mới')
    assert.deepEqual(edited.visual.objects.at(-1),extras)
    const second = designedSlide(d.id,'outline',2,'Chuyển động','Tiêu đề','Ý chính','',randomUUID)
    assert.notDeepEqual(outlineBody(second).frame,outlineBody(slide).frame)
  }
  assert.equal(backgrounds.size,6)
})

test('Một lần gọi Gemini diễn giải câu lệnh; Orbit giới hạn số slide, bố cục và trường trả về', async () => {
  const originalFetch=global.fetch, priorKey=process.env.GEMINI_API_KEY, priorModel=process.env.GEMINI_MODEL
  process.env.GEMINI_API_KEY='isolated'
  process.env.GEMINI_MODEL='isolated'
  let calls=0
  let response
  const make=(n,layout='focus')=>({title:'Ngày và đêm',slides:Array.from({length:n},()=>({layout,title:'Trái Đất',points:['Tự quay'],notes:''}))})
  try {
    const input=aiInput({templateId:'academic',instruction:'  Giải thích hiện tượng ngày và đêm.  '})
    assert.deepEqual(input,{mode:'instruction',templateId:'academic',instruction:'Giải thích hiện tượng ngày và đêm.'})
    for (const invalid of [{templateId:'missing',instruction:'abc'},{templateId:'academic',instruction:' '},{templateId:'academic',instruction:'a'.repeat(12001)}])
      assert.throws(()=>aiInput(invalid),/AI_INPUT/)
    global.fetch=async (_,options)=>{
      calls++
      const payload=JSON.parse(options.body)
      assert.deepEqual(JSON.parse(payload.contents[0].parts[0].text),input)
      assert.match(payload.systemInstruction.parts[0].text,/Required slide count: 5\./)
      const definition=payload.generationConfig.responseJsonSchema.properties.slides
      assert.deepEqual(definition.items.properties.layout.enum,['focus','outline'])
      assert.equal(definition.minItems,2);assert.equal(definition.maxItems,20)
      return Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify(response)}]}}]})
    }
    response=make(5)
    const draft=await generateSlides(input)
    assert.equal(calls,1);assert.equal(draft.slides.length,5)
    assert.ok(draft.slides.every(s=>s.visual.designId==='academic' && s.visual.titleObject))
    for (const invalid of [make(2,'arbitrary'),{...make(2),style:'url'}]) {
      response=invalid
      await assert.rejects(generateSlides(input), /AI_INVALID_OUTPUT/)
    }
  } finally {
    global.fetch=originalFetch
    if(priorKey===undefined)delete process.env.GEMINI_API_KEY;else process.env.GEMINI_API_KEY=priorKey
    if(priorModel===undefined)delete process.env.GEMINI_MODEL;else process.env.GEMINI_MODEL=priorModel
  }
})

test('FR-02 đối chiếu số slide thực nhận với yêu cầu hoặc mặc định trước khi duyệt', async (t) => {
  const original = { key: process.env.GEMINI_API_KEY, model: process.env.GEMINI_MODEL }
  process.env.GEMINI_API_KEY = process.env.GEMINI_MODEL = 'isolated'
  t.after(() => {
    for (const [key, value] of [['GEMINI_API_KEY',original.key],['GEMINI_MODEL',original.model]]) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
  })
  let actual, expected, countRequest
  const provider = t.mock.method(global, 'fetch', async (_, options) => {
    const payload = JSON.parse(options.body)
    if (countRequest) assert.ok(payload.generationConfig.responseJsonSchema.required.includes('countRequest'))
    else assert.ok(payload.systemInstruction.parts[0].text.includes('Required slide count: ' + expected + '.'))
    const slides = Array.from({length: actual}, () => ({title:'Quan sát', points:['Chuyển động'], notes:'', layout:'focus'}))
    return Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify({title:'Quỹ đạo',slides,countRequest})}]}}]})
  })
  const generate = instruction => generateSlides(aiInput({instruction, templateId:'minimal'}))
  for (const [instruction, target, returned, defaulted] of [
    ['Tạo 5 slide về Trái Đất',5,5,false], ['Tạo năm slide về Trái Đất',5,4,false],
    ['Số slide: 5. Giới thiệu 8 hành tinh',5,6,false], ['Nói về 8 hành tinh cho lớp 4',5,4,true],
    ['Create a six-slide deck for grade 3',6,5,false], ['Soạn mười lăm trang chiếu',15,15,false],
    ['Tạo hai slide',2,2,false], ['Tạo hai mươi slide',20,20,false],
  ]) {
    expected = target
    actual = returned
    const before = provider.mock.callCount()
    const draft = await generate(instruction)
    assert.equal(provider.mock.callCount(), before + 1)
    assert.equal(draft.slides.length, actual)
    assert.deepEqual(draft.warnings, expected === actual ? [] : [{kind:'slide-count',expected,actual,defaulted}])
  }
  expected = 5
  for (actual of [0,1,21]) {
    const before = provider.mock.callCount()
    await assert.rejects(generate('Tạo 5 slide'), /AI_OUTPUT_COUNT_RANGE/)
    assert.equal(provider.mock.callCount(), before + 1)
  }
  const before = provider.mock.callCount()
  for (const instruction of ['Tạo 1 slide','Tạo 21 slide','Tạo -5 slide','Tạo 3,5 slide','Tạo hai mươi mốt slide','Create twenty-one slides'])
    await assert.rejects(generate(instruction), /AI_REQUEST_COUNT_RANGE/)
  assert.equal(provider.mock.callCount(), before)
  actual = 4
  const ambiguous = 'Đọc 12 slide nguồn rồi tóm tắt thành 3 slide mới'
  countRequest = {quote:'tóm tắt thành 3 slide mới', count:3}
  assert.deepEqual((await generate(ambiguous)).warnings, [{kind:'slide-count',expected:3,actual,defaulted:false}])
  countRequest = {quote:'12 cung, mỗi cung một slide', count:12}
  assert.equal((await generate('Dạy 12 cung, mỗi cung một slide')).warnings[0].expected,12)
  countRequest = {quote:'', count:0}
  assert.equal((await generate('Giải thích hình ở slide số 3')).warnings[0].defaulted,true)
  countRequest = {quote:'cần bốn trang', count:4}
  await assert.rejects(generate(ambiguous), /AI_INVALID_OUTPUT/)
  assert.equal(provider.mock.callCount(), before + 4)
})

function mockGemini(t, fetch) {
  for (const key of ['GEMINI_API_KEY', 'GEMINI_MODEL']) {
    const previous = process.env[key]
    process.env[key] = 'isolated'
    t.after(() => {
      if (previous === undefined) delete process.env[key]
      else process.env[key] = previous
    })
  }
  return t.mock.method(global, 'fetch', fetch)
}

function geminiResponse(output, extraParts = []) {
  return Response.json({ candidates: [{
    finishReason: 'STOP',
    content: { parts: [...extraParts, { text: JSON.stringify(output) }] },
  }] })
}

test('aiInput kiểm tra chế độ, số slide, ngôn ngữ, phong cách và mẫu', () => {
  const topic = { mode: 'topic', topic: '  A\u0301nh sáng ', audience: 'Lớp 4', objective: 'Quan sát', count: 2 }
  const source = { mode: 'source', source: '  Văn bản nguồn  ', count: 20, language: 'en', style: 'rút gọn', templateId: 'academic' }
  assert.deepEqual(aiInput(topic), {
    mode: 'topic', topic: 'Ánh sáng', audience: 'Lớp 4', objective: 'Quan sát', source: '', instructions: '',
    count: 2, language: 'vi', style: 'giải thích',
  })
  assert.deepEqual(aiInput(source), { ...source, source: 'Văn bản nguồn', topic: '', audience: '', objective: '', instructions: '' })
  assert.equal(aiInput({ ...topic, style: 'gợi ý ghi chú' }).style, 'gợi ý ghi chú')
  for (const input of [topic, source]) {
    for (const changes of [{ count: 1 }, { count: 21 }, { count: 2.5 }, { count: '2' }, { language: 'fr' },
      { style: 'invalid' }, { templateId: 'missing' }, { instructions: '\u0001' }])
      assert.throws(() => aiInput({ ...input, ...changes }), /AI_INPUT/)
    assert.throws(() => aiInput(Object.assign([], input)), /AI_INPUT/)
  }
  for (const value of [null, undefined, 1, 'topic', { ...topic, audience: '' }, { ...source, source: ' ' }])
    assert.throws(() => aiInput(value), /AI_INPUT/)
})

test('slideAiInput và generateSlideAssist xử lý notes, shorten và rewrite', async (t) => {
  const slide = { title: 'Quan sát', points: ['Đo', 'Ghi lại'], notes: 'Ví dụ' }
  const provider = mockGemini(t, async () => geminiResponse({ slideEdit: slide }))
  for (const action of ['notes', 'shorten', 'rewrite']) {
    const input = slideAiInput({ action, title: '  Quan sát  ', body: '  Văn bản  ' })
    assert.deepEqual(input, { action, title: 'Quan sát', body: 'Văn bản', notes: '', instruction: '' })
    assert.deepEqual(await generateSlideAssist(input), { action, ...slide, body: '• Đo\n• Ghi lại' })
    const payload = JSON.parse(provider.mock.calls.at(-1).arguments[1].body)
    assert.deepEqual(JSON.parse(payload.contents[0].parts[0].text), input)
    assert.deepEqual(payload.generationConfig.responseJsonSchema.required, ['slideEdit'])
  }
  for (const value of [{ action: 'translate', title: 'A' }, { action: 'notes' }, { action: 'rewrite', body: 'A\u001f' }])
    assert.throws(() => slideAiInput(value), /AI_INPUT/)
})

test('Gemini bỏ qua phần suy luận và từ chối phản hồi quá lớn hoặc có URI nguy hiểm', async (t) => {
  const input = slideAiInput({ action: 'notes', title: 'Quan sát' })
  const slideEdit = { title: 'Quan sát', points: ['Đo'], notes: 'Ví dụ' }
  let response = geminiResponse({ slideEdit }, [{ thought: true, text: 'Not JSON' }])
  mockGemini(t, async () => response)
  assert.equal((await generateSlideAssist(input)).notes, 'Ví dụ')
  response = geminiResponse({ slideEdit: { ...slideEdit, notes: 'x'.repeat(512 * 1024) } })
  await assert.rejects(generateSlideAssist(input), /AI_INVALID_OUTPUT/)
  response = geminiResponse({ slideEdit: { ...slideEdit, notes: 'javascript:alert(1)' } })
  await assert.rejects(generateSlideAssist(input), /AI_INVALID_OUTPUT/)
})

test('Gemini trả INTAKE_CANCELLED khi hủy yêu cầu đang chạy', async (t) => {
  mockGemini(t, async (_, { signal }) => new Promise((resolve, reject) => {
    signal.addEventListener('abort', () => reject(signal.reason), { once: true })
  }))
  const controller = new AbortController()
  const result = generateSlideAssist(slideAiInput({ action: 'notes', title: 'Quan sát' }), controller.signal)
  controller.abort()
  await assert.rejects(result, /INTAKE_CANCELLED/)
})

test('generateQuiz kiểm tra nguồn, số câu và avoidStems trước khi chấp nhận kết quả', async (t) => {
  const sources = [{ id: 'slide-a', title: 'Ánh sáng', text: 'Quan sát ánh sáng' }]
  const question = { stem: '  Ánh sáng là gì? ', options: ['A', 'B'], correct: 0, explanation: 'Xem slide', sources: [1] }
  let output = { title: 'Ánh sáng', questions: [question] }
  const provider = mockGemini(t, async () => geminiResponse(output))
  for (const invalidSources of [null, {}, []]) await assert.rejects(generateQuiz(invalidSources, 1), /AI_INPUT/)
  for (const count of [0, 11, 1.5, NaN, '1']) await assert.rejects(generateQuiz(sources, count), /AI_INPUT/)
  assert.equal(provider.mock.callCount(), 0)

  await assert.rejects(generateQuiz(sources, 1, undefined, { avoidStems: ['  A\u0301NH SÁNG LÀ GÌ?  '] }), /AI_INVALID_OUTPUT/)
  const draft = await generateQuiz(sources, 1)
  assert.equal(draft.questions[0].stem, 'Ánh sáng là gì?')
  assert.deepEqual(draft.questions[0].sources, ['slide-a'])
  output = { ...output, questions: [{ ...question, sources: [2] }] }
  await assert.rejects(generateQuiz(sources, 1), /AI_INVALID_OUTPUT/)
  output = { ...output, questions: Array.from({ length: 10 }, () => question) }
  assert.equal((await generateQuiz(sources, 10)).questions.length, 10)
})
