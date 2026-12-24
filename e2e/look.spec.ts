import { expect, test, type Page } from '@playwright/test'
import { addSong, joinSpace, startSpace } from './people.ts'

// Saves pictures for a person to look at, in test-results/look. Graphics cards differ too much to compare them exactly.
const SIZE = process.env.CI ? { width: 1280, height: 720 } : { width: 1920, height: 1080 }
const save = (page: Page, name: string) => page.screenshot({ path: `test-results/look/${name}.png` })

for (const level of ['full', 'light', 'flat']) {
  test(`stage, ${level}`, async ({ page }) => {
    await page.setViewportSize(SIZE)
    await page.goto(`/demo?level=${level}&guests=off`)
    await expect(page.getByTestId('jukebox')).toHaveAttribute('data-mode', level, { timeout: 30_000 })
    await page.waitForTimeout(1500)
    await save(page, `stage-${level}`)
  })
}

test('a live space, on every screen', async ({ browser }) => {
  const { page: stage, code } = await startSpace(browser)
  await save(stage, 'live-1-empty')
  const phone = await joinSpace(browser, code, 'Asha')
  await save(phone, 'live-2-remote-empty')
  await addSong(phone, 'Needle Drop')
  await save(stage, 'live-3-ready')
  await stage.getByRole('button', { name: 'Play music here' }).click()
  await expect(stage.getByTestId('fake-player')).toHaveAttribute('data-state', 'playing')
  await phone.getByRole('searchbox').fill('diner')
  await phone.getByRole('button', { name: 'Search' }).click()
  await expect(phone.getByText('Results from YouTube')).toBeVisible()
  await save(phone, 'live-4-remote-search')
  await phone.getByRole('button', { name: 'Add Loose Change' }).click()
  await addSong(phone, 'Static Bloom')
  if (!process.env.CI) await stage.evaluate(() => localStorage.setItem('musicspace.level', 'auto'))
  await stage.waitForTimeout(1500)
  await save(stage, 'live-5-playing')
  await phone.getByRole('button', { name: /Listen on this device/ }).click()
  await save(phone, 'live-6-remote-ask')
  await phone.getByRole('button', { name: 'Listen here' }).click()
  await expect(phone.getByTestId('fake-player')).toHaveAttribute('data-state', 'playing')
  await save(phone, 'live-7-remote-listening')
  await phone.getByRole('button', { name: 'Menu' }).click()
  await save(phone, 'live-8-remote-menu')
  await stage.getByRole('button', { name: 'Menu' }).click()
  await save(stage, 'live-9-stage-menu')
  await stage.goto('/spaces')
  await expect(stage.getByRole('list', { name: 'Your spaces' })).toBeVisible()
  await save(stage, 'spaces')
})

test('join and register', async ({ browser }) => {
  const { code } = await startSpace(browser)
  const phone = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage()
  await phone.goto(`/j/${code}`)
  await expect(phone.getByLabel('Your name')).toBeVisible()
  await save(phone, 'join')
  await phone.goto('/register')
  await save(phone, 'register')
})
