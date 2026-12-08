import { readFile } from 'node:fs/promises'
import { projectSlide } from '@classroom/slides'

// Called inside the DEV/test seed transaction, under its advisory lock.
export async function seedClassroom(db) {
  if (!['development', 'test'].includes(process.env.NODE_ENV))
    throw Error('DEV sample seed only')
  const decks = JSON.parse(
    await readFile(
      new URL('./samples/classroom-design.json', import.meta.url),
      'utf8'
    )
  )
  for (const deck of decks) {
    const id = 'dev-051-' + deck.id
    const created = await db.query(
      'INSERT INTO presentations (presentation_id,owner_id,title,subject,theme,updated_at) VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (presentation_id) DO NOTHING RETURNING presentation_id',
      [id, 'demo-owner', deck.title, deck.subject, deck.theme, deck.updated]
    )
    // A present deck may have been edited. Seed only new, complete aggregates.
    if (!created.rowCount) continue
    const rid = id + '-r1'
    await db.query(
      'INSERT INTO deck_revisions(rid,presentation_id,status) VALUES ($1,$2,$3)',
      [rid, id, deck.status]
    )
    for (const [i, s] of deck.slides.entries()) {
      const slide = projectSlide({
        schemaVersion: 2,
        slideId: s.id,
        layout: s.layout,
        title: s.title,
        elements: [{ id: 'E1', slot: 'body', type: 'paragraph', text: s.body }],
        visual: s.visual,
      })
      await db.query(
        'INSERT INTO slides(rid,slide_id,position,schema_version,layout,title,elements,notes,visual) VALUES ($1,$2,$3,2,$4,$5,$6,$7,$8)',
        [
          rid,
          s.id,
          i + 1,
          s.layout,
          s.title,
          JSON.stringify(slide.elements),
          s.notes,
          JSON.stringify(slide.visual),
        ]
      )
    }
  }
}
