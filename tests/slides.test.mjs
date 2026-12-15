import assert from 'node:assert/strict'
import test from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import {
  projectSlide,
  slideBodyText,
  SlideRenderer,
  newSlide,
  defaultSlideTextColor,
} from '@classroom/slides'
const slide = {
  schemaVersion: 1,
  slideId: 'S1',
  title: 'Giữ ghế',
  layout: 'content',
  notes: 'private',
  elements: [
    {
      slot: 'body',
      type: 'bullets',
      id: 'E1',
      items: [{ level: 0, text: 'Chọn ghế', answer: 'private' }],
      origin: 'private',
    },
  ],
}
test('Slide v1 projects only public fields at every level', () => {
  const result = projectSlide(slide)
  assert.deepEqual(result.elements, [
    { slot: 'body', type: 'bullets', id: 'E1', items: [{ level: 0, text: 'Chọn ghế' }] },
  ])
  assert.ok(!JSON.stringify(result).includes('private'))
  for (const layout of ['title', 'content', 'quiz'])
    assert.equal(projectSlide({ ...slide, layout }).layout, layout)
})
test('Unsupported versions, duplicate element IDs and malformed bullets fail closed', () => {
  for (const row of [
    { ...slide, schemaVersion: 2 },
    { ...slide, elements: [...slide.elements, ...slide.elements] },
    { ...slide, elements: [{ ...slide.elements[0], items: [{ level: 99, text: 'x' }] }] },
  ])
    assert.throws(() => projectSlide(row))
})

test('Shared renderer paints NFC text across templates and preserves stored strings and IDs', () => {
  const decomposed = 'Dấu ấn'.normalize('NFD')
  const id = 'Mã'.normalize('NFD')
  const base = { ...slide, slideId: id, title: decomposed }
  const paragraph = { slot: 'body', type: 'paragraph', id: 'E2', text: decomposed }
  const labels = { theme: 'space', subject: decomposed, deckTitle: decomposed, number: 1 }
  const astronomy = {
    ...labels,
    template: 'astronomy',
    titleLines: ['Dấu', 'ấn'.normalize('NFD')],
    image: 'saturn',
    footer: decomposed,
  }
  const sheet = { ...labels, template: 'sheet', size: 3.4, frame: { x: 8, y: 54, w: 56, h: 22 } }
  const paint = (publicSlide) =>
    renderToStaticMarkup(createElement(SlideRenderer, { slide: publicSlide }))
  for (const row of [
    {
      ...base,
      elements: [paragraph, { ...slide.elements[0], items: [{ level: 0, text: decomposed }] }],
    },
    { ...base, schemaVersion: 2, elements: [paragraph], visual: astronomy },
    { ...base, schemaVersion: 2, elements: [paragraph], visual: sheet },
  ]) {
    const projected = projectSlide(row)
    assert.equal(projected.slideId, id)
    assert.equal(projected.title, decomposed)
    const html = paint(projected)
    assert.equal(html, html.normalize('NFC'))
    assert.ok(html.includes('Dấu ấn'))
  }
  assert.throws(
    () =>
      projectSlide({
        ...base,
        schemaVersion: 2,
        elements: [paragraph],
        visual: { ...astronomy, titleLines: ['Dấu', 'khác'] },
      }),
    /Visual title mismatch/
  )
})

test('Canvas v3 projects image fit, round/callout shapes, and design-aware newSlide defaults', () => {
  const uuid = '11111111-2222-4333-8444-555555555555'
  const canvasSlide = {
    schemaVersion: 3,
    slideId: 'C1',
    title: 'Bố cục trực quan',
    layout: 'content',
    notes: 'bí mật giảng viên',
    elements: [],
    visual: {
      template: 'sheet',
      theme: 'waves',
      subject: 'Vật lý',
      deckTitle: 'Bài giảng mẫu',
      number: 1,
      objects: [
        {
          id: 'img-contain',
          type: 'image',
          asset: 'saturn',
          alt: 'Sao Thổ vừa khung',
          fit: 'contain',
          frame: { x: 8, y: 18, w: 36, h: 42 },
        },
        {
          id: 'img-cover',
          type: 'image',
          asset: uuid,
          alt: 'Sơ đồ lấp đầy',
          fit: 'cover',
          frame: { x: 50, y: 18, w: 42, h: 42 },
        },
        {
          id: 'shape-round',
          type: 'shape',
          shape: 'round',
          color: '#7f56d9',
          frame: { x: 8, y: 66, w: 36, h: 18 },
        },
        {
          id: 'shape-callout',
          type: 'shape',
          shape: 'callout',
          color: '#2563eb',
          frame: { x: 50, y: 66, w: 42, h: 18 },
        },
      ],
    },
  }
  const projected = projectSlide(canvasSlide)
  assert.ok(!JSON.stringify(projected).includes('bí mật giảng viên'))
  const [containImg, coverImg, roundShape, calloutShape] = projected.visual.objects
  assert.equal('fit' in containImg, false)
  assert.equal(coverImg.fit, 'cover')
  assert.equal(roundShape.shape, 'round')
  assert.equal(calloutShape.shape, 'callout')

  const html = renderToStaticMarkup(
    createElement(SlideRenderer, {
      slide: projected,
      tools: {
        image: (asset, alt) => createElement('img', { src: '/media/' + asset, alt }),
      },
    })
  )
  assert.match(html, /data-fit="cover"[^>]*><img src="\/media\/11111111-2222-4333-8444-555555555555"/)
  assert.ok(!html.includes('data-fit="contain"'))
  assert.match(html, /class="object-shape round" style="border-radius:1\.8cqw"/)
  assert.match(html, /class="object-shape callout" style="[^"]*border-left:0\.55cqw solid currentColor/)

  for (const badObject of [
    { id: 'bad-fit', type: 'image', asset: 'saturn', alt: 'x', fit: 'fill', frame: { x: 5, y: 5, w: 20, h: 20 } },
    { id: 'bad-shape', type: 'shape', shape: 'triangle', color: '#112233', frame: { x: 5, y: 5, w: 20, h: 20 } },
  ]) {
    assert.throws(() =>
      projectSlide({
        ...canvasSlide,
        visual: { ...canvasSlide.visual, objects: [badObject] },
      })
    )
  }

  const academic = newSlide('Bài Học thuật', 'geometry', 2, 'S-acad', 'obj-acad', 'academic')
  assert.equal(academic.visual.template, 'sheet')
  assert.equal(academic.visual.designId, 'academic')
  assert.equal(defaultSlideTextColor(academic), '#343b47')
  assert.ok(academic.visual.objects.every((o) => o.type === 'text' && o.color === '#343b47'))
  assert.equal(
    defaultSlideTextColor({ visual: { template: 'classic', objects: [] } }),
    '#ffffff'
  )
})

test('Canvas body text excludes title objects, blank text and normalized duplicates', () => {
  const base = {
    schemaVersion: 3,
    slideId: 'C-text',
    title: 'Café',
    layout: 'content',
    elements: [],
    visual: {
      template: 'sheet',
      theme: 'waves',
      subject: 'Vật lý',
      deckTitle: 'Bài giảng',
      number: 1,
      titleObject: 'heading',
      objects: [
        { id: 'heading', type: 'text', text: 'Café\ndòng tiêu đề', font: 'sans-serif', size: 3, color: '#ffffff', align: 'left', frame: { x: 5, y: 5, w: 50, h: 10 } },
        { id: 'blank', type: 'text', text: '   ', font: 'sans-serif', size: 3, color: '#ffffff', align: 'left', frame: { x: 5, y: 20, w: 50, h: 10 } },
        { id: 'body-a', type: 'text', text: 'e\u0301lève', font: 'sans-serif', size: 3, color: '#ffffff', align: 'left', frame: { x: 5, y: 35, w: 50, h: 10 } },
        { id: 'body-b', type: 'text', text: 'élève', font: 'sans-serif', size: 3, color: '#ffffff', align: 'left', frame: { x: 5, y: 50, w: 50, h: 10 } },
        { id: 'same-title', type: 'text', text: 'Cafe\u0301', font: 'sans-serif', size: 3, color: '#ffffff', align: 'left', frame: { x: 5, y: 65, w: 50, h: 10 } },
      ],
    },
  }
  assert.equal(slideBodyText(projectSlide(base)), 'élève')
})

test('Canvas projection rejects empty and control-character title object IDs', () => {
  const base = newSlide('Bài', 'waves', 1, 'C-title', 'object')
  for (const titleObject of ['', 'heading\u0000id'])
    assert.throws(
      () => projectSlide({ ...base, visual: { ...base.visual, titleObject } }),
      /Invalid object ID/
    )
})
