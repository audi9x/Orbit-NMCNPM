import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { newObject, newSlide } from '@classroom/slides'

process.env.TEACHER_ORIGIN ??= 'http://localhost:4100'
process.env.CLASS_ORIGIN ??= 'http://127.0.0.1:4100'

const { Sessions } = await import('../apps/api/dist/session.js')

test('Sessions.start validates revision input and treats null or omitted rid idempotently', async () => {
  const existingSid = randomUUID()
  const requestId = randomUUID()
  let txCount = 0
  const client = {
    query: async (sql) => {
      if (sql.includes('pg_advisory_xact_lock')) return { rows: [], rowCount: 1 }
      if (sql.includes('FROM presentation_sessions s JOIN deck_revisions r')) {
        return {
          rowCount: 1,
          rows: [
            {
              sid: existingSid,
              rid: 'rev-sealed-01',
              class_id: null,
              allow_guests: true,
              presentation_id: 'deck-01',
            },
          ],
        }
      }
      throw new Error('Unexpected SQL: ' + sql)
    },
  }
  const db = {
    pool: client,
    transaction: async (fn) => {
      txCount++
      return fn(client)
    },
  }
  const identity = {
    teacher: async () => 'teacher-01',
  }
  const sessions = new Sessions(db, identity)
  const req = { headers: { host: 'localhost:4100', origin: 'http://localhost:4100' } }

  for (const badRid of ['', '   ', 'bad\0rid', 'r'.repeat(121), 123, { rid: 'x' }, ['rev-1']]) {
    await assert.rejects(
      sessions.start(req, 'deck-01', requestId, badRid),
      (err) => err.status === 400 && err.message === 'INVALID_REVISION'
    )
  }
  assert.equal(txCount, 0)

  assert.deepEqual(await sessions.start(req, 'deck-01', requestId, null), { sid: existingSid })
  assert.deepEqual(await sessions.start(req, 'deck-01', requestId, undefined), { sid: existingSid })
  assert.deepEqual(await sessions.start(req, 'deck-01', requestId, 'rev-sealed-01'), {
    sid: existingSid,
  })

  await assert.rejects(
    sessions.start(req, 'deck-01', requestId, 'rev-other-02'),
    (err) => err.status === 409 && err.message === 'IDEMPOTENCY_CONFLICT'
  )
})

test('Sessions.readSlide validates slideId before querying session_published_slides', async () => {
  const sid = randomUUID()
  const executedSql = []
  const client = {
    query: async (sql) => {
      executedSql.push(sql)
      if (sql.includes('FROM presentation_sessions s JOIN deck_revisions r')) {
        return {
          rowCount: 1,
          rows: [
            {
              sid,
              rid: 'rev-1',
              creator_id: 'teacher-01',
              presentation_title: 'Bài giảng',
              current_slide_id: 'S1',
              join_code: 'JOIN1',
              status: 'Active',
              qr_visible: true,
              control_version: 1,
              presenter_rev: 1,
              guest_rev: 1,
              projector_rev: 1,
            },
          ],
        }
      }
      throw new Error('Unexpected SQL: ' + sql)
    },
  }
  const db = {
    pool: client,
    transaction: async (fn) => fn(client),
  }
  const identity = {
    viewer: async () => ({ role: 'guest', key: 'participant-01', expiresAt: null }),
  }
  const sessions = new Sessions(db, identity)
  const req = { headers: { host: '127.0.0.1:4100' } }

  await assert.rejects(
    sessions.readSlide(req, sid, 'S1\0injected', 'guest'),
    (err) => err.status === 400 && err.message === 'INVALID_SLIDE'
  )
  assert.ok(
    !executedSql.some((sql) => sql.includes('session_published_slides')),
    'Must not query session_published_slides with invalid slideId'
  )
})

test('Sessions.readMedia rejects non-UUID assets before transaction and matches asset UUID case-insensitively', async () => {
  const sid = randomUUID()
  const upperAsset = randomUUID().toUpperCase()
  const lowerAsset = upperAsset.toLowerCase()
  const slideRow = newSlide('Kiến trúc', 'waves', 1, 'S1', randomUUID())
  const img = newObject('image', randomUUID())
  img.asset = upperAsset
  img.alt = 'Sơ đồ'
  slideRow.visual.objects.push(img)

  let txCount = 0
  let mediaQueryParams = null
  const pngBytes = Buffer.from([0x89, 0x50, 0x4e, 0x47])

  const client = {
    query: async (sql, params) => {
      if (sql.includes('FROM presentation_sessions s JOIN deck_revisions r')) {
        return {
          rowCount: 1,
          rows: [
            {
              sid,
              rid: 'rev-1',
              creator_id: 'teacher-01',
              presentation_title: 'Kiến trúc',
              current_slide_id: 'S1',
              join_code: 'JOIN1',
              status: 'Active',
              qr_visible: true,
              control_version: 1,
              presenter_rev: 1,
              guest_rev: 1,
              projector_rev: 1,
            },
          ],
        }
      }
      if (sql.includes('FROM session_published_slides')) {
        return { rowCount: 1, rows: [{ '?column?': 1 }] }
      }
      if (sql.includes('FROM slides WHERE rid=$1 AND slide_id=$2')) {
        return {
          rowCount: 1,
          rows: [
            {
              schemaVersion: 3,
              slideId: 'S1',
              layout: slideRow.layout,
              title: slideRow.title,
              elements: slideRow.elements,
              visual: slideRow.visual,
            },
          ],
        }
      }
      if (sql.includes('FROM presentation_media m')) {
        mediaQueryParams = params
        return { rowCount: 1, rows: [{ bytes: pngBytes, mime: 'image/png' }] }
      }
      throw new Error('Unexpected SQL: ' + sql)
    },
  }

  const db = {
    pool: client,
    transaction: async (fn) => {
      txCount++
      return fn(client)
    },
  }
  const identity = {
    viewer: async () => ({ role: 'guest', key: 'participant-01', expiresAt: null }),
  }
  const sessions = new Sessions(db, identity)
  const req = { headers: { host: '127.0.0.1:4100' } }

  await assert.rejects(
    sessions.readMedia(req, sid, 'S1', 'guest', 'not-a-valid-uuid'),
    (err) => err.status === 400 && err.message === 'INVALID_ID'
  )
  assert.equal(txCount, 0)

  const media = await sessions.readMedia(req, sid, 'S1', 'guest', lowerAsset)
  assert.equal(media.mime, 'image/png')
  assert.deepEqual(media.bytes, pngBytes)
  assert.deepEqual(mediaQueryParams, [sid, lowerAsset])

  const mediaFromUpperParam = await sessions.readMedia(req, sid, 'S1', 'guest', upperAsset)
  assert.equal(mediaFromUpperParam.mime, 'image/png')
  assert.deepEqual(mediaQueryParams, [sid, lowerAsset])
})