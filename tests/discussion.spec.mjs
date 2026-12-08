import { test } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import { discussionBrowser } from './discussion-browser.mjs'
test('Chat và Hỏi riêng trên Chrome · Presenter, Sinh viên, Guest mobile, Projector và Review', async ({
  browser,
}) => {
  test.setTimeout(180000)
  await discussionBrowser(browser, {
    env: process.env,
    label: 'TEST lớp tương tác ' + randomUUID().slice(0, 8),
  })
})
