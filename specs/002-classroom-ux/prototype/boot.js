const view = new URLSearchParams(location.search).get('view')
const studio = [
  'dashboard',
  'editor',
  'ai',
  'pptx',
  'classes',
  'excel',
  'roster',
  'results',
  'sessions'
]
if (studio.includes(view)) await import('./teacher.js')
else await import('./app.js')
