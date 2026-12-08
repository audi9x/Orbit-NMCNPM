import { Body, Controller, Get, Param, Post, Query, Req } from '@nestjs/common'
import type { Request } from 'express'
import { Classes } from './classes'
@Controller('api/classes')
export class ClassesHttp {
  constructor(private readonly classes: Classes) {}
  @Get() list(@Req() req: Request) {
    return this.classes.list(req)
  }
  @Post() create(@Req() req: Request, @Body() body: { name?: unknown }) {
    return this.classes.create(req, body?.name)
  }
  @Get(':id') detail(@Req() req: Request, @Param('id') id: string) {
    return this.classes.detail(req, id)
  }
  @Post(':id') rename(
    @Req() req: Request,
    @Param('id') id: string,
    @Body() body: { name?: unknown }
  ) {
    return this.classes.rename(req, id, body?.name)
  }
  @Post(':id/imports') preview(
    @Req() req: Request,
    @Param('id') id: string,
    @Query('format') format: string,
    @Body() bytes: Buffer
  ) {
    return this.classes.preview(req, id, format, bytes)
  }
  @Post(':id/imports/:previewId/confirm') confirm(
    @Req() req: Request,
    @Param('id') id: string,
    @Param('previewId') previewId: string
  ) {
    return this.classes.confirm(req, id, previewId)
  }
}
