import { Body, Controller, Delete, Get, Param, Post, Query, Req, Res } from '@nestjs/common'
import type { Request, Response } from 'express'
import { Authoring } from './authoring'
import { Sessions } from './session'
import { asRole } from './http'

function sendImage(res: Response, asset: { mime: string; bytes: Buffer }) {
  res
    .set({
      'Content-Type': asset.mime,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    })
    .send(asset.bytes)
}
@Controller('api')
export class AuthoringHttp {
  constructor(
    private readonly decks: Authoring,
    private readonly sessions: Sessions
  ) {}
  @Post('presentations') create(@Req() req: Request, @Body() body: unknown) {
    return this.decks.create(req, body)
  }
  @Delete('presentations/:id') remove(@Req() req: Request, @Param('id') id: string) {
    return this.decks.remove(req,id)
  }
  @Post('sessions/:sid/slides/:id/notes') notes(@Req() req: Request,@Param('sid') sid:string,@Param('id') id:string,@Body('notes') notes:unknown) {
    return this.sessions.saveNotes(req,sid,id,notes)
  }
  @Get('presentations/:id/editor') load(@Req() req: Request, @Param('id') id: string) {
    return this.decks.get(req, id)
  }
  @Post('presentations/:id/working') working(
    @Req() req: Request,
    @Param('id') id: string,
    @Body() body: unknown
  ) {
    return this.decks.fork(req, id, body)
  }
  @Post('presentations/:id/save') save(
    @Req() req: Request,
    @Param('id') id: string,
    @Body() body: any
  ) {
    return body?.publish === true
      ? this.decks.saveForPresentation(req, id, body)
      : this.decks.change(req, id, body, false)
  }
  @Post('presentations/:id/seal') seal(
    @Req() req: Request,
    @Param('id') id: string,
    @Body() body: unknown
  ) {
    return this.decks.change(req, id, body, true)
  }
  @Post('presentations/:id/media') upload(
    @Req() req: Request,
    @Param('id') id: string,
    @Body() bytes: unknown,
    @Query('rid') rid: string
  ) {
    return this.decks.upload(req, id, bytes, req.headers['content-type'] || '', rid)
  }
  @Get('presentations/:id/media/:asset') async ownerImage(
    @Req() req: Request,
    @Param('id') id: string,
    @Param('asset') asset: string,
    @Res() res: Response
  ) {
    sendImage(res, await this.decks.ownerMedia(req, id, asset))
  }
  @Get('sessions/:sid/slides/:id/media/:asset') async image(
    @Req() req: Request,
    @Param('sid') sid: string,
    @Param('id') id: string,
    @Param('asset') asset: string,
    @Query('role') role: string,
    @Res() res: Response
  ) {
    sendImage(res, await this.sessions.readMedia(req, sid, id, asRole(role), asset))
  }
}
