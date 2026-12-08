import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
  Req,
  Res,
  BadRequestException,
  HttpException,
  UnauthorizedException,
} from '@nestjs/common'
import type { Request, Response } from 'express'
import type { Role } from '@classroom/slides'
import { access, classOrigin, cookie, hash, teacherOrigin } from './config'
import { Identity } from './identity'
import { Sessions } from './session'
import { Discussion } from './discussion'
import {quizEvents} from './quiz-room'

export function asRole(value: unknown): Role {
  if (value === 'presenter' || value === 'projector' || value === 'guest') return value
  throw new BadRequestException('INVALID_ROLE')
}
@Controller('api')
export class ClassroomHttp {
  private readonly attempts = new Map<string, { until: number; count: number }>()
  constructor(
    private readonly sessions: Sessions,
    private readonly identity: Identity,
    private readonly discussion: Discussion
  ) {}
  private limitKey(bucketKey: string, max: number, checkOnly = false) {
    const now = Date.now()
    for (const [id, v] of this.attempts) if (v.until <= now) this.attempts.delete(id)
    const existing = this.attempts.get(bucketKey)
    if (checkOnly) {
      if (existing && existing.count >= max) {
        throw new HttpException(
          {
            message: 'TRY_LATER',
            code: 'TRY_LATER',
            retryAfterSeconds: Math.max(1, Math.ceil((existing.until - now) / 1000)),
          },
          429
        )
      }
      return
    }
    if (!existing && this.attempts.size >= 10000) {
      const oldest = this.attempts.keys().next().value
      if (oldest !== undefined) this.attempts.delete(oldest)
    }
    const v = existing || { until: now + 60000, count: 0 }
    this.attempts.set(bucketKey, v)
    if (++v.count > max) {
      throw new HttpException(
        {
          message: 'TRY_LATER',
          code: 'TRY_LATER',
          retryAfterSeconds: Math.max(1, Math.ceil((v.until - now) / 1000)),
        },
        429
      )
    }
  }
  private limit(req: Request, kind: string, max: number, scope = '') {
    this.limitKey(kind + ':' + req.ip + (scope ? ':' + scope : ''), max)
  }
  private classScope(req: Request, code: unknown) {
    const invite = typeof code === 'string' ? code.slice(0, 64) : ''
    const client =
      cookie(req, 'guest') || String(req.headers['user-agent'] || '').slice(0, 120)
    return invite + ':' + hash(client).slice(0, 16)
  }
  @Get('health') async health() {
    await this.sessions.db.pool.query('SELECT 1')
    return { ok: true }
  }
  @Post('auth/login') @HttpCode(200) async login(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @Body() body: any
  ) {
    access(req, 'teacher', true)
    this.limit(req, 'login', 20)
    const emailKey =
      typeof body?.email === 'string' && body.email.trim()
        ? 'login-email:' + body.email.trim().toLowerCase().slice(0, 254)
        : ''
    if (emailKey) this.limitKey(emailKey, 10, true)
    let raw: string
    try {
      raw = await this.identity.login(body?.email, body?.password)
    } catch (err) {
      if (emailKey && err instanceof UnauthorizedException) this.limitKey(emailKey, 10)
      throw err
    }
    res.cookie('presenter', raw, {
      httpOnly: true,
      sameSite: 'strict',
      secure: teacherOrigin.protocol === 'https:',
      path: '/',
      maxAge: 8 * 3600000,
    })
    return { ok: true }
  }
  @Post('auth/logout') @HttpCode(200) async logout(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response
  ) {
    access(req, 'teacher', true)
    const raw = cookie(req, 'presenter')
    if (raw) await this.identity.revoke(hash(raw))
    res.clearCookie('presenter', {
      httpOnly: true,
      sameSite: 'strict',
      secure: teacherOrigin.protocol === 'https:',
      path: '/',
    })
    return { ok: true }
  }
  @Get('presentations') decks(@Req() req: Request) {
    return this.sessions.list(req)
  }
  @Get('presentations/:id/preview') preview(@Req() req: Request, @Param('id') id: string) {
    return this.sessions.preview(req, id)
  }
  @Post('join/preview') @HttpCode(200) invitation(@Req() req: Request, @Body() body: any) {
    access(req, 'class', true)
    this.limit(req, 'invite-preview-ip', 600)
    this.limit(req, 'invite-preview', 120, this.classScope(req, body?.code))
    return this.sessions.invitation(body?.code)
  }
  @Post('join/lookup') @HttpCode(200) lookup(@Req() req: Request, @Body() body: any) {
    access(req, 'class', true)
    this.limit(req, 'roster-lookup-ip', 600)
    this.limit(req, 'roster-lookup', 90, this.classScope(req, body?.code))
    return this.identity.lookup(body?.code, body?.prefix, body?.exactOnly ?? false)
  }
  @Post('presentations/:id/sessions') start(
    @Req() req: Request,
    @Param('id') id: string,
    @Body() body: any
  ) {
    access(req, 'teacher', true)
    return this.sessions.start(
      req,
      id,
      body?.requestId,
      body?.rid,
      body?.classId,
      body?.allowGuests
    )
  }
  @Post('sessions/:sid/projector-tickets') async ticket(
    @Req() req: Request,
    @Param('sid') sid: string
  ) {
    access(req, 'teacher', true)
    return {
      url: new URL('/screen/#ticket=' + (await this.identity.ticket(req, sid)), classOrigin).href,
    }
  }
  @Post('projector/exchange') exchange(@Req() req: Request, @Body() body: any) {
    access(req, 'class', true)
    return this.identity.exchange(body?.ticket)
  }
  @Post('join') async join(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @Body() body: any
  ) {
    access(req, 'class', true)
    this.limit(req, 'join-ip', 600)
    this.limit(req, 'join', 120, this.classScope(req, body?.code))
    const { raw, sid, cookieName } = await this.identity.join(req, body)
    this.discussion.changes.emit('commit',{sid,audience:'host',projection:false})
    quizEvents.emit('change',{sid,audience:'host'})
    res.cookie(cookieName, raw, {
      httpOnly: true,
      sameSite: 'lax',
      secure: classOrigin.protocol === 'https:',
      path: '/',
      maxAge: 24 * 3600000,
    })
    return { sid }
  }
  @Get('sessions/:sid/views/:role') view(
    @Req() req: Request,
    @Param('sid') sid: string,
    @Param('role') role: string
  ) {
    return this.sessions.snapshot(req, sid, asRole(role))
  }
  @Get('sessions/:sid/slides/:id') read(
    @Req() req: Request,
    @Param('sid') sid: string,
    @Param('id') id: string,
    @Query('role') role: string
  ) {
    return this.sessions.readSlide(req, sid, id, asRole(role || 'guest'))
  }
  @Post('sessions/:sid/commands') @HttpCode(200) command(
    @Req() req: Request,
    @Param('sid') sid: string,
    @Body() body: any
  ) {
    access(req, 'teacher', true)
    return this.sessions.command(req, sid, body)
  }
}
