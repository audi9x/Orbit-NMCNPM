import {
  Body,
  Controller,
  Get,
  Post,
  Param,
  Req,
  Res,
  Query,
  HttpCode,
  BadRequestException,
} from '@nestjs/common'
import type { Request, Response } from 'express'
import { access, cancellation } from './config'
import { QuizLive } from './quiz-live'
import { QuizLibraryService } from './quiz-library'
import { QuizExport } from './quiz-export'
import { QuizReports } from './quiz-reports'
@Controller('api/quiz')
export class QuizHttp {
  constructor(
    private readonly library: QuizLibraryService,
    private readonly live: QuizLive,
    private readonly reports: QuizReports,
    private readonly excel: QuizExport
  ) {}
  @Get('library/:rid') list(@Req() req: Request, @Param('rid') rid: string) {
    return this.library.list(req, rid)
  }
  @Post('library/:rid') @HttpCode(200) save(
    @Req() req: Request,
    @Param('rid') rid: string,
    @Body() body: unknown
  ) {
    access(req, 'teacher', true)
    return this.library.save(req, rid, body)
  }
  @Get('sessions') sessions(@Req() req: Request) {
    return this.reports.sessions(req)
  }
  @Post('library/:rid/suggest') @HttpCode(200) suggest(
    @Req() req: Request, @Param('rid') rid: string, @Body() body: unknown,
    @Res({passthrough:true}) res: Response
  ) {
    access(req,'teacher',true)
    return this.library.suggest(req,rid,body,cancellation(res))
  }
  @Get('sessions/:sid/report') report(@Req() req: Request, @Param('sid') sid: string) {
    return this.reports.host(req, sid)
  }
  @Get('sessions/:sid/mine') mine(@Req() req: Request, @Param('sid') sid: string) {
    return this.reports.guest(req, sid)
  }
  @Get('sessions/:sid/scene') scene(@Req() req: Request, @Param('sid') sid: string) {
    return this.reports.scene(req, sid)
  }
  @Post('sessions/:sid/commands') @HttpCode(200) command(
    @Req() req: Request,
    @Param('sid') sid: string,
    @Query('role') role: string,
    @Body() body: unknown
  ) {
    if (role !== 'guest' && role !== 'presenter') throw new BadRequestException()
    access(req, role === 'guest' ? 'class' : 'teacher', true)
    return this.live.command(req, sid, role, body)
  }
  @Get('export') async exportFile(
    @Req() req: Request,
    @Query() scope: { sid?: string; classId?: string; run?: string },
    @Res() res: Response
  ) {
    const bytes = await this.excel.workbook(req, scope)
    res
      .attachment('Orbit-Ket-qua.xlsx')
      .type('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
      .send(bytes)
  }
}
