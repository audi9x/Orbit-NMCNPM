import { createRoot } from 'react-dom/client'
import { StudentField } from '../../apps/web/app/join/student-field'

// Isolated component fixture. No data or route from this file enters the Next export.
async function lookup(prefix: string, signal: AbortSignal) {
  const response = await fetch('/test-roster?q=' + encodeURIComponent(prefix), {
    signal,
  })
  if (!response.ok) throw Error('lookup failed')
  return response.json()
}
createRoot(document.getElementById('root')!).render(
  <StudentField lookup={lookup} />
)
