import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { addSong, joinSpace, startSpace } from './people.ts'

const expectAccessible = async (page: Page) => {
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([])
}
const expectNoSidewaysScroll = async (page: Page) => {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
}

for (const path of ['/', '/demo?level=flat&guests=off', '/demo/remote', '/login', '/register', '/reset-password', '/terms', '/privacy', '/j/ZZZZZZ', '/nowhere']) {
  test(`${path} passes the accessibility checks, wide and narrow`, async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('musicspace.level', 'flat'))
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(path)
    await page.waitForTimeout(800)
    await expectAccessible(page)
    await page.setViewportSize({ width: 320, height: 640 })
    await page.waitForTimeout(300)
    await expectAccessible(page)
    await expectNoSidewaysScroll(page)
  })
}

test('a live stage, remote and menu pass the accessibility checks', async ({ browser }) => {
  const { page: stage, code } = await startSpace(browser)
  const phone = await joinSpace(browser, code, 'Asha')
  await addSong(phone, 'Needle Drop')
  await expectAccessible(stage)
  await expectAccessible(phone)
  await phone.getByRole('button', { name: 'Menu' }).click()
  await expectAccessible(phone)
  await stage.getByRole('button', { name: 'Menu' }).click()
  await expectAccessible(stage)
  await stage.goto('/spaces')
  await expect(stage.getByRole('list', { name: 'Your spaces' })).toBeVisible()
  await expectAccessible(stage)
})

test('everything you tap on the remote is at least 44 px high', async ({ browser }) => {
  const { code } = await startSpace(browser)
  const phone = await joinSpace(browser, code, 'Asha')
  await addSong(phone, 'Needle Drop')
  const small = await phone.locator('button, input, [role=tab], a').evaluateAll((elements) =>
    elements
      .filter((element) => element.checkVisibility())
      .map((element) => ({ name: element.getAttribute('aria-label') ?? element.textContent, height: element.getBoundingClientRect().height }))
      .filter(({ height }) => height < 44),
  )
  expect(small).toEqual([])
})

test('the remote loads under 200 KB of script and none of the 3D code', async ({ browser }) => {
  const { code } = await startSpace(browser)
  const phone = await joinSpace(browser, code, 'Asha')
  const context = phone.context()
  const fresh = await context.newPage()
  const client = await context.newCDPSession(fresh)
  await client.send('Network.enable')
  await client.send('Network.setCacheDisabled', { cacheDisabled: true })
  const scripts = new Map<string, string>()
  let bytes = 0
  client.on('Network.responseReceived', ({ requestId, type, response }) => {
    if (type === 'Script') scripts.set(requestId, response.url)
  })
  client.on('Network.loadingFinished', ({ requestId, encodedDataLength }) => {
    if (scripts.has(requestId)) bytes += encodedDataLength
  })
  await fresh.goto(`/s/${code}`)
  await expect(fresh.getByTestId('remote')).toBeVisible()
  await fresh.waitForLoadState('networkidle')
  console.log(`remote script: ${Math.round(bytes / 1024)} KB in ${scripts.size} files`)
  expect(bytes).toBeLessThan(200 * 1024)
  const sources = await Promise.all([...scripts.values()].map(async (url) => (await fresh.request.get(url)).text()))
  expect(sources.some((source) => source.includes('WebGLRenderer'))).toBe(false)
})

test('the phone front page never downloads the 3D code', async ({ browser }) => {
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage()
  const sources: Promise<string>[] = []
  page.on('response', (response) => {
    if (response.request().resourceType() === 'script') sources.push(response.text())
  })
  await page.goto('/')
  await page.waitForLoadState('networkidle')
  expect((await Promise.all(sources)).some((source) => source.includes('WebGLRenderer'))).toBe(false)
  await expect(page.getByTestId('jukebox')).toHaveAttribute('data-mode', 'flat')
})
