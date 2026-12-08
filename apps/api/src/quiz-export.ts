import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import type { IncomingMessage } from 'node:http'
import ExcelJS from 'exceljs'
import type { HostReport } from '@classroom/slides'
import { QuizReports } from './quiz-reports'
import { uuid } from './config'

function safeCell(value: string | null | undefined): string | null | undefined {
  if (typeof value !== 'string') return value
  return /^[=+\-@]/.test(value) ? "'" + value : value
}

@Injectable()
export class QuizExport {
  constructor(private readonly reports: QuizReports) {}
  async workbook(req: IncomingMessage, scope: { sid?: string; classId?: string; run?: string }) {
    const { sid, classId, run } = scope
    if (Boolean(sid) === Boolean(classId) || (run && !sid))
      throw new BadRequestException('EXPORT_SCOPE')
    const reports = await this.reports.db.transaction(async (c) => {
      const owner = await this.reports.identity.teacher(req, c)
      if (sid) {
        await this.reports.principal(c, req, uuid(sid), 'presenter')
        return [await this.reports.report(c, sid)]
      }
      if (
        !(
          await c.query('SELECT 1 FROM teaching_classes WHERE class_id=$1 AND owner_id=$2', [
            uuid(classId),
            owner,
          ])
        ).rowCount
      )
        throw new NotFoundException()
      const out: HostReport[] = []
      for (const s of await this.reports.listOwned(c, owner, classId))
        out.push(await this.reports.report(c, s.sid))
      return out
    }, true)
    if (run && !reports[0]?.rounds.some((r) => r.id === uuid(run))) throw new NotFoundException()
    const book = new ExcelJS.Workbook()
    function sheet(name: string, columns: string[]) {
      const ws = book.addWorksheet(name, { views: [{ state: 'frozen', ySplit: 1 }] })
      ws.addRow(columns)
      ws.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } }
      ws.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF463577' } }
      columns.forEach((v, i) => {
        ws.getColumn(i + 1).width =
          v === 'Phiên' ? 38 : v === 'Bài giảng' || v === 'Quiz' || v === 'Câu hỏi' ? 32 : 20
        if (v === 'MSSV') ws.getColumn(i + 1).numFmt = '@'
      })
      return ws
    }
    const sessions = sheet('Buổi học', [
      'Lớp',
      'Phiên',
      'Bài giảng',
      'Trạng thái',
      'Bắt đầu',
      'Kết thúc',
      'Sĩ số',
      'Người đã vào',
      'Số Quiz',
    ])
    const totals = run
      ? null
      : sheet('Tổng buổi', [
          'Lớp',
          'Phiên',
          'Hạng',
          'MSSV',
          'Họ tên',
          'Loại',
          'Quiz tham gia',
          'Quiz đã nộp',
          'Câu đúng',
          'Điểm Quiz',
          'Điểm thưởng',
          'Thời gian (giây)',
        ])
    const details = sheet('Theo Quiz', [
      'Lớp',
      'Phiên',
      'Quiz',
      'Hạng',
      'MSSV',
      'Họ tên',
      'Loại',
      'Trạng thái',
      'Câu đúng',
      'Câu sai',
      'Điểm Quiz',
      'Thời gian (giây)',
      'Nhận bài',
    ])
    const answers = sheet('Bài làm', [
      'Lớp',
      'Phiên',
      'Quiz',
      'MSSV',
      'Họ tên',
      'Câu hỏi',
      'Lựa chọn',
      'Kết quả',
      'Điểm tự động',
    ])
    const distribution = sheet('Phân bố', [
      'Phiên',
      'Quiz',
      'Câu hỏi',
      'Số bài nộp',
      'Lựa chọn',
      'Số lượt',
      'Tỷ lệ',
    ])
    const bonus = sheet('Điểm thưởng', [
      'Lớp',
      'Phiên',
      'MSSV',
      'Họ tên',
      'Điểm thưởng',
      'Thời điểm',
      'Người cấp',
    ])
    for (const report of reports) {
      const { session: s, rows } = report,
        base = [safeCell(s.className || 'Phòng mở'), s.sid]
      sessions.addRow([
        ...base,
        safeCell(s.title),
        s.status === 'Active' ? 'Đang diễn ra' : 'Đã kết thúc',
        new Date(s.opened),
        s.ended ? new Date(s.ended) : null,
        report.roster,
        s.people,
        s.roundCount,
      ])
      for (const p of rows)
        totals?.addRow([
          ...base,
          p.rank,
          p.code,
          safeCell(p.name),
          p.code ? 'Sinh viên' : 'Guest',
          p.entered,
          p.submitted,
          p.right,
          p.score,
          p.bonus,
          p.elapsedMs === null ? null : p.elapsedMs / 1000,
        ])
      for (const b of report.bonuses) {
        const p = rows.find((x) => x.participant === b.participant)
        bonus.addRow([
          ...base,
          p?.code ?? null,
          safeCell(p?.name),
          b.points,
          new Date(b.at),
          safeCell(b.by),
        ])
      }
      for (const r of report.rounds.filter((x) => !run || x.id === run)) {
        const roundTitle = safeCell(r.title)
        for (const p of r.rows) {
          const personName = safeCell(p.name)
          details.addRow([
            ...base,
            roundTitle,
            p.rank,
            p.code,
            personName,
            p.code ? 'Sinh viên' : 'Guest',
            p.status,
            p.submitted ? p.right : null,
            p.submitted ? p.wrong : null,
            p.submitted ? p.score : null,
            p.elapsedMs === null ? null : p.elapsedMs / 1000,
            p.last === null ? null : new Date(p.last),
          ])
          r.questions.forEach((q, i) => {
            const choice = p.answers?.[i]
            const optionLabel =
              choice === undefined
                ? null
                : 'ABCD'[choice] + (q.options[choice] ? ' · ' + q.options[choice] : '')
            answers.addRow([
              ...base,
              roundTitle,
              p.code,
              personName,
              safeCell(q.stem),
              optionLabel,
              choice === undefined ? p.status : choice === q.correct ? 'Đúng' : 'Sai',
              choice === undefined ? null : choice === q.correct ? q.points : 0,
            ])
          })
        }
        r.questions.forEach((q, i) =>
          r.counts[i].forEach((n, j) => {
            const line = distribution.addRow([
              s.sid,
              roundTitle,
              safeCell(q.stem),
              r.stats.submitted,
              'ABCD'[j] + (q.options[j] ? ' · ' + q.options[j] : ''),
              n,
              r.stats.submitted ? n / r.stats.submitted : 0,
            ])
            line.getCell(7).numFmt = '0.0%'
          })
        )
      }
    }
    return Buffer.from(await book.xlsx.writeBuffer())
  }
}
