import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

export async function captureUX(page, name, metrics) {
  const dir = process.env.UI_CAPTURE_DIR
  if (!dir) return
  await mkdir(dir, { recursive: true })
  await page.screenshot({ path: join(dir, name + '.png'), animations: 'disabled' })
  if (metrics) await writeFile(join(dir, name + '.json'), JSON.stringify(metrics, null, 2))
}
