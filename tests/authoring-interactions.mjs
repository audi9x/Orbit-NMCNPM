import assert from 'node:assert/strict'
import { expect } from '@playwright/test'
import { captureUX } from './ux-evidence.mjs'

// Exercise the editor through its visible canvas and inspector on a dedicated Working deck.
export async function checkImportedText(page, slideIndex, source) {
  const btn = name => page.getByRole('button',{ name, exact: true })
  await page.locator('.thumb-item').nth(slideIndex).click()
  const stage = page.locator('.canvas-wrap')
  const object = stage.locator('[data-object].paragraph').nth(1)
  await object.click()
  const id = await object.getAttribute('data-object')
  const selected = stage.locator('[data-object="'+id+'"]')
  const content = page.getByLabel('Nội dung',{exact:true})
  const original = await content.inputValue(), originalCount=await stage.locator('[data-object]').count()
  const before = await selected.boundingBox()
  await selected.dblclick()
  const input = stage.getByRole('textbox')
  await expect(input).toBeFocused()
  const after = await selected.boundingBox()
  assert.ok(Math.abs(after.x-before.x)+Math.abs(after.y-before.y)<1)
  const example='Quan sát Trái Đất\nMặt Trời và chuyển động'
  const replacement=original===example ? example+' quanh năm' : example
  await input.fill(replacement)
  await input.press('Escape')
  await expect(content).toHaveValue(replacement)
  await btn('Hoàn tác').click()
  await expect(selected.locator('.canvas-text')).toHaveText(original)
  await btn('Làm lại').click()
  await expect(content).toHaveValue(replacement)
  const move = async (box,delta) => {
    await page.mouse.move(box.x+box.width/2,box.y+box.height/2)
    await page.mouse.down()
    await page.mouse.move(box.x+box.width/2+delta,box.y+box.height/2+delta,{steps:4})
    await page.mouse.up()
  }
  await move(before,-9)
  const moved=await selected.boundingBox()
  assert.ok(moved.x<before.x-3 || moved.y<before.y-3)
  await move(await selected.getByLabel('Thay đổi kích thước').boundingBox(),-9)
  assert.ok((await selected.boundingBox()).width<moved.width-3)
  await page.getByLabel('Màu chữ',{exact:true}).fill('#845421')
  await selected.focus()
  await page.keyboard.press('Delete')
  await expect(stage.locator('[data-object]')).toHaveCount(originalCount-1)
  await btn('Hoàn tác').click()
  await expect(selected).toBeVisible()
  await btn('Lưu').click()
  await expect(page.locator('.editor-title small')).toContainText('Đã lưu')
  await page.reload()
  await page.locator('.thumb-item').nth(slideIndex).click()
  await page.getByLabel('Đối tượng trên slide').selectOption(id)
  await expect(content).toHaveValue(replacement)
  await expect(selected).toHaveCSS('color','rgb(132, 84, 33)')
  await captureUX(page,'editor-'+source)
}
