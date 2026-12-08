import { defineConfig, chromium } from '@playwright/test'
import { existsSync } from 'node:fs'
const executablePath = process.env.CHROME_PATH
const launch = executablePath
  ? { executablePath }
  : existsSync(chromium.executablePath())
    ? {}
    : { channel: 'chrome' }
export default defineConfig({
  testDir: '.',
  testMatch: [
    'content.spec.mjs',
    'quiz.spec.mjs',
    'discussion.spec.mjs',
    'classroom.spec.mjs',
    'login.spec.mjs',
    'roster-field.spec.mjs',
    'roster-flow.spec.mjs',
    'approved-decks.spec.mjs',
    'editor.spec.mjs',
    'desktop-responsive.spec.mjs',
  ],
  workers: 1,
  retries: 0,
  timeout: 45000,
  outputDir: '../test-results',
  reporter: 'list',
  use: { browserName: 'chromium', launchOptions: launch, headless: true },
})
