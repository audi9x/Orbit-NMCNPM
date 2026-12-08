import { test, expect } from '@playwright/test'
import assert from 'node:assert/strict'
import ExcelJS from 'exceljs'
import { randomUUID } from 'node:crypto'
import { quizBrowser } from './quiz-browser.mjs'
test('Quiz, ba người nộp, lịch sử và tệp Excel thật', async ({ browser }) => {
  test.setTimeout(180000)
  await quizBrowser(browser, {
    env: process.env,
    label: 'TEST lớp Quiz ' + randomUUID().slice(0, 8),
    async afterVerification(page,fixture,report) {
      assert.equal(process.env.NODE_ENV,'test')
      assert.match(fixture.deckTitle,/^Bài thực hành · TEST lớp Quiz /)
      const before=await report()
      const download=await page.getByRole('link',{name:'Tải cả buổi'}).getAttribute('href')
      async function exportedSheets(){
        const excel=await page.request.get(new URL(download,process.env.TEACHER_ORIGIN).href)
        assert.ok(excel.ok())
        const workbook=new ExcelJS.Workbook()
        await workbook.xlsx.load(await excel.body())
        return workbook.worksheets.map(sheet=>[sheet.name,sheet.getSheetValues()])
      }
      const sheets=await exportedSheets()
      await page.goto(process.env.TEACHER_ORIGIN)
      await page.getByRole('button',{name:'Dạng bảng'}).click()
      const rows=page.getByRole('rowheader')
      await expect(rows.filter({hasText:fixture.deckTitle})).toBeVisible()
      const count=await rows.count()
      await page.getByRole('button',{name:'Chi tiết '+fixture.deckTitle}).click()
      const details=page.getByRole('dialog',{name:fixture.deckTitle,exact:true})
      const dialog=page.getByRole('dialog',{name:'Xóa bài giảng?',exact:true})
      await details.getByRole('button',{name:'Xóa',exact:true}).click()
      const host=process.env.TEACHER_ORIGIN
      const room=await page.request.post(host+'/api/presentations/'+fixture.deck+'/sessions',{
        headers:{Origin:host},data:{rid:before.session.rid,requestId:randomUUID()},
      })
      assert.ok(room.ok())
      await dialog.getByRole('button',{name:'Xóa',exact:true}).click()
      await expect(dialog.getByRole('alert')).toContainText('kết thúc các phiên')
      await expect(rows).toHaveCount(count)
      const close=await page.request.post(host+'/api/sessions/'+(await room.json()).sid+'/commands',{
        headers:{Origin:host},data:{kind:'session.end',requestId:randomUUID(),expectedControlVersion:1},
      })
      assert.ok(close.ok())
      await dialog.getByRole('button',{name:'Xóa',exact:true}).click()
      await expect(rows).toHaveCount(count-1)
      await expect(page.getByText((count-1)+' bài giảng',{exact:true})).toBeVisible()
      await expect(page.getByText('Đã xóa bài giảng “'+fixture.deckTitle+'”.')).toBeVisible()
      const after=await report()
      for(const field of ['session','rounds','rows','bonuses','roster'])
        assert.deepEqual(after[field],before[field],field)
      assert.deepEqual(await exportedSheets(),sheets)
      assert.equal((await page.request.get(process.env.TEACHER_ORIGIN+'/api/presentations/'+fixture.deck+'/editor')).status(),404)
    },
  })
})
