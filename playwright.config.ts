import { defineConfig } from '@playwright/test'

const baseURL = process.env.APP_URL || 'http://127.0.0.1:3111'
export default defineConfig({
  testDir: './tests',
  workers: 1,
  timeout: 90_000,
  expect: { timeout: 12_000 },
  use: {
    baseURL,
    launchOptions: {
      executablePath: process.env.CHROMIUM_PATH,
      args: ['--enable-unsafe-swiftshader'],
    },
  },
  webServer: process.env.APP_URL
    ? undefined
    : {
        command: 'npm run preview -- --port 3111',
        url: baseURL,
        timeout: 90_000,
      },
})
