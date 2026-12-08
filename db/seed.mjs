import { pathToFileURL } from 'node:url'
import pg from 'pg'
import { seedClassroom } from './seed-classroom.mjs'
import passwords from '../apps/api/src/password.cjs'
import { localDatabaseUrl } from '../scripts/database.mjs'

const slides = [
  [
    'S1',
    'title',
    'TicketBox',
    'Từ ghế trống đến vé đã xác nhận.',
    'Mời lớp hình dung hai người cùng chọn một ghế.',
  ],
  [
    'S2',
    'content',
    'Chọn một ghế trống',
    'An và Bình cùng nhìn thấy ghế A5 trên sơ đồ rạp.',
    'Hỏi lớp vì sao màn hình của hai người giống nhau.',
  ],
  [
    'S3',
    'content',
    'Hai yêu cầu cùng lúc',
    'Mỗi khách gửi yêu cầu giữ ghế tại một thời điểm khác nhau.',
    'Dừng để thảo luận thứ tự xử lý.',
  ],
  [
    'S4',
    'content',
    'Khi nào A5 được giữ?',
    'Gửi yêu cầu giữ ghế.|Chờ hệ thống xác nhận.',
    'Gợi ý riêng: phân biệt yêu cầu và lần ghi thành công.',
  ],
  [
    'S5',
    'content',
    'Thời hạn giữ ghế',
    'Đồng hồ đếm ngược bắt đầu sau khi hệ thống xác nhận.',
    'Liên hệ với lúc ghế trở lại trạng thái trống.',
  ],
  [
    'S6',
    'content',
    'Từ ghế giữ đến vé',
    'Kiểm tra quyền giữ ghế trước khi xác nhận vé.',
    'Mời sinh viên tóm tắt bằng một câu.',
  ],
]
export async function seed(url, email, password) {
  const mode = process.env.NODE_ENV
  if (mode !== 'development' && mode !== 'test')
    throw Error('Demo seed requires NODE_ENV=development or an isolated test environment.')
  const normalizedEmail = email?.trim().toLowerCase()
  const minimumLength = mode === 'development' ? 6 : 12
  if (
    !url ||
    !normalizedEmail ||
    normalizedEmail.length > 254 ||
    typeof password !== 'string' ||
    password.length < minimumLength ||
    password.length > 512
  )
    throw Error('Check DATABASE_URL, DEMO_EMAIL and DEMO_PASSWORD for the selected environment.')
  const db = new pg.Client({ connectionString: url })
  await db.connect()
  try {
    await db.query('BEGIN')
    // Serialize first-time seeds as well as later changes to the same demo owner.
    await db.query('SELECT pg_advisory_xact_lock(58051002)')
    const { rows } = await db.query('SELECT password_hash FROM users WHERE user_id=$1 FOR UPDATE', [
      'demo-owner',
    ])
    const currentHash = rows[0]?.password_hash
    const nextHash =
      currentHash && (await passwords.verifyPassword(password, currentHash))
        ? currentHash
        : await passwords.hashPassword(password)
    await db.query(
      `INSERT INTO users (user_id, email, password_hash) VALUES ($1, $2, $3)
       ON CONFLICT (user_id) DO UPDATE SET email=excluded.email, password_hash=excluded.password_hash
       WHERE (users.email, users.password_hash) IS DISTINCT FROM (excluded.email, excluded.password_hash)`,
      ['demo-owner', normalizedEmail, nextHash]
    )
    await db.query('INSERT INTO presentations VALUES ($1,$2,$3) ON CONFLICT DO NOTHING', [
      'ticketbox',
      'demo-owner',
      'TicketBox',
    ])
    await db.query('INSERT INTO deck_revisions VALUES ($1,$2,$3) ON CONFLICT DO NOTHING', [
      'ticketbox-v1',
      'ticketbox',
      'Sealed',
    ])
    for (const [i, [id, layout, title, body, notes]] of slides.entries()) {
      const el = body.includes('|')
        ? {
            id: 'E1',
            type: 'bullets',
            slot: 'body',
            items: body.split('|').map((text) => ({ level: 0, text })),
          }
        : { id: 'E1', type: 'paragraph', slot: 'body', text: body }
      await db.query('INSERT INTO slides VALUES ($1,$2,$3,1,$4,$5,$6,$7) ON CONFLICT DO NOTHING', [
        'ticketbox-v1',
        id,
        i + 1,
        layout,
        title,
        JSON.stringify([el]),
        notes,
      ])
    }
    await seedClassroom(db)
    await db.query('COMMIT')
  } catch (e) {
    await db.query('ROLLBACK')
    if (e.code === '23505' && e.constraint === 'users_email_key')
      throw Error('The configured demo email belongs to a different account.')
    throw e
  } finally {
    await db.end()
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const url =
    process.env.DATABASE_URL ||
    (process.env.NODE_ENV === 'development'
      ? localDatabaseUrl(Number(process.env.LOCAL_PG_PORT), process.env.LOCAL_PG_PASSWORD)
      : undefined)
  await seed(url, process.env.DEMO_EMAIL, process.env.DEMO_PASSWORD)
}
