// Decorative exhaust only; the caller owns flight, drawing and their clock.
export function createSmallPlaneExhaust(layer: SVGGElement, scale: number, planeWidth: number, planeHeight: number) {
  const lifetime = 1.6, interval = 1 / 75;
  const particles = Array.from({ length: 128 }, () => {
    const node = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    node.setAttribute("visibility", "hidden"); layer.appendChild(node);
    return { node, born: -Infinity, x: 0, y: 0, dx: 1, dy: 0, strength: 0, phase: 0 };
  });
  let next = 0, previousTime = -Infinity, previousCycle = -1, lastEmission = -Infinity;
  const pixel = 1 / scale, unit = Math.min(planeWidth / 50, planeHeight / 40);
  return {
    update(clock: number, cycle: number, point: { x: number; y: number }, angle: number, planeAlpha: number) {
      // Seeks, resizes and hidden-tab gaps must not draw a catch-up trail.
      if (cycle !== previousCycle || clock < previousTime || clock - previousTime > .2) {
        particles.forEach(p => { p.born = -Infinity; p.node.setAttribute("visibility", "hidden"); });
        lastEmission = -Infinity;
      }
      previousTime = clock; previousCycle = cycle;
      const radians = angle * Math.PI / 180, dx = Math.cos(radians), dy = Math.sin(radians);
      // Exact tail-centre of the existing SVG, including preserveAspectRatio.
      const tailX = (2.39 - 25) * unit, tailY = (20.01 - 20) * unit;
      const x = point.x + tailX * dx - tailY * dy, y = point.y + tailX * dy + tailY * dx;
      layer.dataset.tailX = String(x); layer.dataset.tailY = String(y);
      if (planeAlpha > 0 && clock - lastEmission >= interval) {
        const p = particles[next]; next = (next + 1) % particles.length;
        Object.assign(p, { born: clock, x, y, dx, dy, strength: planeAlpha, phase: next * 2.399963 });
        p.node.dataset.born = String(clock);
        p.node.dataset.originX = String(x); p.node.dataset.originY = String(y);
        p.node.dataset.headingX = String(dx); p.node.dataset.headingY = String(dy);
        lastEmission = clock; layer.dataset.emittedAt = String(clock);
      }
      let count = 0;
      for (const p of particles) {
        const age = clock - p.born;
        if (age < 0 || age >= lifetime) { p.node.setAttribute("visibility", "hidden"); continue; }
        const fraction = age / lifetime;
        // Curl across the recorded heading; drift backwards, never extrapolate ahead.
        const curl = Math.sin(age * 4 + p.phase) * fraction * 1.3 * pixel;
        const back = age * 1.1 * pixel;
        p.node.setAttribute("cx", String(p.x - p.dx * back - p.dy * curl));
        p.node.setAttribute("cy", String(p.y - p.dy * back + p.dx * curl));
        p.node.setAttribute("r", String((1.25 + fraction * 2) * pixel));
        p.node.setAttribute("opacity", String(.23 * p.strength * Math.pow(1 - fraction, 1.7)));
        p.node.setAttribute("visibility", "visible");
        p.node.dataset.age = String(age); count++;
      }
      layer.dataset.count = String(count); layer.dataset.frameTime = String(clock);
    },
    dispose() { particles.forEach(p => p.node.remove()); },
  };
}
