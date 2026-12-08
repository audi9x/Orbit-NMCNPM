import { createHash } from 'node:crypto'
import { access, mkdir, readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'

const output = fileURLToPath(
  new URL('../apps/web/public/classroom/', import.meta.url)
)
for (const name of ['approved.css', 'saturn.webp', 'stars.svg'])
  await access(join(output, name))

const approvedCss = await readFile(join(output, 'approved.css'), 'utf8')
const hash = createHash('sha256').update(approvedCss).digest('hex').slice(0, 12)
const cacheDir = fileURLToPath(
  new URL('../apps/web/.local/', import.meta.url)
)
await mkdir(cacheDir, { recursive: true })
await writeFile(join(cacheDir, 'approved-css-hash.txt'), hash + '\n')
