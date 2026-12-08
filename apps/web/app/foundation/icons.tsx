// Path geometry from the approved classroom icon set.
const paths = {
  trash: 'M3 6h18 M9 6V3h6v3 M6 6l1 15h10l1-15 M10 10v7 M14 10v7',
  send: 'm3 10 18-7-7 18-3-8z M11 13 21 3',
  settings:
    'M10 3h4l.6 2.4 1.6.9 2.4-.6 2 3.4-1.8 1.8v1.9l1.8 1.8-2 3.4-2.4-.6-1.6.9L14 21h-4l-.6-2.7-1.6-.9-2.4.6-2-3.4 1.8-1.8v-1.9L3.4 9.1l2-3.4 2.4.6 1.6-.9z M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  plus: 'M12 4v16 M4 12h16',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0 M15 15l6 6',
  room: 'M3 8 12 3l9 5-9 5z M3 12l9 5 9-5 M3 16l9 5 9-5',
  people:
    'M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2 M14 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M17 4a4 4 0 0 1 0 7 M21 21v-2a4 4 0 0 0-3-3.8',
  exit: 'M10 5H5v14h5 M13 8l4 4-4 4 M8 12h12',
  slides: 'M3 4h18v13H3z M8 21l4-4 4 4 M12 17v4',
  chat: 'M21 11a8 8 0 0 1-8 8H8l-5 3 1.4-6A8 8 0 0 1 3 11a9 9 0 1 1 18 0z M8 10h8 M8 14h5',
  quiz: 'M9 4H5v17h14V4h-4 M9 3h6v4H9z M8 14l2 2 5-5',
  lock: 'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3 M12 14v3',
  left: 'm14 6-6 6 6 6',
  right: 'm10 6 6 6-6 6',
  close: 'm6 6 12 12 M18 6 6 18',
  full: 'M8 3H3v5 M16 3h5v5 M21 16v5h-5 M3 16v5h5',
  shrink: 'M3 8h5V3 M21 8h-5V3 M16 21v-5h5 M8 21v-5H3',
  book: 'M3 4c4-1 6 0 9 2 3-2 5-3 9-2v14c-4-1-6 0-9 2-3-2-5-3-9-2z M12 6v14',
  arrow: 'M4 12h15 m-6-6 6 6-6 6',
  signal: 'M4 19v-3 M9 19v-7 M14 19V8 M19 19V4',
  qr: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h3v3h4v4h-4 M14 20v1',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  clock: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0 M12 6v6l4 2',
  chart: 'M3 3v18h18 M7 15h5 M7 10h11 M7 6h8',
  down: 'm6 9 6 6 6-6',
  grid: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  user: 'M18 21v-2a5 5 0 0 0-5-5h-2a5 5 0 0 0-5 5v2 M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  notes: 'M4 3h16v18H4z M8 8h8 M8 12h8 M8 16h4',
  layers: 'M3 7l9-4 9 4-9 4z M3 12l9 4 9-4 M3 17l9 4 9-4',
  spark: 'M12 2l2 7 7 3-7 2-2 8-2-8-7-2 7-3z',
  radio:
    'M8.5 8a6 6 0 0 0 0 8 M15.5 8a6 6 0 0 1 0 8 M5 5a10 10 0 0 0 0 14 M19 5a10 10 0 0 1 0 14 M13.5 12a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0',
  sort: 'M4 6h16 M4 12h11 M4 18h7',
  panel: 'M3 4h18v16H3z M14 4v16',
  copy: 'M8 8h13v13H8z M3 16V3h13',
}
export type IconName = keyof typeof paths
export function Icon({ name }: { name: IconName }) {
  return (
    <svg
      className="uf-icon icon"
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  )
}
