import { test } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import { exerciseRosterFlow } from './roster-browser.mjs'
test('Chrome thật · đăng nhập, lớp, Excel/CSV, phiên gắn lớp, Join MSSV và trở lại', async ({
  browser,
}) => {
  test.setTimeout(90000)
  await exerciseRosterFlow(browser, {
    env: process.env,
    label: 'TEST Orbit roster ' + randomUUID().slice(0, 8),
  })
})

test('Tải và nhập lại mẫu XLSX qua Chrome',async({page})=>{
  const {expect}=await import('@playwright/test')
  const {readFile}=await import('node:fs/promises')
  const host=process.env.TEACHER_ORIGIN
  await page.goto(host)
  await page.getByLabel('Email').fill(process.env.DEMO_EMAIL)
  await page.getByLabel('Mật khẩu',{exact:true}).fill(process.env.DEMO_PASSWORD)
  const btn=name=>page.getByRole('button',{name,exact:true})
  await btn('Đăng nhập').click()
  await btn('Lớp học').click()
  await btn('Tạo lớp').click()
  const label='Mẫu '+randomUUID()
  await page.getByRole('dialog').getByLabel('Tên lớp', { exact: true }).fill(label)
  await btn('Lưu lớp').click()
  await expect(page.getByRole('heading',{name:label,exact:true,level:1})).toBeVisible()
  await btn('Import Excel / CSV').click()
  const [file]=await Promise.all([page.waitForEvent('download'),page.getByRole('link',{name:'Tải file mẫu (.xlsx)'}).click()])
  expect(file.suggestedFilename()).toBe('Danh_sach_lop_mau.xlsx')
  await page.locator('input[type=file]').setInputFiles({name:file.suggestedFilename(),mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer:await readFile(await file.path())})
  await btn('Xem trước danh sách').click()
  await expect(page.getByText('Thêm mới 3',{exact:false})).toBeVisible()
  await btn('Xác nhận nhập').click()
  for(const name of ['Nguyễn Văn A','Trần Văn B','Lê Văn C'])await expect(page.getByText(name,{exact:true})).toBeVisible()
})
