import test from 'node:test'
import assert from 'node:assert/strict'
import pg from 'pg'
import { readFile } from 'node:fs/promises'
import { seed } from '../db/seed.mjs'
import { projectSlide } from '@classroom/slides'
test('Approved DEV decks preserve source content, Working/Sealed and v1 on repeat seed', async () => {
  const db = new pg.Client({ connectionString: process.env.DATABASE_URL })
  await db.connect()
  try {
    const samples = JSON.parse(
      await readFile(
        new URL('../db/samples/classroom-design.json', import.meta.url)
      )
    )
    const rows = async () =>
      (
        await db.query(
          'SELECT rid,slide_id,position,schema_version AS "schemaVersion", slide_id AS "slideId",layout,title,elements,notes,visual FROM slides ORDER BY rid,position'
        )
      ).rows
    const before = await rows()
    const old = (
      await db.query(
        "SELECT sid,rid,status,current_slide_id,control_version FROM presentation_sessions WHERE rid='ticketbox-v1' ORDER BY sid"
      )
    ).rows
    await seed(
      process.env.DATABASE_URL,
      process.env.DEMO_EMAIL,
      process.env.DEMO_PASSWORD
    )
    assert.deepEqual(await rows(), before)
    for (const deck of samples) {
      const group = before.filter((s) => s.rid === 'dev-051-' + deck.id + '-r1')
      assert.equal(group.length, deck.slides.length)
      assert.equal(
        (
          await db.query('SELECT status FROM deck_revisions WHERE rid=$1', [
            group[0].rid,
          ])
        ).rows[0].status,
        deck.status
      )
      for (const [i, row] of group.entries()) {
        const q = projectSlide({
          ...row,
          visual: { ...row.visual, notes: 'private' },
        })
        assert.equal(q.title, deck.slides[i].title)
        assert.equal(q.elements[0].text, deck.slides[i].body)
        assert.deepEqual(q.visual, deck.slides[i].visual)
        assert.equal(q.schemaVersion, 2)
        assert.equal(q.notes, undefined)
      }
    }
    assert.equal(before.filter((s) => s.rid === 'ticketbox-v1').length, 6)
    const afterwards = (
      await db.query(
        "SELECT sid,rid,status,current_slide_id,control_version FROM presentation_sessions WHERE rid='ticketbox-v1' ORDER BY sid"
      )
    ).rows
    for (const prior of old)
      assert.ok(
        afterwards.some((s) => s.sid === prior.sid && s.rid === prior.rid)
      )
    const v2 = before.find((s) => s.visual?.template === 'astronomy')
    assert.throws(() =>
      projectSlide({ ...v2, visual: { ...v2.visual, image: 'unknown' } })
    )
  } finally {
    await db.end()
  }
})
