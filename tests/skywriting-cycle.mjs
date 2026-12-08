// Run inside Chrome. Start/end on natural wraps of the SVG clock, without seeking.
export async function observeSkywriting(svg) {
  const cycle = Number(svg.dataset.cycle)
  const speed = 1 / Number(svg.dataset.secondsPerUnit)
  const scale = Number(svg.dataset.scale)
  const route = svg.querySelector('.audi-skywriting-route')
  const plane = svg.querySelector('.audi-skywriting-plane')
  const smoke = svg.querySelector('.audi-skywriting-smoke')
  const strokes = [...svg.querySelectorAll('[data-sky-letter]')].map(path => ({
    path, id: path.dataset.skyLetter, start: Number(path.dataset.start),
    end: Number(path.dataset.end), length: path.getTotalLength(),
  }))
  const tick = () => new Promise(resolve => requestAnimationFrame(resolve))
  const absolute = () => Number(svg.dataset.frameTime)
  const deadline = performance.now() + (cycle * 2 + 5) * 1000
  const wrap = Math.floor(absolute() / cycle) + 1
  const phases = new Set(), order = new Set(), intervals = []
  let maxPositionPx = 0, maxHeadingDeg = 0, maxReveal = 0, maxLeapPx = 0
  let movingFrames = 0, stoppedFrames = 0, backwardSteps = 0, maxTurnDeg = 0
  let last = null, fullAtHold = false, minFadeOpacity = 1
  while (true) {
    await tick()
    if (performance.now() > deadline) throw Error('SVG clock did not complete a natural loop')
    const clock = absolute(), lap = Math.floor(clock / cycle)
    if (lap < wrap) continue
    if (lap > wrap) break
    const time = clock - lap * cycle, phase = svg.dataset.phase
    phases.add(phase)
    let active = null, amount = 0
    for (const s of strokes) {
      const actual = 1 - Number(s.path.getAttribute('stroke-dashoffset'))
      const expected = Math.min(1, Math.max(0, (time - s.start) / (s.end - s.start)))
      maxReveal = Math.max(maxReveal, Math.abs(actual - expected))
      if (time >= s.start && time < s.end) { active = s; amount = actual; order.add(s.id) }
    }
    if (phase === 'hold') fullAtHold = strokes.every(s => Number(s.path.getAttribute('stroke-dashoffset')) === 0)
    if (phase === 'drawing-fade') minFadeOpacity = Math.min(minFadeOpacity, Number(smoke.getAttribute('opacity')))
    if (phase !== 'draw' && phase !== 'exit') continue
    const path = active?.path ?? route
    const distance = active ? amount * active.length : time * speed
    const expected = path.getPointAtLength(distance)
    const before = path.getPointAtLength(Math.max(0, distance - .1))
    const after = path.getPointAtLength(distance + .1)
    const heading = Math.atan2(after.y - before.y, after.x - before.x) * 180 / Math.PI
    const move = plane.transform.baseVal.getItem(0).matrix
    const angle = plane.transform.baseVal.getItem(1).angle
    const deltaAngle = (a, b) => Math.abs(((a - b + 540) % 360) - 180)
    maxPositionPx = Math.max(maxPositionPx, Math.hypot(expected.x - move.e, expected.y - move.f) * scale)
    maxHeadingDeg = Math.max(maxHeadingDeg, deltaAngle(heading, angle))
    if (last) {
      const dt = clock - last.clock, dx = move.e - last.x, dy = move.f - last.y
      const travelled = Math.hypot(dx, dy)
      intervals.push(dt * 1000)
      movingFrames++
      if (travelled * scale < .01) stoppedFrames++
      maxLeapPx = Math.max(maxLeapPx, (travelled - speed * dt) * scale)
      maxTurnDeg = Math.max(maxTurnDeg, deltaAngle(angle, last.angle))
      if (travelled * scale > .05 && deltaAngle(Math.atan2(dy, dx) * 180 / Math.PI, angle) > 90) backwardSteps++
    }
    last = { clock, x: move.e, y: move.f, angle }
  }
  intervals.sort((a, b) => a - b)
  const percentile = n => intervals[Math.floor((intervals.length - 1) * n)]
  const round = n => Number(n.toFixed(3))
  return {
    word: svg.dataset.word, cycle: round(cycle), written: round(Number(svg.dataset.written)),
    phases: [...phases], strokeOrder: [...order], expectedStrokes: strokes.length,
    fullAtHold, minFadeOpacity: round(minFadeOpacity), movingFrames, stoppedFrames, backwardSteps,
    frameP50ms: round(percentile(.5)), frameP95ms: round(percentile(.95)), maxFrameMs: round(percentile(1)),
    maxPositionPx: round(maxPositionPx), maxHeadingDeg: round(maxHeadingDeg), maxReveal,
    maxLeapPx: round(maxLeapPx), maxTurnDeg: round(maxTurnDeg),
  }
}
