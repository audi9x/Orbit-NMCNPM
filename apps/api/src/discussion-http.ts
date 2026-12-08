import { Body, Controller, Get, HttpCode, Param, Post, Query, Req } from '@nestjs/common'
import type { Request } from 'express'
import { Discussion, chatRole } from './discussion'
import { access } from './config'
@Controller('api/sessions/:sid')
export class DiscussionHttp {
  constructor(private readonly discussion: Discussion) {}
  @Get('discussion') read(
    @Req() req: Request,
    @Param('sid') sid: string,
    @Query('role') role: string
  ) {
    return this.discussion.read(req, sid, chatRole(role))
  }
  @Post('discussion') @HttpCode(200) command(
    @Req() req: Request,
    @Param('sid') sid: string,
    @Query('role') value: string,
    @Body() body: unknown
  ) {
    const role = chatRole(value)
    access(req, role === 'presenter' ? 'teacher' : 'class', true)
    return this.discussion.command(req, sid, role, body)
  }
  @Get('projection') projection(@Req() req: Request, @Param('sid') sid: string) {
    return this.discussion.projection(req, sid)
  }
}
