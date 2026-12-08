import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { SlideRenderer, projectSlide, toCanvas } from '@classroom/slides'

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
