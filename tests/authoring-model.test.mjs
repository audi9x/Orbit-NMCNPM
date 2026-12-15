import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { SlideRenderer, newSlide, projectSlide, toCanvas } from '@classroom/slides'
import { applyPedagogicalLayout, applySlideDesign, modify } from '../apps/web/app/editor/model.ts'

const draw = (slide) => renderToStaticMarkup(createElement(SlideRenderer, { slide }))
test('Working adapter preserves all 28 visual fixtures, frames, text and stable IDs', async () => {
  const decks = JSON.parse(
    await readFile(new URL('../db/samples/classroom-design.json', import.meta.url))
  )
  for (const deck of decks)
    for (const s of deck.slides) {
      const old = projectSlide({
        schemaVersion: 2,
        slideId: s.id,
        layout: s.layout,
        title: s.title,
        visual: s.visual,
        elements: [{ id: 'E1', slot: 'body', type: 'paragraph', text: s.body }],
      })
      const draft = toCanvas(old)
      assert.deepEqual(projectSlide(draft), draft)
      assert.equal(draft.slideId, old.slideId)
      assert.ok(draw(draft).includes(s.body))
      assert.ok(
        draw(draft).includes(s.visual.subject) ||
          draw(draft).includes(s.visual.subject.toLocaleUpperCase('vi'))
      )
      if (s.visual.template === 'astronomy') assert.equal(draw(old), draw(draft))
      else {
        assert.deepEqual(draft.visual.objects[0].frame, s.visual.frame)
        assert.equal(draft.visual.objects[0].id, 'E1')
        assert.equal(draft.visual.objects[0].size, s.visual.size)
      }
    }
})
test('Classic canvas retains nested bullet identity, accents and private/public boundary', () => {
  const v1 = {
    schemaVersion: 1,
    slideId: 'S1',
    layout: 'content',
    title: 'Thử',
    elements: [
      {
        id: 'E1',
        slot: 'body',
        type: 'bullets',
        items: [{ level: 2, text: 'ghế'.normalize('NFD') }],
      },
    ],
  }
  const drafted = toCanvas(v1)
  assert.deepEqual(drafted.elements, v1.elements)
  assert.equal(draw(drafted), draw(v1))
  assert.ok(!JSON.stringify(projectSlide({ ...drafted, notes: 'secret' })).includes('secret'))
  assert.throws(() =>
    projectSlide({ ...drafted, visual: { ...drafted.visual, objects: [{ type: 'unknown' }] } })
  )
})

test('Design removal trims and caps title text while keeping a valid projected slide', () => {
  const slide = newSlide('Bài', 'waves', 1, 'S-design', 'body')
  const titleId = slide.visual.objects[0].id
  slide.visual.titleObject = titleId
  slide.visual.objects[0].text = `  ${'A'.repeat(350)}  \nDòng sau`
  const next = applySlideDesign(slide, '', 'waves', 'Bài', 1, () => 'unused')
  assert.equal(next.title.length, 300)
  assert.equal(next.title, 'A'.repeat(300))
  assert.doesNotThrow(() => projectSlide(next))
})

test('Design and pedagogical layout clear stale title object references', () => {
  const makeStale = (slide) => ({
    ...slide,
    visual: {
      ...slide.visual,
      titleObject: 'missing-title',
      objects: slide.visual.objects.filter((o) => o.id !== slide.visual.titleObject),
    },
  })
  const designedBase = makeStale(newSlide('Bài', 'waves', 2, 'S-stale-design', 'body'))
  designedBase.visual.background = '#171a2a'
  designedBase.visual.objects = [{
    id: 'top-body', type: 'text', text: 'Nội dung', font: 'sans-serif', size: 3,
    color: '#ffffff', align: 'left', frame: { x: 8, y: 12, w: 60, h: 12 },
  }]
  const designed = applySlideDesign(designedBase, 'academic', 'waves', 'Bài', 2, () => 'new-title')
  assert.equal('titleObject' in designed.visual, false)
  assert.doesNotThrow(() => projectSlide(designed))

  const layoutBase = makeStale(newSlide('Bài', 'waves', 2, 'S-stale-layout', 'body'))
  delete layoutBase.visual.designId
  delete layoutBase.visual.background
  const laidOut = applyPedagogicalLayout(layoutBase, 'standard', 'Bài', 'waves', 2, () => 'unused')
  assert.equal('titleObject' in laidOut.visual, false)
  assert.doesNotThrow(() => projectSlide(laidOut))
})

test('Pedagogical layout keeps title and primary content within the 150 object limit', () => {
  const slide = newSlide('Bài', 'waves', 2, 'S-limit', 'body', 'academic')
  const [title, body] = slide.visual.objects
  slide.visual.objects = [
    title,
    body,
    ...Array.from({ length: 149 }, (_, i) => ({
      id: `shape-${i}`,
      type: 'shape',
      shape: 'box',
      color: '#123456',
      frame: { x: 1, y: 1, w: 10, h: 10 },
    })),
  ]
  const next = applyPedagogicalLayout(slide, 'standard', 'Bài', 'waves', 2, () => 'unused')
  assert.equal(next.visual.objects.length, 150)
  assert.ok(next.visual.objects.some((o) => o.id === title.id))
  assert.ok(next.visual.objects.some((o) => o.id === body.id))
  assert.equal(next.visual.titleObject, title.id)
  assert.doesNotThrow(() => projectSlide(next))
})

test('Editing a title object trims spaces at the start of its first line', () => {
  const slide = newSlide('Bài', 'waves', 2, 'S-modify', 'body')
  const title = slide.visual.objects[0]
  slide.visual.titleObject = title.id
  const doc = { title: 'Bài', theme: 'waves', subject: null, slides: [slide] }
  const next = modify(doc, slide.slideId, (current) => ({
    ...current,
    visual: {
      ...current.visual,
      objects: current.visual.objects.map((o) => o.id === title.id ? { ...o, text: '  Tiêu đề  \nphụ  ' } : o),
    },
  }))
  assert.equal(next.slides[0].title, 'Tiêu đề')
  assert.doesNotThrow(() => projectSlide(next.slides[0]))
})
