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
  await expect(page.locator('.origin-pin')).toBeVisible()
  await expect(page.locator('#pairTab')).toHaveAttribute('aria-pressed', 'true')
}

async function openRange(page: Page) {
  await openMap(page)
  await page.locator('#rangeTab').click()
  await expect(page.locator('.radius-handle')).toBeVisible()
}

async function search(page: Page, field: 'origin' | 'destination', query: string) {
  await page.locator('#' + field).click()
  const input = page.getByRole('combobox', { name: '駅名' })
  await expect(input).toBeFocused()
  await input.fill(query)
  return input
}

async function center(locator: Locator) {
  const box = await locator.boundingBox()
  if (!box) throw new Error('Missing map handle')
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

test('OpenFreeMap tiles, attribution and system fonts', async ({ page }, info) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const fonts: string[] = []
  page.on('request', (req) => {
    if (req.resourceType() === 'font') fonts.push(req.url())
  })
  const tile = page.waitForResponse(
    (r) =>
      r.ok() &&
      r.url().startsWith('https://tiles.openfreemap.org/planet/') &&
      r.url().includes('.pbf'),
  )
  await openMap(page)
  await tile
  await expect(page.locator('.maplibregl-ctrl-attrib')).toContainText('OpenStreetMap')
  await expect(page.locator('.map-error')).toHaveCount(0)
  await expect(page.locator('#logo svg path').first()).toBeAttached()
  await expect(page.locator('#share')).toHaveCount(0)
  await expect(page).toHaveTitle(/駅間の直線距離.*通勤ディスタンス$/)
  await expect(page.locator('h1')).toHaveText('通勤ディスタンス')
  for (const selector of ['h1', '#origin', '.origin-pin span', '#pair .lines']) {
    await expect(page.locator(selector).first()).toHaveCSS('font-family', /^system-ui/)
  }
  expect(fonts).toEqual([])
  await page.screenshot({ path: info.outputPath('screen.png') })
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(page.locator('#sheet')).toBeVisible()
  await page.screenshot({ path: info.outputPath('mobile.png') })
  await page.getByRole('button', { name: '出典' }).click()
  await expect(page.locator('dialog')).toContainText('国土交通省')
  await expect(page.locator('dialog')).toContainText('CC BY 4.0')
})

for (const [width, height] of [
  [390, 844],
  [1366, 768],
  [320, 568],
]) {
  test('range, origins and distance at ' + width + 'px', async ({ page }, info) => {
    await page.setViewportSize({ width, height })
    await openRange(page)
    await expect(page.locator('#count')).toHaveText('100駅')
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
    const input = await search(page, 'destination', 'とうきょう')
    await input.press('Enter')
    await expect(page.locator('#destination')).toHaveText('東京駅')
    const distance = page.locator('.summary b')
    await expect(distance).toHaveText('6.12 km')
    await page.locator('#swap').click()
    await expect(distance).toHaveText('6.12 km')
    const origin = page.locator('#origin')
    await expect(origin).toHaveText('東京駅')
    await expect(page.locator('.destination-pin')).toBeVisible()
    await expect(page.locator('.map-distance')).toHaveText('6.12 km')
    const tokyo = await center(page.locator('.origin-pin'))
    const shinjuku = await center(page.locator('.destination-pin'))
    expect(tokyo.x - shinjuku.x).toBeGreaterThan(100)
    await page.screenshot({ path: info.outputPath('pair.png') })
    await page.locator('#rangeTab').click()
    await search(page, 'origin', 'シブヤ')
    await page.getByRole('option').first().click()
    await expect(origin).toHaveText('渋谷駅')
    await page.locator('#layers').click()
    await page.locator('#rails').click()
    await expect(page.locator('#rails')).not.toBeChecked()
    await page.locator('#plus').click()
    await page.locator('#center').click()
  })
}

test('drag radius and station detail', async ({ page }) => {
  await openRange(page)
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
})

test('ignore URL conditions, distinguish homonyms and show service coverage', async ({ page }) => {
  await openMap(page, '/#from=000001&km=12&mode=pair&to=003766')
  await expect(page.locator('#origin')).toHaveText('新宿駅')
  await expect(page.locator('.destination-pin')).toHaveCount(0)
  await search(page, 'destination', '東京')
  await page.getByRole('option').filter({ hasText: '京葉線' }).first().click()
  await expect(page.locator('#pair')).toContainText('京葉線')
  const input = await search(page, 'origin', '大阪')
  await input.press('Enter')
  await expect(page.locator('#origin')).toHaveText('大阪駅')
  await page.locator('.origin-pin').click()
  await expect(page.locator('dialog')).toContainText('未確認')
  await page.locator('#close').click()
  await page.locator('#rangeTab').click()
  await page.locator('.switch').click()
  await expect(page.locator('#list')).toContainText('東京都交通局')
})

test('station picker supports cancellation, keyboard selection and clearing', async ({ page }, info) => {
  await openMap(page)
  const input = await search(page, 'origin', '存在しない駅名です')
  const dialog = page.getByRole('dialog')
  await expect(dialog).toHaveAccessibleName('起点駅を選択')
  await expect(dialog).toContainText('駅が見つかりません')
  await input.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(page.locator('#origin')).toHaveText('新宿駅')
  await expect(page.locator('#origin')).toBeFocused()
  await search(page, 'destination', '新宿')
  await expect(page.getByRole('option').getByText('新宿駅', { exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: '検索をクリア' }).click()
  await expect(input).toBeFocused()
  await expect(input).toHaveValue('')
  await input.fill('東京')
  await input.press('ArrowDown')
  await expect(input).toHaveAttribute('aria-activedescendant', 'option-1')
  await input.press('ArrowUp')
  await page.screenshot({ path: info.outputPath('picker.png') })
  await input.press('Enter')
  await expect(dialog).toBeHidden()
  await expect(page.locator('#destination')).toHaveText('東京駅')
  await page.getByRole('button', { name: '到着駅をクリア' }).click()
  await expect(page.locator('.destination-pin')).toHaveCount(0)
  await expect(page.locator('#swap')).toBeDisabled()
})

test.describe('touch', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  test('pinch, pan, radius, bottom sheet and full screen', async ({ page }, info) => {
    await openRange(page)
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
    await page.locator('#destination').tap()
    const input = page.getByRole('combobox')
    await expect(input).toBeFocused()
    await input.fill('東京')
    await page.screenshot({ path: info.outputPath('picker.png') })
    await page.getByRole('option').first().tap()
    await expect(page.locator('#destination')).toHaveText('東京駅')
    await page.screenshot({ path: info.outputPath('pair.png') })
  })
})

test('national overview keeps distant stations visible on a small phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await openMap(page)
  const origin = await search(page, 'origin', '稚内')
  await origin.press('Enter')
  const destination = await search(page, 'destination', '那覇空港')
  await destination.press('Enter')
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

test('FAQ opens in the same tab and Back returns to the map', async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await openMap(page)
  await page.getByRole('link', { name: /よくある質問/ }).click()
  await expect(page).toHaveURL('/faq/')
  await expect(page.getByRole('heading', { name: 'よくある質問' })).toBeVisible()
  expect(context.pages()).toHaveLength(1)
  await page.goBack()
  await expect(page).toHaveURL('/')
  await expect(page.locator('.origin-pin')).toBeVisible()
})

test.describe('search discovery without JavaScript', () => {
  test.use({ javaScriptEnabled: false, viewport: { width: 320, height: 660 } })

  test('crawler files, canonical links and visible FAQ answers agree', async ({ page, request }) => {
    const home = 'https://commute-distance.arkor.app/'
    const robots = await request.get('/robots.txt')
    expect(robots.ok()).toBeTruthy()
    expect(await robots.text()).toContain('Sitemap: ' + home + 'sitemap.xml')
    const sitemap = await request.get('/sitemap.xml')
    expect(sitemap.ok()).toBeTruthy()
    const xml = await sitemap.text()
    const image = await request.get('/map.jpg')
    expect(image.headers()['content-type']).toContain('image/jpeg')

    for (const path of ['', 'faq/']) {
      const url = home + path
      expect(xml).toContain('<loc>' + url + '</loc>')
      const response = await page.goto('/' + path)
      expect(response?.status()).toBe(200)
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', url)
      await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /駅/)
      await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', home + 'map.jpg')
      expect(await page.locator('body').evaluate((body) => body.scrollWidth)).toBeLessThanOrEqual(320)
      const json = await page.locator('script[type="application/ld+json"]').textContent()
      const [site, entity] = JSON.parse(json!)['@graph']
      expect(site['@type']).toBe('WebSite')
      expect(entity.url).toBe(url)
      if (!path) {
        expect(entity['@type']).toBe('WebApplication')
        await expect(page.locator('header a')).toHaveAttribute('href', '/faq/')
      } else {
        expect(entity['@type']).toBe('FAQPage')
        const sections = page.locator('main section')
        await expect(sections).toHaveCount(entity.mainEntity.length)
        await expect(page.locator('main')).toContainText('約6.12km')
        for (const [i, question] of entity.mainEntity.entries()) {
          await expect(sections.nth(i).locator('h2')).toHaveText(question.name)
          await expect(sections.nth(i).locator('p')).toHaveText(question.acceptedAnswer.text)
        }
      }
    }
  })
})
