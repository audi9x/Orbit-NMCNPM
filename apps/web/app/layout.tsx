import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { Metadata } from 'next'
import './style.css'
import './foundation/foundation.css'
import './foundation/rooms.css'
import './foundation/discussion.css'
import './quiz/quiz.css'

function approvedCssHref() {
  for (const candidate of [
    resolve(process.cwd(), '.local/approved-css-hash.txt'),
    resolve(process.cwd(), 'apps/web/.local/approved-css-hash.txt'),
  ]) {
    if (existsSync(candidate)) {
      const hash = readFileSync(candidate, 'utf8').trim()
      if (hash) return '/classroom/approved.css?v=' + hash
    }
  }
  for (const cssPath of [
    resolve(process.cwd(), 'public/classroom/approved.css'),
    resolve(process.cwd(), 'apps/web/public/classroom/approved.css'),
  ]) {
    if (existsSync(cssPath)) {
      const hash = createHash('sha256').update(readFileSync(cssPath)).digest('hex').slice(0, 12)
      return '/classroom/approved.css?v=' + hash
    }
  }
  return '/classroom/approved.css'
}

const approvedStylesheet = approvedCssHref()

export const metadata: Metadata = {
  title: 'Orbit · Giảng đường',
  description: 'Trình chiếu và theo dõi bài giảng trong lớp.',
}
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi">
      <head>
        <link rel="stylesheet" href={approvedStylesheet} />
      </head>
      <body>{children}</body>
    </html>
  )
}
