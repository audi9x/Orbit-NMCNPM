import { Body, Controller, Get, HttpCode, Param, Post, Query, Req, Res } from '@nestjs/common'
import type { Request, Response } from 'express'
import { IntakeService } from './intake'
import { cancellation } from './config'
@Controller('api/intake')
export class IntakeHttp {
  constructor(private service: IntakeService) {}
  @Post('ai') @HttpCode(200) ai(
    @Req() req: Request,
    @Body() input: unknown,
    @Res({ passthrough: true }) res: Response
  ) {
    return this.service.ai(req, input, cancellation(res))
  }
  @Post('slide-ai') @HttpCode(200) slideAi(
    @Req() req: Request,
    @Body() input: unknown,
    @Res({ passthrough: true }) res: Response
  ) {
    return this.service.slideAi(req, input, cancellation(res))
  }
  @Post('pptx') @HttpCode(200) pptx(
    @Req() req: Request,
    @Query() q: unknown,
    @Res({ passthrough: true }) res: Response
  ) {
    return this.service.pptx(req, q, cancellation(res))
  }
  @Get(':id/media/:asset') async media(
    @Req() req: Request,
    @Param('id') id: string,
    @Param('asset') asset: string,
    @Res() res: Response
  ) {
    const m = await this.service.media(req, id, asset)
    res
      .set({
        'Content-Type': m.mime,
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'private,no-store',
      })
      .send(m.bytes)
  }
  @Post(':id/cancel') @HttpCode(200) cancel(@Req() req: Request, @Param('id') id: string) {
    return this.service.cancel(req, id)
  }
  @Post(':id/confirm') @HttpCode(200) confirm(
    @Req() req: Request,
    @Param('id') id: string,
    @Body() body: unknown
  ) {
    return this.service.confirm(req, id, body)
  }
}
