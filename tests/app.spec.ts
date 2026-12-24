import { test, expect, type Locator, type Page } from '@playwright/test'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

test('static export has no Server Actions or embedded build key', () => {
  const manifest = JSON.parse(readFileSync('.next/server/server-reference-manifest.json', 'utf8'))
  expect(Object.keys(manifest.node)).toHaveLength(0)
  expect(Object.keys(manifest.edge)).toHaveLength(0)
  if (manifest.encryptionKey) {
    for (const dir of ['out', '.arkor']) {
      for (const file of readdirSync(dir, { recursive: true, withFileTypes: true })) {
        if (!file.isFile()) continue
        const path = join(file.parentPath, file.name)
        expect(readFileSync(path).includes(manifest.encryptionKey), path).toBe(false)
      }
    }
  }
})

let errors: string[]
test.beforeEach(async ({ page }) => {
  errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (msg) => {
    if (/Content Security Policy|MapLibre:/.test(msg.text())) errors.push(msg.text())
  })
})
test.afterEach(() => {
  expect(errors).toEqual([])
})

async function openMap(page: Page, path = '/') {
  await page.goto(path)
  await expect(page.locator('.radius-handle')).toBeVisible()
}
async function center(locator: Locator) {
  const box = await locator.boundingBox()
  if (!box) throw new Error('Missing map handle')
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}
async function share(page: Page) {
  await page.locator('#share').click()
  const url = await page.locator('article input').inputValue()
  await page.locator('#close').click()
  return url
}

test('OpenFreeMap tiles, attribution and shared conditions', async ({ page }, info) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const tile = page.waitForResponse(
    (r) =>
      r.ok() &&
      r.url().startsWith('https://tiles.openfreemap.org/planet/') &&
      r.url().includes('.pbf'),
  )
  await openMap(page, '/?ref=example')
  await tile
  await expect(page.locator('.maplibregl-ctrl-attrib')).toContainText('OpenStreetMap')
  await expect(page.locator('.map-error')).toHaveCount(0)
  await expect(page.locator('#logo svg path').first()).toBeAttached()
  expect(await share(page)).not.toContain('ref=example')
  await expect(page.locator('#count')).toHaveText('100駅')
  await page.screenshot({ path: info.outputPath('screen.png') })
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(page.locator('#sheet')).toBeVisible()
  await page.screenshot({ path: info.outputPath('mobile.png') })
})

for (const [width, height] of [
  [390, 844],
  [1366, 768],
  [320, 568],
]) {
  test('range, origins, distance and link at ' + width + 'px', async ({ page }, info) => {
    await page.setViewportSize({ width, height })
    await openMap(page)
    if (width < 741) await page.locator('#sheet').click()
    await page.locator('#presets button').first().click()
    await expect(page.locator('#slider')).toHaveValue('1')
    const rows = page.locator('#list button')
    await expect(rows.first()).toBeVisible()
    for (const value of await rows.locator('.distance').allTextContents())
      expect(parseFloat(value)).toBeLessThanOrEqual(1)
    await page.locator('.switch').click()
    await expect(rows.filter({ hasNot: page.locator('.badge') })).toHaveCount(0)
    await rows.first().click()
    await expect(page.locator('dialog h2')).toContainText('都庁前')
    await expect(page.locator('dialog')).toContainText('平日')
    await expect(page.locator('dialog')).toContainText('大江戸線')
    await page.locator('#measure').click()
    const destination = page.locator('#destination')
    await destination.fill('とうきょう')
    await destination.press('Enter')
    await expect(destination).toHaveValue('東京駅')
    const distance = page.locator('.summary b')
    await expect(distance).toHaveText('6.12 km')
    await page.locator('#swap').click()
    await expect(distance).toHaveText('6.12 km')
    const url = await share(page)
    await page.goto('about:blank')
    await page.goto(url)
    const origin = page.locator('#origin')
    await expect(origin).toHaveValue('東京駅')
    await expect(distance).toHaveText('6.12 km')
    await expect(page.locator('.destination-pin')).toBeVisible()
    await expect(page.locator('.map-distance')).toHaveText('6.12 km')
    await page.screenshot({ path: info.outputPath('pair.png') })
    await page.locator('#rangeTab').click()
    expect(await share(page)).toContain('to=&')
    await origin.fill('シブヤ')
    await page.locator('.suggest:visible button').first().click()
    await expect(origin).toHaveValue('渋谷駅')
    await page.locator('#layers').click()
    await page.locator('#rails').click()
    await expect(page.locator('#rails')).not.toBeChecked()
    await page.locator('#plus').click()
    await page.locator('#center').click()
  })
}

test('drag radius, station detail and invalid links', async ({ page }) => {
  await openMap(page)
  const { x, y } = await center(page.locator('.radius-handle'))
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x - 80, y, { steps: 4 })
  await page.mouse.up()
  await expect.poll(async () => Number(await page.locator('#slider').inputValue())).toBeLessThan(5)
  await page.locator('#center').click()
  await page.locator('.origin-pin').click()
  await expect(page.locator('dialog h2')).toContainText('新宿駅')
  await page.locator('#close').click()
  await page.goto('/#from=unknown&km=Infinity&mode=pair&to=unknown')
  await expect(page.locator('#origin')).toHaveValue('新宿駅')
  await expect(page.locator('#destination')).toHaveValue('')
  await page.locator('#rangeTab').click()
  await expect(page.locator('#slider')).toHaveValue('5')
})

test('old links, homonyms and service coverage', async ({ page }) => {
  await openMap(page)
  await page.goto('/#from=新宿&mode=pair&to=東京')
  await expect(page.locator('#destination')).toHaveValue('東京駅')
  await expect(page.locator('.summary b')).toHaveText('6.12 km')
  await page.locator('#destination').fill('東京')
  await page.locator('.suggest:visible button').filter({ hasText: '京葉線' }).first().click()
  const url = await share(page)
  expect(url).toContain('to=003785')
  await page.goto(url)
  await expect(page.locator('#pair')).toContainText('京葉線')
  await page.locator('#origin').fill('大阪')
  await page.locator('#origin').press('Enter')
  await expect(page.locator('#origin')).toHaveValue('大阪駅')
  await page.locator('.origin-pin').click()
  await expect(page.locator('dialog')).toContainText('未確認')
  await page.locator('#close').click()
  await page.locator('#rangeTab').click()
  await page.locator('.switch').click()
  await expect(page.locator('#list')).toContainText('東京都交通局')
})

test.describe('touch', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  test('pinch, pan, radius, bottom sheet and full screen', async ({ page }, info) => {
    await openMap(page)
    const client = await page.context().newCDPSession(page)
    const pin = page.locator('.origin-pin')
    const handle = page.locator('.radius-handle')
    const radius = page.locator('#slider')
    const span = async () => (await center(handle)).x - (await center(pin)).x
    async function touch(type: 'touchStart' | 'touchMove' | 'touchEnd', ...points: number[][]) {
      await client.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: points.map(([x, y], id) => ({ x, y, id })),
      })
      await page.evaluate(
        () =>
          new Promise<void>((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
          ),
      )
    }
    const before = await span()
    await page.screenshot({ path: info.outputPath('phone.png') })
    await touch('touchStart', [120, 235], [270, 235])
    await touch('touchMove', [105, 235], [285, 235])
    await touch('touchMove', [70, 235], [320, 235])
    await expect.poll(span).toBeGreaterThan(before * 1.2)
    await expect(radius).toHaveValue('5')
    await touch('touchEnd')
    await expect(page.locator('dialog')).toBeHidden()
    await page.locator('#center').tap()
    const start = await center(pin)
    await touch('touchStart', [100, 300])
    await touch('touchMove', [115, 315])
    await touch('touchMove', [140, 350])
    await expect.poll(async () => (await center(pin)).x).toBeGreaterThan(start.x + 15)
    await expect.poll(async () => (await center(pin)).y).toBeGreaterThan(start.y + 20)
    await touch('touchEnd')
    await page.locator('#center').tap()
    const { x, y } = await center(handle)
    await touch('touchStart', [x, y])
    await touch('touchMove', [x - 25, y])
    await touch('touchMove', [x - 65, y])
    await touch('touchEnd')
    await expect.poll(async () => Number(await radius.inputValue())).toBeLessThan(5)
    await touch('touchStart', [190, 820])
    await touch('touchMove', [190, 700])
    await touch('touchEnd')
    await expect(page.locator('#list')).toBeVisible()
    await page.screenshot({ path: info.outputPath('open.png') })
    await page.locator('#sheet').tap()
    await page.locator('#expand').tap()
    await expect(page.locator('canvas')).toHaveCSS('height', '844px')
    await page.screenshot({ path: info.outputPath('wide.png') })
    await page.locator('#expand').tap()
    await page.locator('#pairTab').tap()
    await page.locator('#destination').fill('東京')
    await page.locator('.suggest:visible button').first().tap()
    await expect(page.locator('#destination')).toHaveValue('東京駅')
    await page.screenshot({ path: info.outputPath('pair.png') })
  })
})

test('national overview keeps distant stations visible on a small phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await openMap(page)
  await page.goto('/#from=000001&mode=pair&to=010138')
  await expect(page.locator('.destination-pin')).toHaveText('那覇空港駅')
  await expect(page.locator('.origin-pin')).toHaveText('稚内駅')
  const map = await page.locator('#basemap').boundingBox()
  if (!map) throw new Error('Missing map')
  for (const pin of ['.origin-pin', '.destination-pin']) {
    const box = await page.locator(pin).boundingBox()
    if (!box) throw new Error('Missing station')
    expect(box.y).toBeGreaterThanOrEqual(map.y)
    expect(box.y + box.height).toBeLessThan(map.y + map.height)
    expect(box.x).toBeGreaterThanOrEqual(map.x)
    expect(box.x + box.width).toBeLessThan(map.x + map.width)
  }
})
