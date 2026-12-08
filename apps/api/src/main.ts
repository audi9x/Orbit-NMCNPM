import 'reflect-metadata'
import { ArgumentsHost, Catch, HttpException, Module } from '@nestjs/common'
import { BaseExceptionFilter, HttpAdapterHost, NestFactory } from '@nestjs/core'
import express from 'express'
import { resolve } from 'node:path'
import { access, classOrigin, cookie, teacherOrigin } from './config'
import { isIP } from 'node:net'
import { Database } from './database'
import { Identity } from './identity'
import { Sessions } from './session'
import { ClassroomHttp } from './http'
import { realtime } from './realtime'
import { Authoring } from './authoring'
import { AuthoringHttp } from './authoring-http'
import { Classes } from './classes'
import { ClassesHttp } from './classes-http'
import { Discussion } from './discussion'
import { DiscussionHttp } from './discussion-http'
import { QuizLibraryService } from './quiz-library'
import { QuizLive } from './quiz-live'
import { QuizReports } from './quiz-reports'
import { QuizExport } from './quiz-export'
import { QuizHttp } from './quiz-http'
import { IntakeService } from './intake'
import { IntakeHttp } from './intake-http'

@Catch(HttpException)
class RateLimitHeaderFilter extends BaseExceptionFilter {
  override catch(exception: HttpException, host: ArgumentsHost) {
    if (exception.getStatus() === 429) {
      const res = host.switchToHttp().getResponse<express.Response>()
      if (res && !res.headersSent && !res.getHeader('Retry-After')) {
        const payload = exception.getResponse() as { retryAfterSeconds?: unknown }
        const seconds =
          typeof payload === 'object' && payload !== null && Number.isFinite(Number(payload.retryAfterSeconds))
            ? Math.max(1, Math.ceil(Number(payload.retryAfterSeconds)))
            : 60
        res.setHeader('Retry-After', String(seconds))
      }
    }
    super.catch(exception, host)
  }
}

@Module({ providers: [Database, Identity], exports: [Database, Identity] })
class IdentityModule {}
@Module({
  imports: [IdentityModule],
  providers: [
    Sessions,
    Authoring,
    Classes,
    Discussion,
    QuizLibraryService,
    QuizLive,
    QuizReports,
    QuizExport,
    IntakeService,
  ],
  controllers: [ClassroomHttp, AuthoringHttp, ClassesHttp, DiscussionHttp, QuizHttp, IntakeHttp],
})
class SessionModule {}

function preAuthLargeBody(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
) {
  if (req.method !== 'POST') return next()
  try {
    access(req, 'teacher', true)
  } catch {
    return res.status(403).json({ message: 'WRONG_ORIGIN', statusCode: 403 })
  }
  if (!cookie(req, 'presenter')) {
    return res.status(401).json({ message: 'LOGIN_REQUIRED', statusCode: 401 })
  }
  next()
}

async function main() {
  const app = await NestFactory.create(SessionModule, {
    logger: ['error', 'warn'],
    bodyParser: false,
  })
  app.useGlobalFilters(new RateLimitHeaderFilter(app.get(HttpAdapterHost).httpAdapter))
  const cloudflareLoopback = process.env.ORBIT_CLOUDFLARE_LOOPBACK === '1'
  if (cloudflareLoopback) {
    if (
      process.env.BIND_HOST !== '127.0.0.1' ||
      [teacherOrigin, classOrigin].some((o) => o.protocol !== 'https:')
    ) {
      throw Error('Cloudflare ingress requires loopback and two HTTPS origins')
    }
    app.getHttpAdapter().getInstance().set('trust proxy', 'loopback')
  }

  const attempts = new Map<string, { count: number; until: number }>()
  const sweep = setInterval(() => {
    const now = Date.now()
    for (const [key, bucket] of attempts) if (bucket.until <= now) attempts.delete(key)
  }, 60000)
  sweep.unref()

  const teacherHost = teacherOrigin.host.toLowerCase()
  const classHost = classOrigin.host.toLowerCase()
  app.use((req: express.Request, res: express.Response, next: express.NextFunction) => {
    const host = req.headers.host?.toLowerCase()
    if (host !== teacherHost && host !== classHost) return res.sendStatus(403)
    if (cloudflareLoopback) {
      // Only the loopback connector is trusted. Express uses this single verified hop for req.ip.
      const client = req.get('cf-connecting-ip')
      delete req.headers['x-forwarded-for']
      if (req.socket.remoteAddress === '127.0.0.1' && client && isIP(client))
        req.headers['x-forwarded-for'] = client
      if (!req.path.startsWith('/_next/static/'))
        res.set('Cloudflare-CDN-Cache-Control', 'no-store')
    }
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('X-Frame-Options', 'DENY')
    if (host === classHost) {
      if (req.path === '/')
        return res.redirect(302, '/join/' + new URL(req.originalUrl, classOrigin).search)
      if (!/^\/(api|socket\.io|guest|join|screen|_next|classroom|favicon\.ico)(\/|$)/.test(req.path))
        return res.sendStatus(404)
    }
    if (req.method === 'POST') {
      const upload = /^\/api\/(presentations\/[^/]+\/media|classes\/[^/]+\/imports|intake\/pptx)\/?$/.test(
        req.path
      )
      const quiz = /^\/api\/quiz\/sessions\/[^/]+\/commands\/?$/.test(req.path)
      if (upload || quiz) {
        const now = Date.now()
        const key = (upload ? 'upload:' : 'quiz:') + req.ip
        let bucket = attempts.get(key)
        if (!bucket || bucket.until <= now) {
          if (!bucket && attempts.size >= 10000) {
            const oldest = attempts.keys().next().value
            if (oldest !== undefined) attempts.delete(oldest)
          }
          bucket = { count: 0, until: now + 60000 }
          attempts.set(key, bucket)
        }
        if (++bucket.count > (upload ? 120 : 1200)) {
          return res
            .set('Retry-After', String(Math.max(1, Math.ceil((bucket.until - now) / 1000))))
            .status(429)
            .json({ code: 'TRY_LATER' })
        }
      }
    }
    next()
  })
  app.use('/api', (_req: express.Request, res: express.Response, next: express.NextFunction) => {
    res.setHeader('Cache-Control', 'no-store')
    next()
  })
  app.use('/api/presentations/:id/save', preAuthLargeBody, express.json({ limit: '2mb' }))
  app.use('/api/sessions/:sid/slides/:id/notes', preAuthLargeBody, express.json({ limit: '256kb' }))
  app.use('/api/intake/ai', preAuthLargeBody, express.json({ limit: '64kb' }))
  app.use('/api/intake/slide-ai', preAuthLargeBody, express.json({ limit: '64kb' }))
  app.use('/api/intake/:id/confirm', preAuthLargeBody, express.json({ limit: '2mb' }))
  app.use('/api/quiz/library/:rid', preAuthLargeBody, express.json({ limit: '512kb' }))
  app.use(
    '/api/classes/:id/imports',
    preAuthLargeBody,
    express.raw({ type: 'application/octet-stream', limit: '2mb' })
  )
  app.use(
    '/api/presentations/:id/media',
    preAuthLargeBody,
    express.raw({ type: ['image/png', 'image/jpeg', 'image/webp'], limit: '4mb' })
  )
  app.use(express.json({ limit: '24kb' }))
  app.use(
    express.static(resolve(process.env.WEB_DIST || 'apps/web/out'), {
      index: 'index.html',
      redirect: true,
    })
  )
  const closeSocket = realtime(
    app.getHttpServer(),
    app.get(Sessions),
    app.get(Discussion),
    app.get(QuizLive)
  )
  const port = Number(process.env.PORT)
  if (!Number.isInteger(port) || port < 1 || port > 65535 || !process.env.BIND_HOST)
    throw Error('Set PORT and BIND_HOST')
  await app.listen(port, process.env.BIND_HOST)
  console.log('Presenter ' + process.env.TEACHER_ORIGIN + ' · Lớp ' + process.env.CLASS_ORIGIN)
  let closing = false
  async function close() {
    if (closing) return
    closing = true
    clearInterval(sweep)
    try {
      closeSocket()
      await app.close()
    } finally {
      if (process.connected) process.disconnect()
    }
  }
  process.on('SIGTERM', () => void close())
  if (cloudflareLoopback && process.connected) process.once('disconnect', () => void close())
  process.on('SIGINT', () => void close())
  process.on('message', (msg) => {
    if (msg === 'shutdown') void close()
  })
}
main().catch((e) => {
  console.error(e.message)
  process.exitCode = 1
})
