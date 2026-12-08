import { useId, useLayoutEffect, useRef, useState } from "react";
import { hcmusInk, strokes } from "./hcmusArtwork";
import { createSmallPlaneExhaust } from "./smallPlaneExhaust";
import "./login-skywriting.css";

// Flight traces the reference's ink; only these strokes reveal smoke through
// the mask. Transit curves never reveal ink or create connecting lines.
const entry = "M-180 350 C-64 335 103 290 104 280";
const drawingFlight = [entry, ...strokes.flatMap(stroke => [stroke.transit ?? "", stroke.curve])].join(" ");
type Timing = { scale: number; duration: number; written: number; secondsPerUnit: number;
  exitEnd: number; planeGone: number; fadeStart: number; fadeEnd: number;
  planeWidth: number; planeHeight: number; flight: string;
  exit: { x: number; y: number; dx: number; dy: number; distance: number };
  strokes: { start: number; end: number }[] };

export function LoginSkywriting() {
  const svg = useRef<SVGSVGElement>(null);
  const id = `audi-skywriting-${useId().replace(/:/g, "")}`;
  const [timing, setTiming] = useState<Timing | null>(null);
  useLayoutEffect(() => {
    const element = svg.current!;
    function measure() {
      const scale = element.getScreenCTM()?.a ?? 0;
      if (scale <= 0) return;
      const nativePlane = document.querySelector(".audi-login-plane");
      const nativeFlight = document.querySelector(".audi-login-flight");
      if (!nativePlane || !nativeFlight) return;
      const duration = parseFloat(getComputedStyle(nativeFlight).animationDuration);
      const speed = (1.6 * window.innerWidth / duration) * 1.75;
      const secondsPerUnit = scale / speed;
      const length = (data: string) => {
        const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
        path.setAttribute("d", data); return path.getTotalLength();
      };
      let prefix = entry;
      const times = strokes.map(stroke => {
        prefix += " " + (stroke.transit ?? "");
        const start = length(prefix) * secondsPerUnit;
        prefix += " " + stroke.curve;
        return { start, end: length(prefix) * secondsPerUnit };
      });
      const written = length(prefix) * secondsPerUnit;
      const planeWidth = parseFloat(getComputedStyle(nativePlane).width) * .45 / scale;
      const planeHeight = parseFloat(getComputedStyle(nativePlane).height) * .45 / scale;
      const last = strokes[strokes.length - 1];
      const lastPath = document.createElementNS("http://www.w3.org/2000/svg", "path");
      lastPath.setAttribute("d", `M${last.start} ${last.curve}`);
      const lastLength = lastPath.getTotalLength();
      const tip = lastPath.getPointAtLength(lastLength), before = lastPath.getPointAtLength(lastLength - .01);
      const tangent = Math.hypot(tip.x - before.x, tip.y - before.y);
      const ink = document.createElementNS("http://www.w3.org/2000/svg", "path");
      ink.setAttribute("d", hcmusInk); element.querySelector("defs")!.appendChild(ink);
      const distance = ink.getBBox().width * .25; ink.remove();
      const exit = { x: tip.x, y: tip.y, dx: (tip.x - before.x) / tangent, dy: (tip.y - before.y) / tangent, distance };
      const flight = `${drawingFlight} L${exit.x + exit.dx * distance} ${exit.y + exit.dy * distance}`;
      const exitEnd = written + distance * secondsPerUnit;
      const planeGone = exitEnd + .18;
      const fadeStart = planeGone + 3;
      const fadeEnd = fadeStart + 2;
      const next = { scale, duration: fadeEnd, written, secondsPerUnit, exitEnd, planeGone, fadeStart, fadeEnd,
        planeWidth, planeHeight, flight, exit, strokes: times };
      setTiming(previous => JSON.stringify(previous) === JSON.stringify(next) ? previous : next);
    }
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    window.addEventListener("resize", measure);
    return () => { observer.disconnect(); window.removeEventListener("resize", measure); };
  }, []);
  useLayoutEffect(() => {
    if (!timing) return;
    const element = svg.current!;
    const route = element.querySelector<SVGPathElement>(".audi-skywriting-route")!;
    const paths = [...element.querySelectorAll<SVGPathElement>("[data-sky-letter]")];
    const lengths = paths.map(path => path.getTotalLength());
    const plane = element.querySelector<SVGGElement>(".audi-skywriting-plane")!;
    const smoke = element.querySelector<SVGGElement>(".audi-skywriting-smoke")!;
    const exhaust = createSmallPlaneExhaust(element.querySelector<SVGGElement>(".audi-skywriting-exhaust")!,
      timing.scale, timing.planeWidth, timing.planeHeight);
    const set = (node: Element, name: string, value: string) => {
      if (node.getAttribute(name) !== value) node.setAttribute(name, value);
    };
    let frame = 0;
    function draw() {
      // One clock and one committed frame control position, reveal and phases.
      const clock = element.getCurrentTime(), time = clock % timing!.duration;
      let active = -1, progress = 0;
      paths.forEach((path, index) => {
        const { start, end } = timing!.strokes[index];
        const amount = Math.max(0, Math.min(1, (time - start) / (end - start)));
        set(path, "stroke-dashoffset", String(1 - amount));
        set(path, "opacity", time > start ? "1" : "0");
        // A flat advancing front cannot expose ink ahead of the aircraft.
        set(path, "stroke-linecap", amount === 1 ? "round" : "butt");
        if (time >= start && time < end) { active = index; progress = amount; }
      });
      let point: { x: number; y: number }, before: { x: number; y: number }, after: { x: number; y: number };
      if (time < timing!.written) {
        const path = active < 0 ? route : paths[active];
        const distance = active < 0 ? time / timing!.secondsPerUnit : progress * lengths[active];
        point = path.getPointAtLength(distance);
        before = path.getPointAtLength(Math.max(0, distance - .1));
        after = path.getPointAtLength(distance + .1);
      } else {
        const exit = timing!.exit, distance = Math.min(exit.distance, (time - timing!.written) / timing!.secondsPerUnit);
        point = { x: exit.x + exit.dx * distance, y: exit.y + exit.dy * distance };
        before = point; after = { x: point.x + exit.dx, y: point.y + exit.dy };
      }
      const angle = Math.atan2(after.y - before.y, after.x - before.x) * 180 / Math.PI;
      set(plane, "transform", `translate(${point.x} ${point.y}) rotate(${angle})`);
      const planeAlpha = Math.max(0, Math.min(1, (timing!.planeGone - time) / .18));
      plane.style.opacity = String(.85 * planeAlpha);
      set(plane, "visibility", time < timing!.planeGone ? "visible" : "hidden");
      exhaust.update(clock, Math.floor(clock / timing!.duration), point, angle, planeAlpha);
      const smokeAlpha = time <= timing!.fadeStart ? .65 : .65 * (timing!.fadeEnd - time) / 2;
      set(smoke, "opacity", String(smokeAlpha));
      element.dataset.frameTime = String(clock);
      element.dataset.activeStroke = active < 0 ? "" : strokes[active].letter;
      element.dataset.phase = time < timing!.written ? "draw" : time < timing!.exitEnd ? "exit"
        : time < timing!.planeGone ? "plane-fade" : time < timing!.fadeStart ? "hold" : "drawing-fade";
      frame = requestAnimationFrame(draw);
    }
    draw();
    return () => { cancelAnimationFrame(frame); exhaust.dispose(); };
  }, [timing]);
  return <div className="audi-skywriting-layer" aria-hidden="true">
    <svg ref={svg} className="audi-skywriting" viewBox="-119 125 720 300" focusable="false" data-word="HCMUS"
      data-cycle={timing?.duration} data-written={timing?.written} data-fade-start={timing?.fadeStart}
      data-fade-end={timing?.fadeEnd} data-exit-end={timing?.exitEnd} data-plane-gone={timing?.planeGone}
      data-exit-distance={timing?.exit.distance} data-seconds-per-unit={timing?.secondsPerUnit} data-scale={timing?.scale}>
      <defs><path id={id} className="audi-skywriting-route" d={timing?.flight ?? drawingFlight} /></defs>
      {timing && <g key={`${timing.scale}-${timing.duration}`}>
        <defs>
          <radialGradient id={`${id}-exhaust`}>
            <stop offset="0" stopColor="#d8efff" stopOpacity=".65" />
            <stop offset=".4" stopColor="#d8efff" stopOpacity=".4" />
            <stop offset="1" stopColor="#d8efff" stopOpacity="0" />
          </radialGradient>
          {/* Assign intersections to their later stroke, preventing early leaks. */}
          {strokes.map((stroke, index) => <mask key={stroke.letter} id={`${id}-owner-${index}`}
            maskUnits="userSpaceOnUse" x="95" y="155" width="295" height="240" style={{ maskType: "luminance" }}>
            <rect x="95" y="155" width="295" height="240" fill="white" />
            {strokes.slice(index + 1).map(later => <path key={later.letter} d={`M${later.start} ${later.curve}`}
              fill="none" stroke="black" strokeWidth={later.width} strokeLinecap="round" strokeLinejoin="round" />)}
          </mask>)}
          <mask id={`${id}-ink`} maskUnits="userSpaceOnUse" x="95" y="155" width="295" height="240"
          style={{ maskType: "alpha" }}>
          {strokes.map((stroke, index) => <path key={stroke.letter} data-sky-letter={stroke.letter}
            data-start={timing.strokes[index].start} data-end={timing.strokes[index].end}
            d={`M${stroke.start} ${stroke.curve}`} fill="none" stroke="white" strokeWidth={stroke.width}
            strokeLinecap="butt" strokeLinejoin="round" pathLength="1" strokeDasharray="1 1" strokeDashoffset="1"
            opacity="0" mask={`url(#${id}-owner-${index})`} />)}
        </mask></defs>
        <g className="audi-skywriting-smoke" fill="none" stroke="#d8efff" strokeWidth="2.2"
          strokeLinecap="round" strokeLinejoin="round" opacity=".65">
          <path className="audi-skywriting-ink" d={hcmusInk} fill="#d8efff" stroke="none" fillRule="evenodd" mask={`url(#${id}-ink)`} />
        </g>
        <g className="audi-skywriting-exhaust" fill={`url(#${id}-exhaust)`} pointerEvents="none" aria-hidden="true" />
        <g className="audi-skywriting-plane" visibility="hidden">
          <svg x={-timing.planeWidth / 2} y={-timing.planeHeight / 2}
            width={timing.planeWidth} height={timing.planeHeight} viewBox="0 0 50 40" focusable="false">
            <path fill="#f7fbff" d="M48.2 20c0-1.28-2.2-1.89-5.86-2.06l-15.8-.78L14.05 2.54c-1.27-1.55-3.59-1.2-3.23.81l5.08 13.41-9.7-.49-3.88-5.2C1.37 9.86-.17 10.43.22 12.01l2.17 8L.22 28c-.39 1.58 1.15 2.15 2.1.94l3.88-5.2 9.7-.49-5.08 13.41c-.36 2.01 1.96 2.36 3.23.81l12.49-14.62 15.8-.78c3.66-.17 5.86-.78 5.86-2.06z" />
            <path fill="#dceaff" opacity=".66" d="M27 17.2 14.5 3.3l5 14.1Zm0 5.6L14.5 36.7l5-14.1Z" />
          </svg>
        </g>
      </g>}
    </svg>
  </div>;
}
