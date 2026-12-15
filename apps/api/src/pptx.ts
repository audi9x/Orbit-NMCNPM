import {
  HttpException,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common'
import { spawn } from 'node:child_process'
import { resolve } from 'node:path'
import { existsSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import {
  assetId,
  newSlide,
  projectSlide,
  type CanvasObject,
  type DraftSlide,
  type IntakeWarning,
} from '@classroom/slides'
const limit = 20 * 1024 * 1024
export type IntakeMedia = { asset: string; mime: string; bytes: Buffer }
export type Converted = {
  title: string
  slides: DraftSlide[]
  warnings: IntakeWarning[]
  media: IntakeMedia[]
}
export function convertPptx(
  data: Buffer,
  filename: string,
  signal?: AbortSignal
): Promise<Converted> {
  if (
    !Buffer.isBuffer(data) ||
    !data.length ||
    data.length > limit ||
    !/^.{1,200}\.pptx$/iu.test(filename) ||
    !data.subarray(0, 4).equals(Buffer.from([80, 75, 3, 4]))
  )
    throw new UnprocessableEntityException('PPTX_INVALID')
  const windows = process.platform === 'win32'
  const venv = resolve(windows ? '.tools/pptx/Scripts/python.exe' : '.tools/pptx/bin/python')
  const exe =
    process.env.PPTX_PYTHON?.trim() || (existsSync(venv) ? venv : windows ? 'python' : 'python3')
  return new Promise((ok, fail) => {
    const child = spawn(exe, ['-I', '-B', resolve('scripts/pptx/worker.py')], {
      windowsHide: true,
      stdio: ['pipe', 'pipe', 'ignore'],
      env: { SystemRoot: process.env.SystemRoot, PATH: process.env.PATH, LANG: 'C.UTF-8' },
    })
    const chunks: Buffer[] = []
    let length = 0,
      error = ''
    const stop = (reason: string) => {
      error = reason
      child.kill()
    }
    const abort = () => stop('INTAKE_CANCELLED')
    const timer = setTimeout(() => stop('PPTX_TIMEOUT'), 30000)
    signal?.addEventListener('abort', abort, { once: true })
    if (signal?.aborted) abort()
    child.stdin.on('error', () => {})
    child.stdin.end(data)
    child.stdout.on('data', (chunk: Buffer) => {
      length += chunk.length
      if (length > 26 * 1024 * 1024) stop('PPTX_LIMIT')
      else chunks.push(chunk)
    })
    child.on('error', () => {
      error = 'PPTX_RUNTIME'
    })
    child.on('close', (code) => {
      clearTimeout(timer)
      signal?.removeEventListener('abort', abort)
      try {
        if (error || code !== 0) throw new ServiceUnavailableException(error || 'PPTX_RUNTIME')
        const v = JSON.parse(Buffer.concat(chunks).toString('utf8'))
        if (v.error)
          throw new UnprocessableEntityException(
            ['PPTX_LIMIT', 'PPTX_UNSAFE', 'PPTX_EXTERNAL', 'PPTX_NO_TEXT'].includes(v.error)
              ? v.error
              : 'PPTX_INVALID'
          )
        if (
          typeof v.title !== 'string' ||
          !v.title.trim() ||
          v.title.length > 120 ||
          v.title.includes('\0') ||
          !Array.isArray(v.slides) ||
          !v.slides.length ||
          v.slides.length > 100 ||
          !Array.isArray(v.media) ||
          !Array.isArray(v.warnings)
        )
          throw Error()
        const media: IntakeMedia[] = v.media.map((m: any) => {
          const bytes = Buffer.from(m.bytes, 'base64')
          if (
            !assetId.test(m.asset) ||
            !['image/png', 'image/jpeg'].includes(m.mime) ||
            bytes.length > 4194304 ||
            bytes.length < 16
          )
            throw Error()
          return { asset: m.asset, mime: m.mime, bytes }
        })
        const assets = new Set(media.map((m) => m.asset))
        if (assets.size !== media.length) throw Error()
        const slides: DraftSlide[] = v.slides.map((vSlide: any, i: number) => {
          if (
            !vSlide ||
            typeof vSlide.title !== 'string' ||
            !vSlide.title.trim() ||
            vSlide.title.length > 300 ||
            vSlide.title.includes('\0') ||
            typeof vSlide.notes !== 'string' ||
            vSlide.notes.length > 32000 ||
            vSlide.notes.includes('\0')
          )
            throw Error()
          const s = newSlide(v.title, 'geometry', i + 1, randomUUID(), randomUUID())
          s.title = vSlide.title
          s.notes = vSlide.notes
          s.visual = {
            ...s.visual,
            template: 'sheet',
            theme: 'geometry',
            subject: '',
            deckTitle: v.title,
            number: i + 1,
            background: vSlide.background,
            objects: vSlide.objects,
            ...(vSlide.titleObject ? { titleObject: vSlide.titleObject } : {}),
          }
          if (
            !Array.isArray(vSlide.objects) ||
            vSlide.objects.some((o: CanvasObject) => o.type === 'image' && !assets.has(o.asset))
          )
            throw Error()
          projectSlide(s)
          return s
        })
        ok({ title: v.title, slides, warnings: v.warnings, media })
      } catch (e) {
        fail(e instanceof HttpException ? e : new UnprocessableEntityException('PPTX_INVALID'))
      }
    })
  })
}
