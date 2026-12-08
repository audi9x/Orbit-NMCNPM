import { publicOrigin } from '/preview-origin.js'
import { room, changeRoom, params, escape } from './model.js'
import { demoStudents, makeSlide, themes } from './product-data.js'
function portableRoom() {
  const id = params.get('session')
  if (
    !id ||
    id === 'classroom-1024' ||
    room().instance === id ||
    !params.has('lesson')
  )
    return
  const size = Math.min(50, Math.max(0, parseInt(params.get('size'), 10) || 0))
  let card
  try {
    card = JSON.parse(params.get('card') || 'null')
  } catch {}
  const number =
    Number.isInteger(card?.[0]) && card[0] > 0 && card[0] <= 200 ? card[0] : 1
  const theme = Object.hasOwn(themes, card?.[1]) ? card[1] : 'space',
    title = String(card?.[2] || params.get('lesson')).slice(0, 100),
    body = String(card?.[3] || '').slice(0, 120)
  const shareSlide = makeSlide(title, body),
    deck = {
      title: params.get('lesson'),
      theme,
      subject: themes[theme][0],
      slides: Array(number).fill(null),
      notes: {}
    }
  deck.slides[number - 1] = shareSlide
  changeRoom({
    portable: true,
    deckSnapshot: deck,
    instance: id,
    code: params.get('code') || '1024',
    deckTitle: params.get('lesson'),
    className: params.get('group') || '',
    classId: params.has('group') ? 'demo-class' : '',
    eligible: demoStudents(size),
    rosterUnavailable: params.has('group') && !params.has('size'),
    allowGuests: params.get('guests') !== '0',
    live: number,
    published: [number],
    qr: true,
    quiz: 'idle',
    guestResults: false,
    overlay: '',
    ended: false
  })
}
function invitation(r = room()) {
  if (!publicOrigin) return null
  const u = new URL('/', publicOrigin)
  u.searchParams.set('view', 'join')
  u.searchParams.set('session', r.instance)
  if (r.deckTitle) {
    u.searchParams.set('lesson', r.deckTitle)
    u.searchParams.set('code', r.code)
    u.searchParams.set('guests', r.allowGuests === false ? '0' : '1')
    if (r.classId) {
      u.searchParams.set('group', r.className)
      // A portable mockup can reconstruct only the built-in sample, never an imported class from its size.
      const rows = r.eligible
      if (!r.rosterUnavailable && Array.isArray(rows) && rows.length <= 50) {
        const sample = demoStudents(rows.length)
        if (
          rows.every(
            (row, i) =>
              row.code === sample[i].code && row.name === sample[i].name
          )
        )
          u.searchParams.set('size', String(rows.length))
      }
    }
  }
  const live = r.deckSnapshot?.slides[r.live - 1]
  if (live)
    u.searchParams.set(
      'card',
      JSON.stringify([
        r.live,
        r.deckSnapshot.theme,
        live.title.slice(0, 55),
        (live.elements.find((e) => e.type === 'paragraph')?.text || '').slice(
          0,
          65
        )
      ])
    )
  return u
}
function qrImage(r = room()) {
  const link = invitation(r)
  return link
    ? `<img class="join-qr" src="/join-qr.png${escape(link.search)}" alt="QR tham gia phòng ${escape(r.code || '1024')}">`
    : '<small>Chưa có địa chỉ LAN để chia sẻ.</small>'
}
export { portableRoom, invitation, qrImage }
